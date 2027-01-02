#!/usr/bin/env python3
"""【系统：内容】听力的草稿 → script/编号.json，顺便查。写稿的规矩看 script/写听力.md。
  python3 kiku/tools/draft.py 草稿.txt           只查，不写
  python3 kiku/tools/draft.py 草稿.txt --write   查过没有 ✗ 才写进 script/，剧的名字写进 script/shows.json
要装：pip install fugashi unidic-lite。✗ 必须改，△ 自己看着办。"""
import json, os, re, sys
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; sys.path[:0] = [K + 'tools', K + 'tools/book']
import furigana as F, grade as G
VOICES = json.load(open(K + 'tools/voices.json', encoding='utf-8')); KINDS = ['连续剧', '一个人讲', '两个人聊', '小知识', '办事']
LONG = {1: (24, 46), 2: (36, 72), 3: (52, 105), 4: (60, 150)}; PACE = {1: 6.0, 2: 6.7, 3: 7.3, 4: 7.8}
def parse(path):
    shows, out, cur, bad = [], [], None, []
    for n, l in enumerate(open(path, encoding='utf-8'), 1):
        l = l.rstrip('\n'); p = l.split('|')
        if not l.strip() or l.startswith('//'): continue
        if l.startswith('## '):
            if len(p) < 6: bad.append(f'第 {n} 行：剧要写六样：编号|剧名|级|简介|封面|人物=声音'); continue
            shows.append(dict(id=p[0][3:].strip(), name=p[1], level=int(p[2]), intro=p[3], art=p[4], speak=dict(x.split('=') for x in p[5].split(',')))); continue
        if l.startswith('# '):
            i = p[0][2:].strip(); show = next((s for s in shows if i.startswith(s['id'] + '-')), None)
            if show and len(p) == 4: cur = dict(id=i, type='连续剧', name=p[1], level=show['level'], scene=p[2], pic=p[3], show=show['id'], ep=int(i.split('-')[1]), speak=show['speak'])
            elif not show and len(p) in (7, 8): cur = dict(id=i, type=p[1], name=p[2], level=int(p[3]), scene=p[4], pic=p[5], speak=dict(x.split('=') for x in p[6].split(',')), **({'you': p[7]} if len(p) == 8 else {}))
            else: bad.append(f'第 {n} 行：标题写得不对：{l}'); cur = None; continue
            cur.update(lines=[], words=[], gram=[], fix=[]); out.append(cur); continue
        if not cur: bad.append(f'第 {n} 行：不知道是哪一篇的'); continue
        w = cur['id']
        try:
            if p[0] == 'g': cur['gram'].append([int(p[1]), p[2], p[3]])
            elif p[0] == 'w': cur['words'].append(p[1:4])
            elif p[0] == 'f': cur['fix'].append([int(p[1]), *p[2:5]])
            elif p[0] == 's': cur['lines'][int(p[1]) - 1]['say'] = p[2]
            elif len(p) == 4:
                who, ja, kana, zh = p; r = F.ruby(ja, kana)
                if r is None: bad.append(f'{w} 第 {len(cur["lines"]) + 1} 句：假名和日文对不上：{ja} ／ {kana}')
                if who not in cur['speak']: bad.append(f'{w}：{who} 没写声音')
                cur['lines'].append(dict(who=who, ja=ja, ruby=(r or ja).replace('\u200b', ''), kana=kana, zh=zh))
            else: bad.append(f'第 {n} 行：认不出：{l}')
        except (ValueError, IndexError) as x: bad.append(f'第 {n} 行：{x}：{l}')
    return shows, out, bad
def check(shows, out, bad):
    note, arts = [], set(f[:-5] for f in os.listdir(K + '../art')); had = {f[:-5] for f in os.listdir(K + 'script') if f.endswith('.json')}
    for s in shows:
        for v in s['speak'].values():
            if v not in VOICES: bad.append(f"{s['id']}：没有这个声音：{v}")
        if s['art'] not in arts: bad.append(f"{s['id']}：没有这张图：{s['art']}")
        if len(set(s['speak'].values())) < len(s['speak']): note.append(f"{s['id']}：两个人用了同一个声音")
    for p in out:
        i = p['id']; say = len(p['lines'])
        if p['type'] not in KINDS: bad.append(f"{i}：没有这一类：{p['type']}")
        if p['pic'] not in arts: bad.append(f"{i}：没有这张图：{p['pic']}")
        for v in p['speak'].values():
            if v not in VOICES: bad.append(f'{i}：没有这个声音：{v}')
        if p.get('you') and p['you'] not in p['speak']: bad.append(f"{i}：扮演的人不在里面：{p['you']}")
        for g in p['gram']:
            if not 1 <= g[0] <= say: bad.append(f'{i}：语法写在第 {g[0]} 句，只有 {say} 句')
        if not 1 <= len(p['gram']) <= 4: note.append(f"{i}：语法 {len(p['gram'])} 条，1 到 4 条正好")
        b = sum(G.beats(re.sub(r'[^ぁ-んァ-ヶー]', '', l['kana'])) for l in p['lines']); sec = b / PACE.get(p['level'], 7.8) * 1.12 + .75 * (say - 1) + .7; lo, hi = LONG.get(p['level'], (30, 200)); m = G.measure([(l['ja'], None) for l in p['lines']], sec); x = G.step(m, sec)
        line = f"{i} {p['name']} {say} 句，约 {sec:.0f} 秒，标 {p['level']} 量 {x:.1f}，长句 {m['long']} 拍，N3 以上 {m['n3']:.0%}：{' '.join(dict.fromkeys(m['hard']))}"
        flag = (['太短' if sec < lo else '太长'] if not lo <= sec <= hi else []) + (['难了'] if x - p['level'] > .8 else ['容易了'] if p['level'] - x > .9 else []); print(('△ ' + '、'.join(flag) + '　' if flag else '　') + line)
        for k, l in enumerate(p['lines'], 1):
            if re.search(r'[。！？…」]$', l['ja']) is None: note.append(f'{i} 第 {k} 句没有句末标点')
            if len(re.sub(r'[^ぁ-んァ-ヶー]', '', l['kana'])) > {1: 26, 2: 36, 3: 48}.get(p['level'], 60): note.append(f"{i} 第 {k} 句太长，听不完：{l['ja']}")
    for s in shows:
        eps = [p['ep'] for p in out if p.get('show') == s['id']]
        if eps != list(range(1, len(eps) + 1)): bad.append(f"{s['id']} 的集数不连着：{eps}")
    for x in note: print('△ ' + x)
    for x in bad: print('✗ ' + x)
    return not bad
if __name__ == '__main__':
    path = next(a for a in sys.argv[1:] if a[0] != '-'); shows, out, bad = parse(path); ok = check(shows, out, bad)
    print(len(out), '篇', '没有 ✗' if ok else '有 ✗，先改')
    if ok and '--write' in sys.argv:
        f = K + 'script/shows.json'; old = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else []; ids = {s['id'] for s in shows}
        json.dump([s for s in old if s['id'] not in ids] + [{k: v for k, v in s.items() if k != 'speak'} for s in shows], open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        for p in out:
            f = f"{K}script/{p['id']}.json"; was = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}
            if was.get('rec'): p['rec'] = was['rec']
            json.dump(p, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print('写了', len(out), '篇')
