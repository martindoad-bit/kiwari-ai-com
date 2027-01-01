"""六本合成：发布/read.json、发布/阅读-五本.md。先跑过 check.py --json 和 voice.py"""
import json,re,os,shutil,sys
OUT='发布/kiku'; os.makedirs(OUT+'/audio',exist_ok=True); os.makedirs(OUT+'/data',exist_ok=True)
gap=lambda s:re.sub(r'([？！])[ 　]*(?=[^」』）？！\s\u200b])',r'\1　',re.sub(r'([？！])\u200b',r'\1',s))
ORDER=['R2','R5','R4','R3','R6']
# 第一本：跟 App 里的一模一样。改过的三集单独放，等 App 认得出录音换过了再换
app=json.load(open('app-read.json'))['books'][0]; mine=json.load(open('/home/claude/rin/read.json'))['books'][0]; fix=json.loads(json.dumps(app)); fixed=[]
FX='发布/第一本改五句'; os.makedirs(FX,exist_ok=True)
for e,m in zip(fix['eps'],mine['eps']):
    if any(x['ja']!=y['ja'] for x,y in zip(e['lines'],m['lines'])):
        e['chars'],e['sec']=m['chars'],m['sec']; fixed.append(e); shutil.copy(f"/home/claude/rin/site/audio/{e['id']}.mp3",f"{FX}/{e['id']}.mp3")
        for x,y in zip(e['lines'],m['lines']): x.update({k:y[k] for k in ('kana','ja','ruby','zh','a','b')})
json.dump({'id':app['id'],'eps':fixed},open(FX+'/eps.json','w'),ensure_ascii=False,indent=1)
books=[app]; print('第一本改了',[e['id'] for e in fixed])
casts={}
for r in ORDER:
    b=json.load(open(r+'.json')); eps=[]
    for e in b['eps']:
        L=[]
        for l in e['lines']:
            x=dict(**({'who':l['who']} if l.get('who') else {}),kana=l['kana'],ja=gap(l['ja']),ruby=gap(l['ruby']),zh=l['zh'])
            if 'a' in l: x.update(a=l['a'],b=l['b'])
            L.append(x)
        i=f"{r}-{e['ep']:02d}"; eps.append(dict(id=i,ep=e['ep'],name=e['name'],zh=e['zh'],art=e['art'],chars=e['chars'],sec=e.get('sec',0),words=e['words'],tip=e['tip'],lines=L))
        f=f'audio/{i}.mp3'; os.path.exists(f) and shutil.copy(f,OUT+'/'+f)
    books.append(dict(id=r,name=b['name'],zh=b['zh'],intro=b['intro'],cast={c['name']:c['face'] for c in b['cast']},eps=eps)); casts[r]=b['cast']
json.dump({'books':books},open(OUT+'/data/read.json','w'),ensure_ascii=False,indent=1)
bad=[]
for b in books:
    for e in b['eps']:
        for l in e['lines']:
            if re.sub(r'\{([^|]+)\|[^}]+\}',r'\1',l['ruby']).replace('\u200b','')!=l['ja']: bad.append((e['id'],l['ja'],l['ruby']))
            if re.search('[一-龯々]',re.sub(r'\{[^}]+\}','',l['ruby'])): bad.append((e['id'],'漏注音',l['ruby']))
            if 'a' not in l: bad.append((e['id'],'没录音',l['ja'])) if len([x for x in bad if x[1]=='没录音'])<3 else None
print('有问题',len(bad),bad[:8]); tot=sum(e['chars'] for b in books for e in b['eps'])
for b in books: print(b['id'],b['zh'],len(b['eps']),'集',sum(e['chars'] for e in b['eps']),'字',round(sum(e['sec'] for e in b['eps'])/60,1),'分')
print('一共',tot,'字')
H=open('md头.md',encoding='utf-8').read(); mb=round(sum(os.path.getsize(f'{OUT}/audio/{f}') for f in os.listdir(OUT+'/audio'))/1e6)
tb='\n'.join(f"| {i} | {b['id']} | {b['name']}（{b['zh']}） | {len(b['eps'])} | {sum(e['chars'] for e in b['eps'])} | {b.get('intro','App 里已经有')} |" for i,b in enumerate(books,1))
H=H.replace('@MB@',str(mb)).replace('@TABLE@',tb).replace('@BASE@','2c354aaf').replace('@TEST@',open('测试.txt').read().strip() if os.path.exists('测试.txt') else '@TEST@'); o=[H]
for b in books[1:]:
    o.append(f"\n# {b['name']}｜{b['zh']}\n\n编号：{b['id']}　{len(b['eps'])} 集，{sum(e['chars'] for e in b['eps'])} 字\n\n简介：{b['intro']}\n\n人物：\n"+'\n'.join(f"- {c['name']}｜{c['zh']}｜头像 {c['face']}" for c in casts[b['id']])+'\n')
    for e in b['eps']:
        o.append(f"\n## {e['ep']}　{e['name']}｜{e['zh']}\n\n编号 {e['id']}　{e['chars']} 字　图 {e['art']}\n\n新词："+'；'.join(f'{k} {z}' for k,z in e['words'])+f"\n\n语法：{e['tip']}\n")
        for l in e['lines']: o.append(f"\n{'【'+l['who']+'】' if l.get('who') else ''}{l['kana']}  \n{l['ruby'].replace(chr(0x200b),'')}  \n{l['zh']}")
    o.append('')
open('发布/阅读-五本.md','w',encoding='utf-8').write('\n'.join(o)+'\n'); print(os.path.getsize('发布/阅读-五本.md')//1024,'KB')
