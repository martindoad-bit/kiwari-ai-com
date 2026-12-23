import json,re
J=json.load(open('/mnt/user-data/outputs/生活日语全部内容.json'))
size={}
def mora(l):
    return 0
for s in J['scenes']:
    for u in s['units']:
        o=[f"# {u['id']} {u['name']}｜{u['type']}｜学完能做到：{u['canDo']}",'','## 对话（标 lv pace noise point）']
        for c in u['clips']:
            m=re.search(r'L(\d)',str(c.get('old') or ''))
            o.append(f"\n[{c['id']}] {c['title']}｜旧{m.group(1) if m else '-'}｜{c['use']}\n  场合：{c['scene']}")
            for l in c['lines']: o.append(f"  {'★王' if l['isMe'] else l['speaker']}：{l['ja']}")
        A=[a for a in u['asks']]
        if A:
            o.append('\n## 问法（按顺序给每一句标 lv）')
            for a in A:
                if a.get('shared') and u['id']!='0.0':
                    o.append(f"[{a['id']}] {a['intent']}：用公共问法，不用标"); continue
                o.append(f"[{a['id']}] {a['intent']}（{len(a['variants'])} 句）")
                for i,v in enumerate(a['variants']): o.append(f"  {i+1}. {v['ja']}　{v['zh']}")
        if u['tests']:
            o.append('\n## 自测（标 lv）')
            for t in u['tests']: o.append(f"[{t['id']}] 听：{t['listen']['ja']}　对：{t['correct']['ja']}"+(f"　场合：{t['context']}" if t.get('context') else ''))
        if u['bank']:
            g={}
            for b in u['bank']: g.setdefault(b['group'],[]).append(b)
            o.append('\n## 题库分组（给每组标 lv）')
            for k,v in g.items(): o.append(f"[{k}] {len(v)} 题，例：{v[0].get('audio')} → {v[0]['ok']}；{v[-1].get('audio')} → {v[-1]['ok']}")
        t='\n'.join(o); open(f"dump/{u['id']}.md",'w').write(t); size[u['id']]=len(t)
tot=sum(size.values()); print(tot)
sc={}
for k,v in size.items(): sc[k.split('.')[0]]=sc.get(k.split('.')[0],0)+v
print(sc)
