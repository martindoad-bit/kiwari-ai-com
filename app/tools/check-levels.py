import json,sys,re,collections,os
J=json.load(open('/mnt/user-data/outputs/生活日语全部内容.json'))
BAN=re.compile('难点|挑战|考验|考察|复杂|提升|能力|打卡|L[1-4]|难度')
only=sys.argv[1:]; bad=0; C=collections.Counter(); V=collections.Counter(); P=collections.Counter()
for s in J['scenes']:
    for u in s['units']:
        i=u['id']
        if only and not any(i==x or i.startswith(x+'.') for x in only): continue
        f=f'levels/{i}.json'
        def e(m):
            global bad; bad+=1; print(i,m)
        if not os.path.exists(f): e('没有文件'); continue
        try: d=json.load(open(f))
        except Exception as x: e(f'JSON 坏了 {x}'); continue
        ls=[]
        for c in u['clips']:
            k=d.get('clips',{}).get(c['id'])
            if not k: e(f"缺 {c['id']}"); continue
            if k.get('lv') not in(1,2,3,4): e(f"{c['id']} lv")
            if k.get('pace') not in(-1,0,1): e(f"{c['id']} pace")
            if k.get('noise') not in(0,1): e(f"{c['id']} noise")
            p=k.get('point','')
            if not p or len(p)>14: e(f"{c['id']} point 长度 {len(p)}：{p}")
            if BAN.search(p): e(f"{c['id']} point 用词：{p}")
            C[k.get('lv')]+=1; P[(k.get('pace'),k.get('noise'))]+=1
            if c['use']!='exam': ls.append(k.get('lv'))
        if len(ls)>=5 and len(set(ls))<2: e('整节只有一档')
        for a in u['asks']:
            if a.get('shared') and i!='0.0': continue
            v=d.get('asks',{}).get(a['id'])
            if v is None or len(v)!=len(a['variants']): e(f"{a['id']} 问法数不对"); continue
            if any(x not in(1,2,3,4) for x in v): e(f"{a['id']} 问法档")
            V.update(v)
        for t in u['tests']:
            if d.get('tests',{}).get(t['id']) not in(1,2,3,4): e(f"{t['id']} 自测档")
        for g in {b['group'] for b in u['bank']}:
            if d.get('groups',{}).get(g) not in(1,2,3,4): e(f"题库组 {g}")
print('问题',bad,'｜对话',dict(sorted(C.items())),'｜问法',dict(sorted(V.items())),'｜快慢吵',dict(P))
