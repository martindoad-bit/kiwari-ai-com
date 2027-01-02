#!/usr/bin/env python3
"""【系统：内容】稿和录音 → data/pieces.json。在仓库根目录跑：python3 kiku/tools/make_pieces.py
要装：pip install fugashi unidic-lite；ffmpeg。
稿：script/编号.json，一篇一个；放的先后：script/order.json，新的加在后面。编号用过就不改，记录靠它认。
连续剧：编号「哪一部-第几集」（A1-01），稿里写 show 和 ep；一部一行写在 script/shows.json。
录音：audio/编号.mp3；重录过的换了名字（编号-2.mp3），写在稿的 rec。怎么配看 tools/voice_pieces.py。每句的起止：data/voice.json 有就用它；没有就找句子之间的停顿（配音时每行留半秒以上）。
最早那十篇从波波岛挑的（001–010）留在 data/old.json，不再生成；解释错了直接改那里的 seg 和 w。
单词解释写在三处，越往后越优先，都没有才查词典：
  script/extra.json  每篇都这么讲的：{"词": ["读音", "中文"]}。几个小词连着的也认（「だれも」「ほうがいい」）；前面加 ^ 是只在一句话开头才认（「^でも」）；
                     〜そうだ、〜ようだ、〜みたい 是「听说、好像、像」，跟「そう」「様」分开
  稿里的 words       这一篇都这么讲的：["词", "读音", "中文"]
  稿里的 fix         只有这一句这么讲的：[第几句, "词", "读音", "中文"]，「词」是句子里连着的一串，最多四个小词
中文只写这一句里的意思，最多两个近义的说法。三处都能在最后再加一样：点开时显示的词典形。没认出来的，跑的时候会报。"""
import collections, json, os, re, subprocess, sys
import fugashi
K = 'kiku/'; load = lambda p: json.load(open(p, encoding='utf-8'))
WORDS, VOCAB, T = load(K + 'script/词/对话里的词.json'), load(K + 'script/词/两千词.json')['words'], fugashi.Tagger()
H = lambda s: ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in s or '')
EXTRA = load(K + 'script/extra.json')
HEAD = {'名詞', '動詞', '形容詞', '副詞', '形状詞', '代名詞', '接頭辞', '感動詞', '連体詞', '接続詞'}

def units(ruby):
    """{漢字|かな} → [(字, 读音)]，假名一个字一格"""
    out = []
    for m in re.finditer(r'\{([^|{}]+)\|([^{}]+)\}|([^{}])', ruby): out.append((m[1], m[2]) if m[1] else (m[3], None))
    return out

def gloss(base, neg, lemma, surf, mine):
    say = lambda w, v: [*(v[2:] or [w]), *v[:2]]  # 第三样有就是词典形：写 ["動かせなくて", "うごかせる", "搬得动", "動かせる"]，点开显示的是 動かせる
    for w in (surf, neg, base, lemma):
        if w and w in mine: used.add(w); return say(w, mine[w])
    for w in (surf, neg):
        if w in EXTRA: return say(w, EXTRA[w])
    for w in (base, surf, lemma):
        if not w: continue
        if w in EXTRA: return say(w, EXTRA[w])
        if w in WORDS: return [w, WORDS[w]['read'], WORDS[w]['zh']]
        if w in VOCAB: return [w, VOCAB[w]['kana'], VOCAB[w]['zh']]
    return None

