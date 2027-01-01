"""md → json，没改过的集把录音的秒数接回来"""
import json,subprocess,sys,os
for f in sys.argv[1:]:
    old={e['ep']:e for e in json.load(open(f+'.json'))['eps']} if os.path.exists(f+'.json') else {}
    r=subprocess.run(['python3','check.py',f+'.md','--json'],capture_output=True,text=True); print([x for x in r.stdout.split('\n') if '✗' in x or '《' in x],r.stderr[-300:])
    b={'id':f,**json.load(open(f+'.json'))}; k=0
    for e in b['eps']:
        o=old.get(e['ep'])
        if not o or 'of' not in o: continue
        key=lambda x:[(l.get('who'),l['ja'],l.get('say') or l['kana']) for l in x['lines']]
        if key(e)==key(o):
            k+=1; e['sec'],e['of']=o['sec'],o['of']
            for l,m in zip(e['lines'],o['lines']): l['a'],l['b']=m['a'],m['b']
        elif os.path.exists(f"audio/{f}-{e['ep']:02d}.mp3"): os.remove(f"audio/{f}-{e['ep']:02d}.mp3"); print('要重录',f,e['ep'])
    json.dump(b,open(f+'.json','w'),ensure_ascii=False,indent=1); print(f,'接回',k,'集')
