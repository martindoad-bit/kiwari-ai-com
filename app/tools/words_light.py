#!/usr/bin/env python3
"""する、ある、いる、なる、もの、こと：到处都有，words.py 不切。可是一句里没有别的能点的地方时，点了没反应更糟。
切好写 tools/tok-light.json {句子: [[起, 止, 词]]}；build-study.mjs 只放进没有别的词、没有说法的空档里。
新加句子以后跑一次：python3 tools/words_light.py
"""
import json, warnings
warnings.filterwarnings('ignore')
from words import spans, ROOT
LIGHT = {'為る': 'する', '有る': 'ある', '在る': 'ある', '居る': 'いる', '要る': '要る', '成る': 'なる', '物': 'もの', '事': 'こと', 'もの': 'もの', 'こと': 'こと'}
KANA = {'する', 'ある', 'いる', 'なる', 'もの', 'こと'}
if __name__ == '__main__':
    out = {}
    for ja in json.load(open(ROOT + '/tools/tok.json')):
        xs = [[s, e, LIGHT[t.normalized_form()]] for s, e, lem, t, k, po in spans(ja) if t is not None and t.normalized_form() in LIGHT and (lem in KANA or lem == '要る') and not ja.startswith('させ', s)]
        if xs: out[ja] = xs
    json.dump(out, open(ROOT + '/tools/tok-light.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(out), '句', sum(map(len, out.values())), '处')
