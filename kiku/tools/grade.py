#!/usr/bin/env python3
"""【系统：内容】量一篇有多难：听力和阅读用同一把尺子，1 到 7 级，每级什么样写在 script/难度.md。
在仓库根目录跑：python3 kiku/tools/grade.py            全部，跟标着的级别对一遍，差得远的列出来
              python3 kiku/tools/grade.py N01 R7      只量这几篇（听力编号，或者书的编号）
要装：pip install fugashi unidic-lite。词的级别：tools/jlpt.txt。
量得出来的只有词、句子长短、语法、快慢。绕不绕、要不要背景，量不出来，最后人定。差一级以内都算对得上。"""
import json, os, re, sys
import fugashi
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'; load = lambda p: json.load(open(K + p, encoding='utf-8')); T = fugashi.Tagger()
LV = {w: 5 - i for i, l in enumerate(x for x in open(K + 'tools/jlpt.txt', encoding='utf-8').read().split('\n') if x and x[0] != '#') for w in reversed(l.split())}
# 语法：从句子的样子认。数字是这一样出现，至少像几级（JLPT 的 N）
GRAM = [(r, n) for n, rs in {
    4: 'と思(?:う|い|っ) ながら ば[、。]? なら[、。] (?:て|で)(?:しま|ちゃ|じゃ)[いっうわ] ちゃ(?:う|っ|い) てお[いかく] てみ[たてるま] ように なければ なくて[はも] そう(?:だ|です)[。よ] (?:られ|れ)(?:た|て|る|ま) (?:させ|せ)(?:た|て|る|ま) てくれ てもら てあげ はず つもり かもしれ のに[、。] すぎ やす(?:い|く) にく(?:い|く) たら[、] んです って[、。言]'.split(),
    3: 'わけ ことに(?:な|し) という(?:の|こと) によって に対して として みたい らしい っぽ たばかり ところ(?:だ|で|に|が) ほど[、。] くせに うちに たび 一方 かわりに だけで(?:な|は) ようと(?:し|思) ずに んだって っけ[。？]? もの(?:だ|で) さえ しかな'.split(),
    2: 'ざるを に違いな に過ぎ に限 を通じ 以上[、は] からには 上に[、] ものの[、] っこな がち つつ かねな どころ べき 次第 際に 恐れ にもかかわらず 得[るな]'.split(),
    1: 'んばかり ともなると をもって なりに を禁じ 極まり ずには いられ に足る までもな といえども ながらも んがため'.split()}.items() for r in rs]
GRAM = [(re.compile(r), n) for r, n in GRAM]; SKIP = {'助詞', '助動詞', '補助記号', '空白', '記号', '接尾辞'}
kata = lambda s: ''.join(chr(ord(c) + 96) if 'ぁ' <= c <= 'ゖ' else c for c in s); beats = lambda s: len(re.findall('[ァ-ヶー][ャュョァィゥェォ]?', kata(s)))
def measure(lines, sec=None):
    """lines：[(日文, 假名 或 None)] → 生词占多少、一句几拍、语法、每秒几拍"""
    at, bag, sent, gram, hard = {5: 0, 4: 0, 3: 0, 2: 0, 1: 0, 0: 0}, 0, [], [], []
    for ja, kana in lines:
        for s in re.split('(?<=[。！？…])', ja):
            s = re.sub('[「」『』]', '', s)
            if not re.search('[ぁ-んァ-ヶ一-龯]', s): continue
            n = 0
            for t in T(s):
                f = t.feature; n += beats(f.pron or f.kana or t.surface)
                if f.pos1 in SKIP or f.pos2 in ('固有名詞', '数詞'): continue
                ws = [w for w in (f.orthBase, (f.lemma or '').split('-')[0], t.surface) if w]; lv = max((LV.get(w, 0) for w in ws), default=0); at[lv] += 1; bag += 1
                if lv < 4: hard.append(f.orthBase or t.surface)
            sent.append(n)
        gram += [n for r, n in GRAM if r.search(ja)]
    sent.sort(); k = max(1, len(sent)); bag = bag or 1
    return dict(n3=sum(at[i] for i in (3, 2, 1, 0)) / bag, n4=at[4] / bag, long=sent[int(k * .85)], mid=sum(sent) / k, g4=sum(g == 4 for g in gram) / len(lines), g3=sum(g == 3 for g in gram) / len(lines), g2=sum(g < 3 for g in gram) / len(lines), pace=sum(sent) / sec if sec else None, hard=hard)
def step(m, total):
    """几个数合成一个级别。切在哪，是拿人标过的几十篇对出来的"""
    x = .55 + m['n3'] * 4.2 + m['n4'] * 1.6 + max(0, m['long'] - 9) * .055 + m['g4'] * .75 + m['g3'] * 1.1 + m['g2'] * 2.4
    if m['pace']: x += (m['pace'] - 5.5) * .25 + max(0, total - 35) * .006  # 只有听力：快不快，要听多久
    return x
def pieces():
    for p in load('data/pieces.json')['pieces']: yield p['id'], p['name'], p['level'], [(l['ja'], None) for l in p['lines']], sum(l['b'] - l['a'] for l in p['lines']), p['sec']
def books():
    for b in load('data/books.json')['books']: yield b['id'], b['zh'], b['level'], [(l['ja'], None) for e in load(f"data/books/{b['id']}.json")['eps'] for l in e['lines']], None, 0
if __name__ == '__main__':
    only = set(sys.argv[1:])
    for f in (pieces, books):
        for i, name, lv, lines, sec, total in f():
            if only and i not in only: continue
            m = measure(lines, sec); x = step(m, total)
            print(f"{i:4} 标 {lv} 量 {x:.1f}{' ←' if abs(x - lv) > 1 else '  '} N3以上 {m['n3']:.0%} N4 {m['n4']:.0%} 长句 {m['long']} 平均 {m['mid']:.0f} 语法 {m['g4']:.2f}/{m['g3']:.2f}/{m['g2']:.2f} " + (f"每秒 {m['pace']:.1f} 拍 {total} 秒 " if sec else '') + name + (('　' + ' '.join(dict.fromkeys(m['hard']))) if only else ''))
