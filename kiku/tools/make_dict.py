#!/usr/bin/env python3
"""【系统：单词本】搜词用的词典 → data/dict.json：[[词, 读音, 中文]]。在仓库根目录跑：python3 kiku/tools/make_dict.py
三处合起来：2000 个核心词（script/词/两千词.json）、对话里出现过的词（script/词/对话里的词.json），和听力里讲过的词。前两份 2027-01-02 从波波岛日语抄过来，以后两边各改各的。"""
import json, re
load = lambda p: json.load(open(p, encoding='utf-8')); out = {}
def add(w, r, zh):
    w, r, zh = w.strip('〜^ '), r.split('・')[0].strip(), zh.replace(';', '；').strip()
    if w and r and zh and w not in out and re.search('[ぁ-んァ-ヶ一-龯]', w) and not re.search('人名|地名|店名|站名', zh): out[w] = [w, r, zh]
for w, x in load('kiku/script/词/两千词.json')['words'].items(): add(w, x['kana'], x['zh'])
for w, x in load('kiku/script/词/对话里的词.json').items(): add(w, x['read'], x['zh'])
for p in load('kiku/data/pieces.json')['pieces']:
    for l in p['lines']:
        for s in l['seg']:
            if len(s) == 4 and s[3] and not re.match('[〇一二三四五六七八九十百千万何数]', s[1]): add(*s[1:])  # 三百円、四人 这种不收
json.dump(list(out.values()), open('kiku/data/dict.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print(len(out), '个词')
