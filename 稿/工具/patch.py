"""patch(书, 集, 第几句, 假名, 汉字, 中文=None)：换一句，保留【谁】"""
import re
def patch(f,ep,n,kana,ja,zh=None,was=None):
    L=open(f,encoding='utf-8').read().split('\n'); i=next(k for k,l in enumerate(L) if l.startswith(f'## {ep} ')); c=0
    for k in range(i+1,len(L)):
        l=L[k].strip()
        if l.startswith('## '): break
        if not l or re.match('(新词|语法|图)：',l): continue
        if L[k-1].strip() and not re.match('(## |新词|语法|图：)',L[k-1].strip()): continue
        c+=1
        if c==n:
            m=re.match(r'【.+?】',l); assert was is None or was in L[k+1],(f,ep,n,L[k+1])
            print(f,ep,n,L[k+1],'→',ja); L[k]=(m[0] if m else '')+kana; L[k+1]=ja
            if zh: L[k+2]=zh
            open(f,'w',encoding='utf-8').write('\n'.join(L)); return
    raise SystemExit(('没找到',f,ep,n))
