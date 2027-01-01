"""配音：/home/claude/vv/py/bin/python voice.py R2.json [第几集…]  → audio/R2-01.mp3，每句起止秒写回 json。配过又没改的跳过"""
import sys,re,json,os,hashlib
sys.path[:0]=['/home/claude/martindoad-bit/kiwari-ai-com/app/tools']; os.environ.setdefault('SPEAK_WORK','/tmp/rin'); sys.dont_write_bytecode=True
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np, speak as S, suji
PACE={'玄野':5.8,'剣崎':5.8,'青山':5.7,'リツ':6.0,'WhiteCUL':6.0,'No7':5.8}
f=sys.argv[1]; look='--look' in sys.argv; only={int(x) for x in sys.argv[2:] if x.isdigit()}
b=json.load(open(f)); book=b['id']; V={c['name']:c['voice'] for c in b['cast']}; me=b['cast'][0]['voice']; os.makedirs('audio',exist_ok=True); n=0
DIG=lambda s:s
for e in b['eps']:
    if only and e['ep'] not in only: continue
    out=f"audio/{book}-{e['ep']:02d}.mp3"; sign=hashlib.sha256(json.dumps([[l.get('who'),l['ja'],l.get('say') or l['kana']] for l in e['lines']],ensure_ascii=False).encode()).hexdigest()[:12]
    if not look and e.get('of')==sign and os.path.exists(out): continue
    track=[np.zeros(int(.3*S.SR),np.float32)];t=.3;prev=None
    for i,l in enumerate(e['lines'],1):
        pause=lambda s:re.sub(r'(?<![？！])　','、',s); say=suji.say(re.sub(r'[\s「」『』（）]','',pause(l.get('say') or l['kana']))); txt=re.sub(r'[「」『』（）\s\u200b]','',pause(l['ja']))
        try: parts,fixed,bad=S.plan(txt,say)
        except Exception as x: print(book,e['ep'],i,'念不了',txt,say,repr(x)[:80]); n+=1; continue
        if look and fixed: print(book,e['ep'],i,'改',txt,'|',say,'|',*fixed)
        for x in bad: print(book,e['ep'],i,'对不上',txt,'|',say,'|',x); n+=1
        if look: continue
        v=V[l['who']] if l.get('who') else me; y=S.line(parts,v,pace=PACE[v]-(0 if l.get('who') else .2),tempo=.9)
        if prev is not None: g=.65 if prev==(l.get('who') or '') else .8; track.append(np.zeros(int(g*S.SR),np.float32)); t+=g
        l['a']=round(t,2); track.append(y); t+=len(y)/S.SR; l['b']=round(t,2); prev=l.get('who') or ''
    if look: continue
    track.append(np.zeros(int(.4*S.SR),np.float32)); t+=.4; S.save(np.concatenate(track),out,'48k'); e['sec']=round(t); e['of']=sign
    json.dump(b,open(f,'w'),ensure_ascii=False,indent=1); print(book,e['ep'],round(t),'秒',flush=True)
print('有问题',n)