def split(ja, ruby, mine):
    """一句切成一个一个能点的词：[带读音的字, 词典形, 读音, 中文]；助词、标点只有第一样"""
    toks, at = [], 0
    for surface, f in ((x, t.feature) for t in T(ja) for x in (re.split('(、)', t.surface) if t.feature.pos2 == '数詞' else [t.surface])):
        at = ja.index(surface, at); p = toks[-1] if toks else dict(k=''); verb = p['k'] in ('動詞', '形容詞'); te = ja[:at].endswith(('て', 'で'))
        tail = f.pos1 == '助動詞' and not (te and f.lemma in ('です', 'だ')) or f.pos1 == '接尾辞' or (f.pos1 == '助詞' and f.pos2 == '接続助詞' and surface in ('て', 'で', 'ば', 'ちゃ', 'じゃ')) or (f.pos1 in ('動詞', '形容詞') and f.pos2 == '非自立可能' and verb and (te or ja[:at].endswith('ちゃ') or f.lemma == '無い' and ja[:at].endswith('く')))
        word = f.pos1 in HEAD and surface != '、'; lemma = (f.lemma or '').split('-')[0]; does = lemma == '為る' and p.get('does')  # 心配する、電話する：合成一个词
        if p['k'] and (does or tail and (f.pos1 != '助動詞' or verb) or p['k'] == '接頭辞'):
            p['e'] = at + len(surface)
            if does: p.update(k='動詞', lemma=p['base'], base=p['base'] + 'する')
            elif p['k'] == '接頭辞': p.update(k=f.pos1, base=f.orthBase or surface, lemma=lemma)
            elif p['cnt']: p.update(base=ja[p['a']:p['e']], lemma='', num=False)  # 五人、三日後：数字带着后面的单位算一个词
            elif verb and f.pos1 == '接尾辞': p.update(k='名詞', base=ja[p['a']:p['e']], lemma='')  # 作り方、言いすぎ
            if lemma in ('無い', 'ない', 'ず') and not p['neg']: p['neg'] = p['stem'] + 'ない'  # しれません、しれない 都认成 しれない
        else:
            toks.append(dict(a=at, e=at + len(surface), k=f.pos1 if word else '', base=surface if f.pos2 == '数詞' else f.orthBase or surface, lemma=lemma, num=f.pos2 == '数詞', cnt=f.pos2 == '数詞', stem=surface, neg=''))
            if f.pos2 == '助動詞語幹': toks[-1].update(base='〜' + surface + ('だ' if surface != 'みたい' else ''), lemma='', like=True)  # だそうです（听说）、のようです（好像），跟「そう」「様」不是一个词
        toks[-1]['does'] = 'サ変' in (f.pos3 or ''); at += len(surface)
    # 词组：两三个词并成一个。稿里写的（words、fix）和 extra.json 里的，从助词开始也行，「^でも」是只在一句话开头才认；词典里有的，两头都得是词
    i = 0
    while i < len(toks):
        head = not toks[i]['a'] or ja[toks[i]['a'] - 1] in '。、！？…「『'
        for n in (4, 3, 2, 1):
            g = toks[i:i + n]
            if len(g) == n and all(x['e'] == y['a'] for x, y in zip(g, g[1:])):
                s, pre = ja[g[0]['a']:g[-1]['e']], ja[g[0]['a']:g[-1]['a']]; forms = [s, pre + g[-1]['base'], *([pre + g[-1]['neg']] if g[-1]['neg'] else [])]
                hit = next((w for w in forms if w in mine or w in EXTRA and not g[0].get('like')), None) if n > 1 or s in mine else None
                hit = hit or (next(('^' + w for w in forms if '^' + w in EXTRA), None) if head else None)
                ends = n > 1 and g[0]['k'] and g[-1]['k']
                hit = hit or (next((w for w in forms[:2] if w in WORDS or w in VOCAB), None) if ends else None)
                if hit or ends and all(x['num'] for x in g[:-1]) and not g[-1]['num'] and g[-1]['k'] == '名詞':
                    toks[i:i + n] = [dict(g[0], e=g[-1]['e'], base=hit or s, lemma='', neg='', k=g[0]['k'] or '詞組' if hit else '名詞', num=False, like=True)]; break
        i += 1
    # 读音那一格不能从中间切开
    U, pos, cells = units(ruby), 0, []
    for c, r in U: cells.append((pos, pos + len(c), c, r)); pos += len(c)
    i = 0
    while i < len(toks) - 1:
        if any(a < toks[i]['e'] < e for a, e, _, _ in cells): toks[i]['e'] = toks[i + 1]['e']; toks[i]['k'] = toks[i]['k'] or toks[i + 1]['k']; toks[i]['base'] = ja[toks[i]['a']:toks[i]['e']]; toks[i]['neg'] = ''; del toks[i + 1]
        else: i += 1
    out, last = [], 0
    for t in toks:
        if t['a'] > last: out.append([ja[last:t['a']]])
        surf = ja[t['a']:t['e']]; here = [(c, r) for a, e, c, r in cells if t['a'] <= a < t['e']]; txt = ''.join(f'{{{c}|{r}}}' if r else c for c, r in here); last = t['e']
        if not t['k']: out.append([txt]); continue
        g = gloss(t['base'], t['neg'], t['lemma'], t['base'] if t.get('like') else surf, mine)
        if not g and re.fullmatch('[ぁ-ん]', surf): out.append([txt]); continue
        g = g or [t['base'] if re.search('[一-龯ァ-ヶ]', t['base']) or not re.search('[一-龯]', surf) else surf, '', '']
        g[0] = g[0].lstrip('^〜'); say = H(''.join(r or c for c, r in here))
        if '・' in g[1]: g[1] = next((r for r in g[1].split('・') if say.startswith(H(r))), g[1])  # 何（なん・なに）：这一句里怎么读就写哪个
        if g[1] == H(g[0]): g[1] = g[0]  # 全是假名的，不用再标一遍
        out.append([txt, *g])
    if last < len(ja): out.append([ja[last:]])
    assert ''.join(re.sub(r'\{([^|]+)\|[^}]+\}', r'\1', s[0]) for s in out) == ja, (ja, out)
    return out

