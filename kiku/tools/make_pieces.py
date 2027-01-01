#!/usr/bin/env python3
"""【系统：内容】稿和录音 → data/pieces.json。在仓库根目录跑：python3 kiku/tools/make_pieces.py
要装：pip install fugashi unidic-lite；ffmpeg。
稿：script/编号.json，一篇一个；放的先后：script/order.json，新的加在后面。编号用过就不改，记录靠它认。
录音：audio/编号.mp3。每句的起止：data/voice.json 有就用它；没有就找句子之间的停顿（配音时每行留半秒以上）。
最早那十篇从波波岛挑的（001–010）留在 data/old.json，不再生成。"""
import json, os, re, subprocess, sys
import fugashi
K = 'kiku/'; load = lambda p: json.load(open(p, encoding='utf-8'))
WORDS, VOCAB, T = load('content/words.json'), load('content/vocab.json')['words'], fugashi.Tagger()
H = lambda s: ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in s or '')
EXTRA = load(K + 'script/extra.json')
HEAD = {'名詞', '動詞', '形容詞', '副詞', '形状詞', '代名詞', '接頭辞', '感動詞', '連体詞', '接続詞'}

def units(ruby):
    """{漢字|かな} → [(字, 读音)]，假名一个字一格"""
    out = []
    for m in re.finditer(r'\{([^|{}]+)\|([^{}]+)\}|([^{}])', ruby): out.append((m[1], m[2]) if m[1] else (m[3], None))
    return out

def gloss(base, lemma, surf, mine):
    for w in (surf, base, lemma):
        if w and w in mine: return [w, *mine[w]]
    if surf in EXTRA: return [surf, *EXTRA[surf]]
    for w in (base, surf, lemma):
        if not w: continue
        if w in EXTRA: return [w, *EXTRA[w]]
        if w in WORDS: return [w, WORDS[w]['read'], WORDS[w]['zh']]
        if w in VOCAB: return [w, VOCAB[w]['kana'], VOCAB[w]['zh']]
    return None

def split(ja, ruby, mine):
    """一句切成一个一个能点的词：[带读音的字, 词典形, 读音, 中文]；助词、标点只有第一样"""
    toks, at = [], 0
    for t in T(ja):
        at = ja.index(t.surface, at); f = t.feature; verb = toks and toks[-1]['k'] in ('動詞', '形容詞')
        tail = f.pos1 == '助動詞' or f.pos1 == '接尾辞' or (f.pos1 == '助詞' and f.pos2 == '接続助詞' and t.surface in ('て', 'で', 'ば', 'ちゃ', 'じゃ')) or (f.pos1 in ('動詞', '形容詞') and f.pos2 == '非自立可能' and verb and ja[:at].endswith(('て', 'で', 'ちゃ')))
        word = f.pos1 in HEAD
        if toks and toks[-1]['k'] and (tail and (f.pos1 != '助動詞' or verb) or toks[-1]['k'] == '接頭辞'):
            g = toks[-1]; g['e'] = at + len(t.surface)
            if g['k'] == '接頭辞': g.update(k=f.pos1, base=f.orthBase or t.surface, lemma=(f.lemma or '').split('-')[0])
        else: toks.append(dict(a=at, e=at + len(t.surface), k=f.pos1 if word else '', base=f.orthBase or t.surface, lemma=(f.lemma or '').split('-')[0], num=f.pos2 == '数詞'))
        at += len(t.surface)
    # 词组：稿里解释过的、词典里有的，两三个词并成一个
    i = 0
    while i < len(toks):
        for n in (4, 3, 2):
            g = toks[i:i + n]
            if len(g) == n and g[0]['k'] and g[-1]['k'] and all(x['e'] == y['a'] for x, y in zip(g, g[1:])):
                s = ja[g[0]['a']:g[-1]['e']]; b = ja[g[0]['a']:g[-1]['a']] + g[-1]['base']
                hit = next((w for w in (s, b) if w in mine or w in WORDS or w in VOCAB), None)
                if hit or all(x['num'] for x in g[:-1]) and not g[-1]['num'] and g[-1]['k'] == '名詞' and g[0]['num']:
                    toks[i:i + n] = [dict(g[0], e=g[-1]['e'], base=hit or s, lemma='', k='名詞' if not hit else g[0]['k'], num=False)]; break
        i += 1
    # 读音那一格不能从中间切开
    U, pos, cells = units(ruby), 0, []
    for c, r in U: cells.append((pos, pos + len(c), c, r)); pos += len(c)
    i = 0
    while i < len(toks) - 1:
        if any(a < toks[i]['e'] < e for a, e, _, _ in cells): toks[i]['e'] = toks[i + 1]['e']; toks[i]['k'] = toks[i]['k'] or toks[i + 1]['k']; toks[i]['base'] = ja[toks[i]['a']:toks[i]['e']]; del toks[i + 1]
        else: i += 1
    out, last = [], 0
    for t in toks:
        if t['a'] > last: out.append([ja[last:t['a']]])
        txt = ''.join(f'{{{c}|{r}}}' if r else c for a, e, c, r in cells if t['a'] <= a < t['e']); last = t['e']
        if not t['k']: out.append([txt]); continue
        surf = ja[t['a']:t['e']]; g = gloss(t['base'], t['lemma'], surf, mine) or [t['base'] if re.search('[一-龯ァ-ヶ]', t['base']) or not re.search('[一-龯]', surf) else surf, '', '']
        out.append([txt, *g])
    if last < len(ja): out.append([ja[last:]])
    assert ''.join(re.sub(r'\{([^|]+)\|[^}]+\}', r'\1', s[0]) for s in out) == ja, (ja, out)
    return out

