"""【系统：内容】给汉字标假名、认生词。要装：pip install fugashi unidic-lite
标假名不靠词典猜：读音就是稿里假名那一行，词典只帮着决定从哪儿切开。两行对不上，返回 None。"""
import functools, os, re
import fugashi
import suji

T = fugashi.Tagger(); HAN = '一-龯々〆'
hira = lambda s: ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in s or '')
KNOWN = {hira(w) for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'known.txt'), encoding='utf-8') if not l.startswith('#') for w in l.split()}

def ruby(ja, kana):
    """汉字行＋假名行 → {漢字|かな}，词和词之间放看不见的换行点 U+200B。小票那种用全角空格隔开的，一样一样地标"""
    A, B = [re.split('　', re.sub('([？！])　', r'\1', x)) for x in (ja, kana)]
    if len(A) > 1 and len(A) == len(B): out = [one(a, b) for a, b in zip(A, B)]; return None if None in out else '　'.join(out)
    return one(ja, kana)

def one(ja, kana):
    src, say = re.sub(r'\s', '', ja), re.sub(r'\s', '', kana); n = 0; cuts = set()
    for w in kana.split(): n += len(w); cuts.add(n)
    same = re.findall(r'\d+', src) == re.findall(r'\d+', say); K = HAN if same else HAN + '0-9'  # 两行数字一样，数字就当路标；假名行把数字写成字的（いちにち），数字也要标
    cells, at, read = [], 0, {}  # 切成小块：汉字（照分词断开）、数字、别的字
    for t in T(src):
        at = src.index(t.surface, at) + len(t.surface); m = re.findall(f'[{HAN}]+', t.surface); k = hira(t.feature.kana or '')
        if len(m) == 1 and k and not re.search(r'\d', t.surface):
            a, b = t.surface.split(m[0], 1)
            if k.startswith(hira(a)) and k.endswith(hira(b)): read.setdefault(m[0], set()).add(k[len(a):len(k) - len(b)] if b else k[len(a):])
        cells += [x for x in re.split(f'([{HAN}]+|\\d+)' if same else f'([{K}]+)', t.surface) if x]
    if ''.join(cells) != src: return None
    isk = lambda c: bool(re.fullmatch(f'[{K}]+', c)) and not (same and c.isdigit())
    S, N = hira(say), len(say)
    @functools.cache
    def go(i, p):
        """从第 i 块、第 p 个假名往后，最好的切法：(分, ((块, 读音), …))"""
        if i == len(cells): return (0, ()) if p == N else None
        c = cells[i]
        if not isk(c):
            if not S.startswith(hira(c), p): return None
            r = go(i + 1, p + len(c)); return r and (r[0], ((c, None),) + r[1])
        best = None
        for q in range(p + 1, min(N, p + len(c) * 5 + 2) + 1):
            y = say[p:q]
            if not re.fullmatch('[ぁ-んァ-ヶー]+', y): break
            r = go(i + 1, q)
            if r is None: continue
            sc = r[0] + (6 if hira(y) in read.get(c, ()) else 0) + (2 if p in cuts or p == 0 else 0) + (1 if q in cuts else 0) - sum(3 for x in cuts if p < x < q) - abs(len(y) - len(c) * 2) * .1
            if best is None or sc > best[0]: best = (sc, ((c, y),) + r[1])
        return best
    r = go(0, 0)
    if r is None: return None
    out, p, ps, k = '', 0, list(r[1]), 0
    while k < len(ps):
        c, y = ps[k]
        if y is None and c.isdigit():  # 数字：3年 → さんねん，后面的单位一起标
            nx = ps[k + 1] if k + 1 < len(ps) else ('', None); rest = ''.join(y2 or c2 for c2, y2 in ps[k + 1:k + 4])
            v = suji.one(re.match(r'(\d+)', c + ('' if rest[:1].isdigit() else rest)))
            if nx[1] and p + len(c) not in cuts: out += f'{{{c}{nx[0]}|{v}{nx[1]}}}'; p += len(c) + len(nx[1]); k += 2
            else: out += f'{{{c}|{v}}}'; p += len(c); k += 1
        elif y is None:
            for ch in c: out += ch; p += 1; out += '\u200b' if p in cuts else ''
            k += 1; continue
        else: out += f'{{{c}|{y}}}'; p += len(y); k += 1
        out += '\u200b' if p in cuts else ''
    return out.rstrip('\u200b')

def words(ja):
    """一句里的实词：(原样, 词典形的读音, 另一种读法)"""
    for t in T(ja):
        f = t.feature
        if f.pos1 in ('助詞', '助動詞', '補助記号', '記号', '空白', '接尾辞', '接頭辞', '感動詞') or f.pos2 in ('数詞', '固有名詞'): continue
        yield t.surface, hira(f.kanaBase or t.surface), hira(f.lForm or '')
