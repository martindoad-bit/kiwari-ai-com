"""听写用的同音写法表：手机打假名，变出来的汉字常常不是原句那个（火事 → 家事），按音算都对。
从 janome 自带的词典（mecab-ipadic，NAIST，可以自由再分发，要带版权说明）里挑：跟内容里的词念法一样的，或者内容里写成假名、手机会变成汉字的（もらう → 貰う）。
跑：python3 tools/homophones.py，写到 src/data/homophones.json：{念法: "写法 写法"}。内容大改以后再跑一次。
"""
import glob, json, os, re
import janome.sysdic as sd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KANJI = re.compile(r'[\u4e00-\u9fff々]')
hira = lambda s: ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)


def stem(b, r):
    """願う、ねがう → 願、ねが"""
    while len(b) > 1 and len(r) > 1 and not KANJI.match(b[-1]) and hira(b[-1]) == r[-1]: b, r = b[:-1], r[:-1]
    while len(b) > 1 and len(r) > 1 and not KANJI.match(b[0]) and hira(b[0]) == r[0]: b, r = b[1:], r[1:]
    return b, r


reads, kana = set(), set()
for f in glob.glob(f'{ROOT}/site/content/[0-9]*.json') + [f'{ROOT}/site/content/long.json']:
    u = json.load(open(f)); clips = u if isinstance(u, list) else u['clips']
    lines = [l for c in clips for l in c['lines']] + ([v for a in u['asks'] for v in a['variants'] + a['replies']] + u['say'] if isinstance(u, dict) else [])
    for l in lines:
        ruby = (l.get('ruby') or l['ja']).replace('\u200b', '')
        for b, r in re.findall(r'\{([^|{}]+)\|([^{}]+)\}', ruby):
            if not re.search(r'[0-9A-Za-z]', b): reads.add(stem(b, hira(r))[1])
        kana.update(x for x in re.split(r'\{[^{}]+\}|[^ぁ-んァ-ヶー]', ruby) if x)
for k, v in json.load(open(f'{ROOT}/site/content/words.json')).items():
    for r in re.split('[・／/]', v['read']): reads.add(stem(re.sub('（.*', '', k), hira(r))[1])
kana = '|'.join(hira(k) for k in kana)

out = {}
for e in sd.entries(False).values():
    surf, cost, pos, read = e[0], e[3], e[4], hira(e[8])
    if not KANJI.search(surf) or len(surf) > 6 or cost > 9500 or read == '*' or pos.startswith(('名詞,固有名詞', '名詞,数', '記号')): continue
    s, r = stem(surf, read)
    if not re.fullmatch(r'[\u4e00-\u9fff々]+', s): continue
    if r in reads or (len(read) > 2 and read in kana): out.setdefault(r, {}); out[r][s] = min(cost, out[r].get(s, 99999))
data = {'_': 'mecab-ipadic, Copyright 2000-2003 Nara Institute of Science and Technology. All Rights Reserved.', **{r: ' '.join(sorted(v, key=v.get)) for r, v in sorted(out.items())}}
json.dump(data, open(f'{ROOT}/src/data/homophones.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), sum(len(v) for v in out.values()))