# 数字带着单位的（四人、二時、三百円）：点开有中文，不进单词单子。读音照这一句的假名
COUNT = {'人': '个人', '時': '点', '分': '分（钟）', '円': '日元', '枚': '张', '個': '个', 'つ': '个', '回': '次', '度': '次', '歳': '岁', '階': '楼', '号室': '号房', '番': '号', 'グラム': '克', 'キロ': '公斤；公里', '年': '年', '月': '月', '日': '日', '日間': '天', '週間': '个星期', 'か月': '个月', '時間': '个小時', '秒': '秒', '匹': '只，条', '冊': '本', '杯': '杯', '台': '台', '軒': '家', '泊': '晚', '通': '封', '歩': '步', '名': '位', '名様': '位', '行': '行', 'ページ': '页', '箱': '箱', '割': '成', 'センチ': '厘米', '晩': '个晚上', '年間': '年', '分後': '分钟后', '時間後': '个小时后', '人とも': '个人都', '人分': '人份', '両': '節', '曲': '首', '丁目': '丁目', '倍': '倍', '代': '几岁的人'}
COUNT['本'] = '根、瓶、把（数长的东西）'; COUNT['部屋'] = '间房'; COUNT['時間'] = '个小时'; COUNT['両'] = '节'
def count(w):
    m = re.fullmatch('([〇一二三四五六七八九十百千万0-9]+|何|数)(.*)', w)
    if not m: return None
    n, u = m.groups()
    if not u: return n
    n = {'何': '几', '数': '几'}.get(n, '两' if n == '二' and u not in ('階', '月', '日', '番', '号室', '丁目', '割', '分') else n)
    if re.fullmatch('点[〇一二三四五六七八九]+', u): return w
    if u[-1:] == '目' and (u[:-1] in COUNT or u == '番目'): return f"第{n.replace('两', '二')}{'个' if u == '番目' else COUNT[u[:-1]]}"
    if u == 'パーセント': return f'百分之{n}'.replace('两', '二')
    if u == '日': return f'{n}号；{n}天'
    if u not in COUNT: return None
    return n + COUNT[u]

