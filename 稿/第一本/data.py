# 七集 → read.json（接每日日语用的格式）和样板页用的 story.js
import sys,json,re
sys.path.insert(0,'/home/claude/rin')
from story import EP
SPLIT={'3年話':[('3年','さんねん'),('話','はな')],'朝9時':[('朝','あさ'),('9時','くじ')],'3年前':[('3年前','さんねんまえ')]}
K=r'[一-龯々0-9]+'
def ruby(ja,kana):
    """汉字版 + 整句读音 → {漢字|かな}"""
    ps=re.split(f'({K})',ja); pat=''.join('(.+?)' if re.fullmatch(K,p) else re.escape(p) for p in ps if p)
    m=re.fullmatch(pat,kana); assert m,(ja,kana)
    out='';i=1
    for p in ps:
        if not p: continue
        if re.fullmatch(K,p):
            r=m[i];i+=1
            if p in SPLIT:
                assert ''.join(b for _,b in SPLIT[p])==r,(p,r); out+=''.join(f'{{{a}|{b}}}' for a,b in SPLIT[p])
            else: out+=f'{{{p}|{r}}}'
        else: out+=p
    return out
def breaks(r,sp):
    """在词和词之间放一个看不见的换行点（U+200B），汉字版换行不会把词切断"""
    say=sp.replace('10じ','じゅうじ').replace('9じ','くじ').replace('3ねん','さんねん'); cut=set(); n=0
    for w in say.split(' '): n+=len(w); cut.add(n)
    out='';n=0
    for m in re.finditer(r'\{([^|]+)\|([^}]+)\}|(.)',r):
        out+=m[0]; n+=len(m[2] or m[3])
        if n in cut: out+='\u200b'
    assert n==len(say.replace(' ','')),(r,sp,n); return out.rstrip('\u200b')
bare=lambda s:re.sub(r'[\s「」『』（）。、！？…・〜ー]' .replace('ー',''),'',s)
D=json.load(open('/home/claude/rin/data.json')); pic=['p-cafe','p-call','p-cafe','p-cafe','p-cafe','p-cafe','p-home']
NAME={'w':'林','t':'店员','m':'妈妈','d':'女儿'}
eps=[];total=0
for i,(e,d) in enumerate(zip(EP,D),1):
    L=[]
    for (who,sp,ja,rd,zh),t in zip(e['L'],d['L']):
        kana=re.sub(' ','',rd or sp); q=re.sub('[「」]','',ja); r=ruby(q,re.sub('[「」]','',kana))
        if ja.startswith('「') and ja.endswith('」'): r='「'+r+'」'
        r=breaks(r,sp)
        L.append(dict(**({'who':NAME[who]} if who!='n' else {}),kana=sp,ja=ja,ruby=r,zh=zh,a=t['a'],b=t['b']))
    n=sum(len(bare(l['ja'])) for l in L); total+=n
    eps.append(dict(id=f'R{i:02d}',ep=i,name=e['t'],zh=e['z'],art=pic[i-1],chars=n,sec=d['sec'],words=[list(w) for w in e['new']],tip=e['tip'],lines=L))
    print(f'R{i:02d}',n,'字')
print('一共',total,'字')
for e in eps:
    for l in e['lines']:
        if re.search('[一-龯々]',re.sub(r'\{[^}]*\}','',l['ruby'])): print('漏注音',l['ruby'])
json.dump({'books':[{'id':'rin1','name':'だれの てがみ','zh':'谁的信','eps':eps}]},open('read.json','w'),ensure_ascii=False,indent=1)
