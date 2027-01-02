#!/usr/bin/env python3
"""【系统：复习】语法表：script/语法表.txt → data/grammar.json。顺便查：格子够不够、说法和编号有没有重的。"""
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
out, ids, names, bad = [], set(), set(), []
for n, line in enumerate((ROOT / 'script/语法表.txt').read_text('utf-8').splitlines(), 1):
    if not line.strip() or line.startswith('//'): continue
    c = [x.strip() for x in line.split('|')]
    if len(c) != 8 or not all(c[:7]): bad.append(f'第 {n} 行：要八格，前七格不能空'); continue
    i, w, zh, how, lv, ja, jz, also = c
    if i in ids: bad.append(f'第 {n} 行：编号 {i} 重了')
    if w in names: bad.append(f'第 {n} 行：说法 {w} 重了')
    if lv not in '1234567': bad.append(f'第 {n} 行：级别 {lv}')
    ids.add(i); names.add(w); out.append({'id': i, 'w': w, 'zh': zh, 'how': how, 'lv': int(lv), 'ja': ja, 'jz': jz, 'also': also.split()})
if bad: print('\n'.join(bad)); sys.exit(1)
(ROOT / 'data/grammar.json').write_text('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in out) + '\n]\n', 'utf-8')
print(len(out), '条')