def times(pid, n, rec):
    """每句从几秒到几秒。没写好的，照停顿切"""
    v = load(K + 'data/voice.json') if os.path.exists(K + 'data/voice.json') else {}
    f = f'{K}audio/{rec}.mp3'; whole = float(subprocess.check_output(['ffprobe', '-v', '0', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))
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

ALL = '--words' in sys.argv  # 只查词：还没配音的也看，一样都不写
out, miss, used = [], {}, set()
for pid in load(K + 'script/order.json'):
    p = load(f'{K}script/{pid}.json')
    rec = p.get('rec', pid)
    if not ALL and not os.path.exists(f'{K}audio/{rec}.mp3'): print('  没有录音，先不放：', pid); continue
    mine = {w: v for w, *v in p['words']}; tt, whole = ([(0, 1)] * len(p['lines']), 1) if ALL else times(pid, len(p['lines']), rec); lines, hits = [], set()
    for i, (l, (a, b)) in enumerate(zip(p['lines'], tt), 1):
        here = {w: v for n, w, *v in p.get('fix', []) if n == i}; used.clear()  # fix：只在这一句里这么讲，[第几句, 词, 读音, 中文]
        seg = split(l['ja'], l['ruby'], {**mine, **here}); w, seen = [], set(); hits |= used
        if here.keys() - used: print(f'  {pid} 第 {i} 句，fix 没认出来：', '、'.join(here.keys() - used))
        for s in seg:
            if len(s) > 1 and not s[3] and count(s[1]): s[2], s[3] = ''.join(r or c for c, r in units(s[0])), count(s[1]); continue
            if len(s) > 1 and s[3] and s[1] not in seen: seen.add(s[1]); w.append(s[1:])
            if len(s) > 1 and not s[3]: miss.setdefault(s[1], f'{pid}#{i} {l["ja"]}')
        w.sort(key=lambda x: 1 if x[2].endswith('人名') else 0 if x[0] not in mine else -1)
        lines.append(dict(who=l['who'], ja=l['ja'], ruby=l['ruby'], zh=l['zh'], a=round(a, 2), b=round(b, 2), seg=seg, w=w, g=[[g, z] for n, g, z in p['gram'] if n == i], **({'me': True} if l['who'] == p.get('you') else {})))
    if mine.keys() - hits: print(f'  {pid} words 没用上：', '、'.join(w for w in mine if w not in hits))
    x = dict(id=pid, name=p['name'], type=p['type'], level=p['level'], scene=p['scene'], art=p['pic'], sec=round(whole), **({'rec': rec} if rec != pid else {}), lines=lines)
    if p['type'] == '连续剧': x.update(show=p.get('show', pid[0]), ep=p.get('ep') or int(pid[1:]))  # 最早那部 S01–S16 稿里没写，从编号看
    if p['type'] == '办事': x['act'] = True  # 可以扮演其中一个人
    out.append(x)
if ALL: [print(w, '|', at) for w, at in miss.items() if not re.match('[〇一二三四五六七八九十百千万何半0-9０-９]', w)]; sys.exit()
# 单子一句最多六个词：稿里解释过的先留，再留四十篇里少见的；「でも」「私」到处都有，让出来。没进单子的，点一下还是有
often = collections.Counter(w[0] for p in out for l in p['lines'] for w in l['w'])
for p in out:
    told = {(v[2:] or [w])[0] for w, *v in load(f"{K}script/{p['id']}.json")['words']}
    for l in p['lines']:
        keep = sorted(l['w'], key=lambda w: (w[0] not in told, w[2].endswith('人名'), often[w[0]]))[:6]; l['w'] = [w for w in l['w'] if w in keep]
old = load(K + 'data/old.json')
# 连续剧一部一行（script/shows.json）：名字、难度、讲什么、封面。没配齐录音的，整部先不放：听到一半没有下文，比没有还糟
shows, full = [], {}
for pid in load(K + 'script/order.json'):
    p = load(f'{K}script/{pid}.json')
    if p['type'] == '连续剧': full.setdefault(p.get('show', pid[0]), set()).add(p.get('ep') or int(pid[1:]))
for s in load(K + 'script/shows.json'):
    eps, want = {x['ep'] for x in out if x.get('show') == s['id']}, full.get(s['id'], set())
    if want != set(range(1, len(want) + 1)): sys.exit(f"{s['name']} 集数不连着：{sorted(want)}")
    if not want or eps != want: print(f"  录音 {len(eps)}/{len(want)} 集，先不放：", s['name']); out = [x for x in out if x.get('show') != s['id']]; continue
    shows.append({k: s[k] for k in ('id', 'name', 'level', 'intro', 'art')})
lone = {x['show'] for x in out if x.get('ep')} - {s['id'] for s in shows}
if lone: sys.exit(f'shows.json 里没有这部：{lone}')
json.dump({'shows': shows, 'pieces': out + old}, open(K + 'data/pieces.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), '篇新的，', len(old), '篇旧的；', round(sum(p['sec'] for p in out) / 60, 1), '分钟')
if miss: print('没有中文的词：', '、'.join(f"{w}({p.split('#')[0]})" for w, p in miss.items()))
