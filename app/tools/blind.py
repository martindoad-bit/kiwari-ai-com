# 抽样盲标：python3 tools/blind.py make  → blind/样本.md ；python3 tools/blind.py score blind/*.json
import json,random,sys,glob,collections,re
J=json.load(open('/mnt/user-data/outputs/生活日语全部内容.json')); random.seed(14)
C={c['id']:(u,c) for s in J['scenes'] for u in s['units'] for c in u['clips']}
A={(a['id'],i):(u,a,v) for s in J['scenes'] for u in s['units'] for a in u['asks'] if not(a.get('shared') and u['id']!='0.0') for i,v in enumerate(a['variants'])}
LV={}
for f in glob.glob('levels/*.json'):
    d=json.load(open(f)); LV.update({k:v['lv'] for k,v in d['clips'].items()}); LV.update({f'{k}/{i}':x for k,a in d['asks'].items() for i,x in enumerate(a)})
if sys.argv[1]=='make':
    import os; os.makedirs('blind',exist_ok=True)
    by=collections.defaultdict(list)
    for k in C: by[k.split('.')[0]].append(k)
    ks=[k for s in by.values() for k in random.sample(sorted(s),max(8,len(s)//9))]; random.shuffle(ks)
    va=random.sample(sorted(A),220)
    n=len(ks)//2
    for part,(kk,vv) in enumerate([(ks[:n],va[:110]),(ks[n:],va[110:])],1):
        o=['# 对话（只标 lv）']
        for k in kk:
            u,c=C[k]; o.append(f"\n[{k}] 小节：{u['name']}｜{c['title']}\n  场合：{c['scene']}"); o+= [f"  {'★王' if l['isMe'] else l['speaker']}：{l['ja']}" for l in c['lines']]
        o.append('\n# 问法（只标 lv）')
        for k in vv:
            u,a,v=A[k]; o.append(f"[{k[0]}/{k[1]}] 小节：{u['name']}｜问题：{a['intent']}｜{v['ja']}　{v['zh']}")
        open(f'blind/样本{part}.md','w').write('\n'.join(o)); print(part,len(kk),len(vv))
else:
    for f in sys.argv[2:]:
        d=json.load(open(f)); 
        for name,sel in (('对话',lambda k:'/' not in k),('问法',lambda k:'/' in k)):
            p=[(LV[k],v,k) for k,v in d.items() if sel(k) and k in LV]
            print(f,name,len(p),'一致 %.0f%%'%(100*sum(a==b for a,b,_ in p)/len(p)),'差一档内 %.0f%%'%(100*sum(abs(a-b)<2 for a,b,_ in p)/len(p)),'平均偏差 %.2f'%(sum(b-a for a,b,_ in p)/len(p)), '差两档',[k for a,b,k in p if abs(a-b)>1][:12])
            m=collections.defaultdict(list)
            for a,b,k in p: m[k.split('.')[0]].append(b-a)
            print('   分场景偏差',{k:round(sum(v)/len(v),2) for k,v in sorted(m.items(),key=lambda x:int(x[0]))})
