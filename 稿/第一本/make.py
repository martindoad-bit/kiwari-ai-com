import sys,re,json,os
sys.path[:0]=['/home/claude/rin','/home/claude/martindoad-bit/kiwari-ai-com/app/tools']
os.environ.setdefault('SPEAK_WORK','/tmp/rin')
import numpy as np, speak as S
from story import EP
VO={'n':('玄野',5.5),'w':('玄野',5.9),'t':('WhiteCUL',5.8),'m':('No7',5.6),'d':('リツ',5.9)}
out=[];warn=0
for i,e in enumerate(EP,1):
    track=[np.zeros(int(.3*S.SR),np.float32)];t=.3;L=[];prev=None;n=0
    for who,sp,ja,rd,zh in e['L']:
        kana=rd or sp; kana=re.sub(r'[ 「」]','',kana); txt=re.sub(r'[「」]','',ja)
        parts,fixed,bad=S.plan(txt,kana)
        if bad: warn+=1
        for x in fixed: print(i,'改',txt,x)
        for x in bad: print(i,'对不上',txt,x)
        v,p=VO[who]; y=S.line(parts,v,pace=p,tempo=.8)
        if prev is not None:
            g=.75 if (prev in 'n')==(who in 'n') else .9
            track.append(np.zeros(int(g*S.SR),np.float32)); t+=g
        a=t; track.append(y); t+=len(y)/S.SR; n+=S.beats(parts); prev=who
        L.append(dict(k=sp,j=ja,z=zh,a=round(a,2),b=round(t,2),**({'who':who} if who!='n' else {})))
    track.append(np.zeros(int(.4*S.SR),np.float32)); t+=.4
    S.save(np.concatenate(track),f'/home/claude/rin/site/audio/R{i:02d}.mp3','64k')
    print(f'第{i}集 {t:.1f} 秒 {n} 拍',flush=True)
    out.append(dict(t=e['t'],z=e['z'],tip=e['tip'],new=e['new'],sec=round(t),L=L))
json.dump(out,open('/home/claude/rin/data.json','w'),ensure_ascii=False)
print('对不上',warn)
