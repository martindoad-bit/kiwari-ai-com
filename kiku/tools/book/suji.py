"""【系统：内容】假名行里的数字 → 念法。3じ→さんじ、8つ→やっつ、10ぷん→じゅっぷん。念错了（4にち）就在这里加，或者稿里直接写成假名"""
import re
D=['','いち','に','さん','よん','ご','ろく','なな','はち','きゅう']
def num(n):
    if n==0: return 'ゼロ'
    o='';m,n=divmod(n,10000)
    if m: o+=('いっせん' if m==1000 else num(m))+'まん'
    s,n=divmod(n,1000)
    if s: o+={1:'せん',3:'さんぜん',8:'はっせん'}.get(s,D[s]+'せん')
    h,n=divmod(n,100)
    if h: o+={1:'ひゃく',3:'さんびゃく',6:'ろっぴゃく',8:'はっぴゃく'}.get(h,D[h]+'ひゃく')
    t,n=divmod(n,10)
    if t: o+=('' if t==1 else D[t])+'じゅう'
    return o+D[n]
TU=['','ひと','ふた','みっ','よっ','いつ','むっ','なな','やっ','ここの']
def one(m):
    n=int(m[1]); rest=m.string[m.end():]; r=num(n); nx=lambda *a: any(rest.startswith(x) for x in a)
    if nx('まん') and n==1000: return 'いっせん'
    if nx('つ') and 0<n<10: return TU[n]
    if nx('じ') and not nx('じゅう','じかん') or nx('じかん'): return {'よん':r[:-2]+'よ','なな':r[:-2]+'しち','ゅう':r}.get(r[-2:],r) if n%10!=9 else r[:-3]+'く'
    if nx('にん') and n%10==4: return r[:-2]+'よ'
    if nx('ねん') and n%10==4: return r[:-2]+'よ'
    if nx('か','こ','さい','しゅう','てん','と','ぷん','ぽん','ぱい','ぴき','さつ','そく','ちょう','けん') and not nx('から','が','こえ','ことし','この','こと'):
        for a,b in (('いち','いっ'),('はち','はっ'),('じゅう','じゅっ')): 
            if r.endswith(a): return r[:-len(a)]+b
        if nx('か','こ','ぷん','ぽん','ぱい','ぴき','けん'):
            for a,b in (('ろく','ろっ'),('ひゃく','ひゃっ')):
                if r.endswith(a): return r[:-len(a)]+b
    return r
def say(kana): return re.sub(r'(\d+)',one,kana)
if __name__ == '__main__':
    import sys
    for x in sys.argv[1:]: print(x, say(x))
