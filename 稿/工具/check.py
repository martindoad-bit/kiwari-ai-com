"""用法：python3 check.py R2.md        查一本：假名和汉字对不对得上、每集多少字、哪些词他没学过、新词出现几次
      python3 check.py R2.md --json   同时写出 R2.json"""
import sys,re,json,os,fugashi
T=fugashi.Tagger(); HERE=os.path.dirname(os.path.abspath(__file__))
H=lambda s:''.join(chr(ord(c)-96) if 'ァ'<=c<='ヶ' else c for c in s or '')
KNOWN={'わたくし','はやし','はん','ぶん','できる','なる','はなし','こっち','そっち','あっち','どっち','あちら','こちら','そちら','ちゃ','かね','しまう','じい','ばあ','あす','らいねん','だす','みえる','きこえる','つける','はじめて','はじめる','くん','さま','よろしい','ござる'}|{H(w) for l in open(HERE+'/会的词.txt',encoding='utf-8') if not l.startswith('#') for w in l.split()}
NUM={'0':'','1':'いち','2':'に','3':'さん','4':'よん','5':'ご','6':'ろく','7':'なな','8':'はち','9':'きゅう'}
KJ='一-龯々〆'
def parse(path):
    b=dict(eps=[]); e=None; buf=[]
    def flush():
        nonlocal buf
        if not buf: return
        if len(buf)!=3: raise SystemExit(f'第 {e["ep"]} 集，这一句不是三行（假名、汉字、中文）：{buf}')
        m=re.match(r'【(.+?)】',buf[0]); e['lines'].append(dict(**({'who':m[1]} if m else {}),kana=buf[0][m.end():] if m else buf[0],ja=buf[1],zh=buf[2])); buf=[]
    for raw in open(path,encoding='utf-8'):
        l=raw.strip()
        if l.startswith('# '): b['name'],b['zh']=[x.strip() for x in l[2:].split('｜')]
        elif l.startswith('## '): flush(); n,r=l[3:].split(' ',1); a,z=[x.strip() for x in r.split('｜')]; e=dict(ep=int(n),name=a,zh=z,words=[],tip='',art='',lines=[]); b['eps'].append(e)
        elif not l: flush() if e else None
        elif e is None:
            if l.startswith('简介：'): b['intro']=l[3:]
            elif l.startswith('人物：'): b.setdefault('cast',[]).append(dict(zip(['name','zh','voice','face'],[x.strip() for x in l[3:].split('｜')])))
        elif l.startswith('新词：'): e['words']=[x.strip().split(' ',1) if not re.search('[一-龯（(]',x.split(' ',1)[0]) else x for x in l[3:].split('；') if x.strip()]; e['words']=[[w[0],w[1]] if len(w)==2 else w for w in ([*re.match(r'(.+) (\S+)$',x.strip()).groups()] for x in l[3:].split('；') if x.strip())]
        elif l.startswith('语法：'): e['tip']=l[3:]
        elif l.startswith('图：'): e['art']=l[2:]
        else: buf.append(l)
    flush(); return b
bare=lambda s:re.sub(r'[\s\u200b「」『』（）()。、！？!?…・〜～—―]','',s)
def ruby(ja,kana):
    """汉字版＋假名版 → {漢字|かな}，词和词之间放 U+200B。小票那种用全角空格隔开的，一样一样地标"""
    A,B=[re.split('　',re.sub('([？！])　',r'\1',x)) for x in (ja,kana)]
    if len(A)>1 and len(A)==len(B): out=[ruby1(a,b) for a,b in zip(A,B)]; return None if None in out else '　'.join(out)
    return ruby1(ja,kana)
