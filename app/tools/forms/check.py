# 【系统：变形库】用另一种办法核一遍变好的样子：拿日语的词法分析（fugashi 加 unidic-lite，和 sudachi）倒着拆回去，看还是不是这个词、是不是这种形、读音对不对；例句的读音也对一遍。
# 先 node tools/build-forms.mjs --out 目录，再 python3 tools/forms/check.py 目录/forms.json。列出来的一条一条由人看：机器也会拆错（降ります 是おります还是ふります，它看不出）。
import json, sys
import fugashi
from sudachipy import dictionary, tokenizer

data = json.load(open(sys.argv[1], encoding='utf8'))
tag, sud = fugashi.Tagger(), dictionary.Dictionary().tokenizer(tokenizer.Tokenizer.SplitMode.A)
hira = lambda s: ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in s or '')
# 变好以后，动词自己是哪种活用、后面跟着什么
WANT = {
    'masu': ('連用形', ['ます']), 'te': ('連用形', ['て', 'で']), 'ta': ('連用形', ['た', 'だ']), 'nai': ('未然形', ['ない']), 'dic': ('終止形', []), 'ba': ('仮定形', ['ば']),
    'yo': ('意志推量形', []), 'do': ('命令形', []), 'pass': ('未然形', ['れる', 'られる']), 'make': ('未然形', ['せる', 'させる']),
    'a-nai': (None, ['ない']), 'a-ta': (None, ['た', 'だった', 'だっ', 'だ']), 'a-te': (None, ['て', 'で']), 'a-ku': (None, ['に']), 'a-na': (None, ['な']),
}
odd = 0
def say(*x):
    global odd; odd += 1; print('　'.join(map(str, x)))
read = lambda ws: hira(''.join(w.feature.kana or w.surface for w in ws))
for w in data['words']:
    base = tag(w['ja'])[-1].feature.orthBase if w['of'] == 'verb' else None
    for f, s in w['shapes'].items():
        ws = tag(s['ja'])
        if read(ws) != s['kana']: say('读音', w['id'], f, s['ja'], '这里 ' + s['kana'], '它 ' + read(ws))
        if w['of'] == 'verb':
            i = 1 if w['type'] == 3 and w['ja'] not in ('する', '来る') else 0; v = ws[i]; form, tail = WANT.get(f, (None, None)); got = v.feature.orthBase
            if f == 'can':   # 読める、食べられる、できる
                if w['type'] == 1:
                    if v.feature.cType.split('-')[0] != '下一段' or not v.surface.endswith('る') or len(ws) != 1: say('可能', w['id'], s['ja'], [x.surface for x in ws])
                elif w['type'] == 2 and [x.feature.orthBase for x in ws] != [base, 'られる']: say('可能', w['id'], s['ja'], [x.surface for x in ws])
                continue
            if f == 'nai' and w['id'] == 'ある': continue
            if got != base: say('原形', w['id'], f, s['ja'], f'拆成 {got}')
            elif form and not (v.feature.cForm or '').startswith(form): say('活用', w['id'], f, s['ja'], v.feature.cForm)
            if (len(ws) - i - 1 != len(tail[:1])) or (tail and ws[-1].feature.orthBase not in tail and ws[-1].surface not in tail): say('后面', w['id'], f, s['ja'], [x.surface for x in ws])
        m = list(sud.tokenize(s['ja']))
        if w['of'] == 'verb' and f not in ('can',) and not (w['id'] == 'ある' and f == 'nai'):
            at = 1 if w['type'] == 3 and w['ja'] not in ('する', '来る') else 0
            if m[at].dictionary_form() != (w['ja'] if at == 0 else 'する'): say('sudachi 原形', w['id'], f, s['ja'], m[at].dictionary_form())
        if w['of'] == 'adj':
            if m[0].dictionary_form() not in (w['ja'], 'よい'): say('sudachi 原形', w['id'], f, s['ja'], m[0].dictionary_form())
for l in [x for f in data['forms'] for x in f['use']] + data['lines']:
    a, k = l['full'], ''.join(hira(x.reading_form()) for x in sud.tokenize(l['full']['ja']))
    b = hira(''.join(x.feature.kana or x.surface for x in tag(a['ja'])))
    if a['kana'] not in (k, b): say('例句读音', l['id'], a['ja'], '这里 ' + a['kana'], 'sudachi ' + k, 'unidic ' + b)
print(f'变好的样子 {sum(len(w["shapes"]) for w in data["words"])}，例句 {sum(len(f["use"]) for f in data["forms"]) + len(data["lines"])}，对不上的 {odd}')
