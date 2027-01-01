#!/usr/bin/env python3
"""从波波岛的对话里挑，切好录音，写成 data/pieces.json。在仓库根目录跑：python3 kiku/tools/make_pieces.py
加新的：在 PICKS 末尾加一行（编号用过就不改、不重排，记录靠它认）。长对话写起止句号，切成一分钟左右。"""
import json, glob, subprocess, os
PICKS = [  # 编号, 对话, 从第几句, 到第几句, 名字, 分组, 场合（None 用原来的）, 配图
 ('001', '10.1-01', 0, 99, '订和食店', '打电话预约', None, 'p-phonebooth'),
 ('002', '10.1-06', 0, 99, '订小餐厅', '打电话预约', None, 'p-diner'),
 ('003', '10.1-07', 0, 99, '订烤肉店', '打电话预约', None, 'p-izakaya'),
 ('004', '6.6-01', 0, 99, '开通新家的电', '搬家', None, 'p-home'),
 ('005', '3.L2', 0, 10, '交流会 上', '认识新朋友', '周五晚上，你第一次去交流会，先到了，坐着等。旁边的人来搭话，接着轮到你自我介绍。', 'p-cafe'),
 ('006', '3.L2', 11, 21, '交流会 下', '认识新朋友', '同一个晚上，旁边的人要先走。后来又有人来找你加 LINE。', 'p-cafe'),
 ('007', '2.L3', 0, 14, '居酒屋 上', '和同事吃饭', '周五晚上，你和同事去居酒屋。店里很热闹，你们坐到最里面，开始点菜。', 'p-izakaya'),
 ('008', '2.L3', 15, 29, '居酒屋 下', '和同事吃饭', '同一家店，你们再加点喝的，快打烊了，最后结账。', 'p-izakaya'),
 ('009', '12.L2', 0, 12, '租房：说条件、看房', '租房', '你在中介找房，先说预算和离车站多远。后来去看房，你想知道厨房怎么样。', 'p-rent'),
 ('010', '12.L2', 13, 25, '租房：材料和费用', '租房', '房子看好了。中介说要交什么材料，再告诉你一共多少钱。', 'p-rent'),
]
words = json.load(open('content/words.json')); gram = json.load(open('content/grammar.json'))
clips = {c['id']: c for c in json.load(open('content/long.json'))}
for f in glob.glob('content/*.json'):
    d = json.load(open(f))
    if isinstance(d, dict) and 'clips' in d: clips.update({c['id']: c for c in d['clips']})
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', '0', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
out = []
for pid, cid, a, b, name, group, scene, art in PICKS:
    c = clips[cid]; src = 'audio/' + c['track']['path']; st = c['track']['starts']; b = min(b, len(c['lines']) - 1)
    t0 = max(0, st[a] - .15) if a else 0; whole = dur(src); t1 = st[b + 1] - .1 if b + 1 < len(st) else whole
    dst = f'kiku/audio/{pid}.mp3'
    if not os.path.exists(dst): subprocess.run(['ffmpeg', '-v', '0', '-y', '-ss', str(t0), '-t', str(t1 - t0), '-i', src, '-ac', '1', '-b:a', '64k', dst], check=True)
    lines = []
    for i in range(a, b + 1):
        l = c['lines'][i]; nxt = (st[i + 1] if i + 1 < len(st) else whole); end = min(nxt, t1, st[i] + dur('audio/' + l['recording']) + .12)
        ws = []
        for s, e, w in l.get('w', []):
            k = words.get(w)
            if k and not w[0].isdigit() and w not in [x[0] for x in ws]: ws.append([w, k['read'], k['zh']])
        gs = [[gram[x[2]]['ja'], gram[x[2]]['zh'], gram[x[2]].get('note', '')] for x in l.get('g', []) if x[2] in gram]
        lines.append({'who': '你' if l['isMe'] else l['speaker'], 'me': l['isMe'], 'ja': l['ja'], 'ruby': (l.get('ruby') or l['ja']).replace('\u200b', ''), 'zh': l['zh'], 'a': round(st[i] - t0, 2), 'b': round(end - t0, 2), 'w': ws, 'g': gs})
    out.append({'id': pid, 'name': name, 'group': group, 'scene': scene or c['scene'], 'art': art, 'sec': round(dur(dst)), 'from': cid, 'lines': lines})
json.dump({'pieces': out}, open('kiku/data/pieces.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for p in out: print(p['id'], p['name'], p['sec'], '秒', len(p['lines']), '句')