def ruby1(ja,kana):
    import suji, functools
    src=re.sub(r'\s','',ja); say=re.sub(r'\s','',kana); n=0; cuts=set()
    for w in kana.split(): n+=len(w); cuts.add(n)
    same=re.findall(r'\d+',src)==re.findall(r'\d+',say); K=KJ if same else KJ+'0-9'  # 两行数字一样，数字就当路标；假名版把数字写成字的（いちにち），数字也要标
    # 切成小块：汉字（照分词断开）、数字、别的字
    cells=[];at=0;read={}
    for t in T(src):
        at=src.index(t.surface,at)+len(t.surface); m=re.findall(f'[{KJ}]+',t.surface); k=H(t.feature.kana or '')
        if len(m)==1 and k and not re.search(r'\d',t.surface):
            a,b=t.surface.split(m[0],1)
            if k.startswith(H(a)) and k.endswith(H(b)): read.setdefault(m[0],set()).add(k[len(a):len(k)-len(b)] if b else k[len(a):])
        cells+=[x for x in re.split(f'([{K}]+)' if not same else f'([{KJ}]+|\\d+)',t.surface) if x]
    if ''.join(cells)!=src: return None
    isk=lambda c:bool(re.fullmatch(f'[{K}]+',c)) and not(same and c.isdigit())
    S,N=H(say),len(say)
    @functools.cache
    def go(i,p):
        """从第 i 块、第 p 个假名往后，最好的切法：(分, [(块, 读音)])"""
        if i==len(cells): return (0,()) if p==N else None
        c=cells[i]
        if not isk(c):
            if not S.startswith(H(c),p): return None
            r=go(i+1,p+len(c)); return r and (r[0],((c,None),)+r[1])
        best=None
        for q in range(p+1,min(N,p+len(c)*5+2)+1):
            y=say[p:q]
            if not re.fullmatch('[ぁ-んァ-ヶー]+',y): break
            r=go(i+1,q)
            if r is None: continue
            sc=r[0]+(6 if H(y) in read.get(c,()) else 0)+(2 if p in cuts or p==0 else 0)+(1 if q in cuts else 0)-sum(1 for x in cuts if p<x<q)*3-abs(len(y)-len(c)*2)*.1
            if best is None or sc>best[0]: best=(sc,((c,y),)+r[1])
        return best
    r=go(0,0)
    if r is None: return None
    out='';p=0;ps=list(r[1]);k=0
    while k<len(ps):
        c,y=ps[k]
        if y is None and c.isdigit():
            nx=ps[k+1] if k+1<len(ps) else ('',None); rest=''.join(y2 or c2 for c2,y2 in ps[k+1:k+4])
            v=suji.one(re.match(r'(\d+)',c+('' if rest[:1].isdigit() else rest)))
            if nx[1] and p+len(c) not in cuts: out+=f'{{{c}{nx[0]}|{v}{nx[1]}}}'; p+=len(c)+len(nx[1]); k+=2
            else: out+=f'{{{c}|{v}}}'; p+=len(c); k+=1
        elif y is None: 
            for ch in c: out+=ch; p+=1; out+='\u200b' if p in cuts else ''
            k+=1; continue
        else: out+=f'{{{c}|{y}}}'; p+=len(y); k+=1
        out+='\u200b' if p in cuts else ''
    return out.rstrip('\u200b')
def words(ja):
    for t in T(ja):
        f=t.feature
        if f.pos1 in('助詞','助動詞','補助記号','記号','空白','接尾辞','接頭辞') or f.pos2 in('数詞','固有名詞') or f.pos1=='感動詞': continue
        yield t.surface,H(f.kanaBase or t.surface),H(f.lForm or '')
def main(path,tojson=False):
    b=parse(path); bad=0; names={c['name'] for c in b.get('cast',[])}; learnt={}; tot=0; alltext=[]
    for e in b['eps']: alltext.append(''.join(re.sub(r'\s','',H(l['kana'])) for l in e['lines']))
    for i,e in enumerate(b['eps']):
        e['chars']=sum(len(bare(l['ja'])) for l in e['lines']); tot+=e['chars']; un={}
        for l in e['lines']:
            r=ruby(l['ja'],l['kana'])
            if r is None: print(f"  ✗ 第{e['ep']}集 假名和汉字对不上：{l['kana']}  ／  {l['ja']}"); bad+=1; l['ruby']=l['ja']
            else: l['ruby']=r
            if re.search('[一-龯]',l['kana']): print(f"  ✗ 第{e['ep']}集 假名行里有汉字：{l['kana']}"); bad+=1
            if len(re.sub(r'\s','',l['kana']))>34: print(f"  △ 第{e['ep']}集 太长（{len(re.sub(chr(92)+'s','',l['kana']))} 个假名）：{l['kana']}")
            if l.get('who') and l['who'] not in names: print(f"  ✗ 第{e['ep']}集 人物没登记：{l['who']}"); bad+=1
        nw=[H(re.sub(r'\s','',w)) for w,_ in e['words']]; stem=lambda w:w[:-1] if len(w)>2 else w
        for l in e['lines']:
            for s,a,c in words(l['ja']):
                if {a,c}&KNOWN or any(stem(x) in a or a in x for x in [*learnt,*nw]) : continue
                un.setdefault(a,s)
        seen=[(w,alltext[i].count(stem(x)),sum(t.count(stem(x)) for t in alltext[i+1:])) for (w,_),x in zip(e['words'],nw)]
        print(f"第{e['ep']:>2}集 {e['name']}｜{e['zh']}　{e['chars']} 字　{len(e['lines'])} 句　新词 "+'、'.join(f'{w}({a}次,后面{c}次)' for w,a,c in seen)+(f"\n  △ 没教过的词：{'、'.join(f'{k}[{v}]' if k!=v else k for k,v in un.items())}" if un else ''))
        for x in nw: learnt[x]=1
    print(f"《{b.get('name')}》{len(b['eps'])} 集 {tot} 字，新词 {len(learnt)} 个，错 {bad}")
    if tojson: json.dump(b,open(path.rsplit('.',1)[0]+'.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
    return bad
if __name__=='__main__': sys.exit(1 if main(sys.argv[1],'--json' in sys.argv) else 0)