def times(pid, n):
    """每句从几秒到几秒。没写好的，照停顿切"""
    v = load(K + 'data/voice.json') if os.path.exists(K + 'data/voice.json') else {}
    f = f'{K}audio/{pid}.mp3'; whole = float(subprocess.check_output(['ffprobe', '-v', '0', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))
    if pid in v:
        if len(v[pid]) != n: sys.exit(f'{pid} 有 {n} 句，voice.json 写了 {len(v[pid])} 句')
        return [(max(0, a - .08), min(whole, b + .12)) for a, b in v[pid]], whole
    log = subprocess.run(['ffmpeg', '-i', f, '-af', 'silencedetect=noise=-42dB:d=0.18', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gaps = [(float(a), float(b)) for a, b in re.findall(r'silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)', log)]
    inner = [g for g in gaps if g[0] > .3 and g[1] < whole - .1]; cut = sorted(sorted(inner, key=lambda g: g[0] - g[1])[:n - 1])
    if len(cut) != n - 1: sys.exit(f'{pid} 要切 {n} 句，只找到 {len(cut)} 处停顿')
    short, rest = min(b - a for a, b in cut) if cut else 9, sorted((b - a for a, b in inner if (a, b) not in cut), reverse=True)
    if rest and short - rest[0] < .08: print(f'  {pid} 有停顿分不清是句间还是句中（{short:.2f} 和 {rest[0]:.2f} 秒），请听一下')
    s = next((b for a, b in gaps if a <= .05), 0); e = next((a for a, b in gaps if b >= whole - .05), whole); edge = [s] + [x for g in cut for x in g] + [e]
    return [(max(0, edge[i * 2] - .08), min(whole, edge[i * 2 + 1] + .12)) for i in range(n)], whole

out, miss = [], {}
for pid in load(K + 'script/order.json'):
    p = load(f'{K}script/{pid}.json')
    if not os.path.exists(f'{K}audio/{pid}.mp3'): print('  没有录音，先不放：', pid); continue
    mine = {w: (r, z) for w, r, z in p['words']}; tt, whole = times(pid, len(p['lines'])); lines = []
    for i, (l, (a, b)) in enumerate(zip(p['lines'], tt), 1):
        own = {**mine, **{w: (r, z) for n, w, r, z in p.get('fix', []) if n == i}}  # fix：只在这一句里这么讲，[第几句, 词, 读音, 中文]
        seg = split(l['ja'], l['ruby'], own); w, seen = [], set()
        for s in seg:
            if len(s) > 1 and s[3] and s[1] not in seen: seen.add(s[1]); w.append(s[1:])
            if len(s) > 1 and not s[3]: miss.setdefault(s[1], pid)
        w.sort(key=lambda x: x[0] not in mine)
        lines.append(dict(who=l['who'], ja=l['ja'], ruby=l['ruby'], zh=l['zh'], a=round(a, 2), b=round(b, 2), seg=seg, w=w[:6], g=[[g, z] for n, g, z in p['gram'] if n == i], **({'me': True} if l['who'] == p.get('you') else {})))
    x = dict(id=pid, name=p['name'], type=p['type'], level=p['level'], scene=p['scene'], art=p['pic'], sec=round(whole), lines=lines)
    if p['type'] == '连续剧': x['ep'] = int(pid[1:])
    if p['type'] == '办事': x['act'] = True  # 可以扮演其中一个人
    out.append(x)
old = load(K + 'data/old.json')
json.dump({'pieces': out + old}, open(K + 'data/pieces.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), '篇新的，', len(old), '篇旧的；', round(sum(p['sec'] for p in out) / 60, 1), '分钟')
if miss: print('没有中文的词：', '、'.join(f'{w}({p})' for w, p in miss.items()))
