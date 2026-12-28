"""把整句假名对齐到汉字上，做振り仮名。还没有接进构建，单独跑。

    from ruby import ruby
    ruby('袋ご利用ですかー？', 'ふくろごりようですかー？')  →  '{袋|ふくろ}ご{利用|りよう}ですかー？'
    对不上时返回 None，界面退回「整句假名一行」。

读音只来自数据里的 kana（已经核对过的），这里只决定「哪几个假名属于哪几个汉字」，不会改读音：
把结果里的读音连起来，一定等于原来的 kana（verify 每句都查）。

做法：
  1. 原文切成「照抄的」（假名、标点）和「要读的」（汉字、数字、英文）。照抄的必须和 kana 一字不差
     （kana 是片假名转平假名、其余照抄出来的），中间剩下的就是要读的那一段的读音。
  2. 有几种切法都说得通时（土日は入れる → どにち・はい / どにちは・い），用 SudachiPy 的词典读音挑最像的；分不出高下就算失败。
  3. 「時間帯指定」这种连着的汉字再按词切开（じかんたい・してい），「1386円、別」分得清数和后面的词。
     切不准就不切，整块标，读音仍然是对的。数和量词最后并成一块（1386円），拆开反而认不出是多少。

需要：pip install sudachipy sudachidict_core。只在做数据时用，不进 App。
用法：
  python3 tools/ruby.py                  在全部内容上试，报告成功率
  python3 tools/ruby.py --write 文件     把 tools/kana.json 里的每一句标好，写成 {日文: 标好的} 的 json（之后接构建用）
  python3 tools/ruby.py --add 文件       同上，只加文件里还没有的句子，老的一句不动（有几句是手改过的）
  python3 tools/ruby.py --odd            列出拿不准的，给人看
  python3 tools/ruby.py 日文 假名        看一句
"""
import glob, json, os, re, sys
from functools import lru_cache

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
hira = lambda s: ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)
READ = re.compile(r'[一-鿿々〆〇A-Za-z0-9％%#＃℃]')
JOINT = re.compile(r'(?<=[0-9])[,，](?=[0-9]{3})|(?<=[A-Za-z])-(?=[A-Za-z])')      # 1,080、Wi-Fi：算在同一段里
is_kana = lambda c: 'ぁ' <= c <= 'ゖ' or c == 'ー'
KANJI = re.compile(r'[一-鿿々〆〇]')

# ───────────────────────── 1. 切成照抄的和要读的
def atoms(ja):
    """[(原文, 起点, 可以照抄成什么)]。最后一项是 None 就是要读的"""
    out, i = [], 0
    while i < len(ja):
        c = ja[i]
        prev, nxt = ja[i - 1] if i else '', ja[i + 1] if i + 1 < len(ja) else ''
        if c in 'ヶヵケ' and KANJI.match(prev or ' ') and KANJI.match(nxt or ' ') or c in 'ヶヵ': lit = ('か', 'が', 'け')      # 阿佐ヶ谷、2ヶ月
        elif c == 'ノ' and KANJI.match(prev or ' '): lit = ('の',)
        elif c in '-－' and prev.isdigit() and nxt.isdigit(): lit = ('の', '、', '')                                            # 3-5-8、090-0482
        elif c in '.．' and prev.isdigit() and nxt.isdigit(): lit = ('てん',)
        elif c in ':：' and prev.isdigit() and nxt.isdigit(): lit = ('じ',)
        elif READ.match(c):
            j = i + 1
            while j < len(ja) and (READ.match(ja[j]) or JOINT.match(ja, j)): j += 1
            out.append((ja[i:j], i, None)); i = j; continue
        elif c in '、。？！?! 　': lit = (c, '')                                                                                # 题库的 read 没有标点
        else: lit = (hira(c),)
        out.append((c, i, lit)); i += 1
    return out

LIMIT = 400
def solve(ja, kana):
    """所有说得通的切法：[[每个要读的段的读音]]"""
    at = atoms(ja); sols = []; dead = set()
    def go(i, p, got):
        """走得通返回 True；走不通的位置记下来，不再试"""
        if len(sols) >= LIMIT: return True
        if (i, p) in dead: return False
        if i == len(at):
            if p == len(kana): sols.append(got); return True
            return False
        s, _, lit = at[i]; ok = False
        if lit is not None:
            for x in lit:
                if kana.startswith(x, p) and go(i + 1, p + len(x), got): ok = True
        else:
            q = p
            while q < len(kana) and is_kana(kana[q]) and q - p < len(s) * 9:
                q += 1
                if go(i + 1, q, got + [kana[p:q]]): ok = True
        if not ok: dead.add((i, p))
        return ok
    go(0, 0, [])
    return at, sols

# ───────────────────────── 2. 像不像
DAKU = str.maketrans('がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ', 'かきくけこさしすせそたちつてとはひふへほはひふへほ')
def near(a, b):
    """换一个假名的代价：清浊、促音便算很小"""
    if a == b: return 0
    if a.translate(DAKU) == b.translate(DAKU): return .25
    if 'っ' in (a, b) and (a + b).strip('っ') in 'つちくきう': return .25
    if {a, b} in ({'ー', 'う'}, {'ー', 'お'}, {'ー', 'い'}, {'お', 'う'}): return .25
    return 1
@lru_cache(None)
def far(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        e = [i]
        for j, y in enumerate(b, 1): e.append(min(d[j] + 1, e[-1] + 1, d[j - 1] + near(x, y)))
        d = e
    return d[-1]

ONE = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう']
SPELL = [('ぜろ', 'まる', 'れい'), ('いち', 'いっ'), ('に', 'にー'), ('さん',), ('よん', 'し', 'よ'), ('ごー', 'ご'), ('ろく', 'ろっ'), ('なな', 'しち'), ('はち', 'はっ'), ('きゅう', 'く')]
PLACE = {1: 'じゅう', 2: 'ひゃく', 3: 'せん'}
SPECIAL = {(3, 2): 'さんびゃく', (6, 2): 'ろっぴゃく', (8, 2): 'はっぴゃく', (3, 3): 'さんぜん', (8, 3): 'はっせん'}
def digits(s):
    """'1386' → [('1',('せん',)),('3',('さんびゃく',)),…]；后面的 0 跟着前一位：'1000' → [('1000',('せん',))]。最后一位多给几种念法（4時 よ、7時 しち、1回 いっ）"""
    n = len(re.sub('[,，]', '', s)); out = []; k = n
    if s.startswith('0') or n > 8: return [(c, SPELL[int(c)]) for c in s if c.isdigit()]
    for c in s:
        if not c.isdigit(): out[-1][0] += c; continue
        k -= 1; d = int(c)
        if d: out.append([c, SPECIAL.get((d, k % 4)) or ('' if d == 1 and k % 4 else ONE[d]) + PLACE.get(k % 4, '')])
        else: out[-1][0] += c
        if k == 4: out[-1][1] += 'まん'
    out = [(x, (r,)) for x, r in out]
    x, (r,) = out[-1]
    if x in '123456789': out[-1] = (x, (r, *SPELL[int(x)]))
    elif x == '10': out[-1] = (x, (r, r[:-1] + 'っ'))
    return out

def share(parts, read):
    """parts: [(原文, 几种可能的读音)]。把 read 分给它们，返回 (代价, [(原文, 读音)])；分不出返回 None。
    每一块要像它自己的读音；不像的（20歳 はたち、行き ゆき）自己一块或跟邻居并成一块，读音靠两边排除出来，所以两块不像的不能挨着。"""
    n, m, INF = len(parts), len(read), 1e9
    best = {(0, 0, False): (0, None)}
    for i in range(n):
        for p in range(m + 1):
            for loose in (False, True):
                got = best.get((i, p, loose))
                if not got: continue
                def put(j, q, l, c):
                    if c < best.get((j, q, l), (INF,))[0]: best[j, q, l] = (c, (i, p, loose))
                for q in range(p + 1, m + 1):
                    es = parts[i][1]; r = read[p:q]
                    if es:
                        c, e = min((far(r, e), e) for e in es)
                        if c <= max(.5, len(e) * .4): put(i + 1, q, False, got[0] + c)
                    if loose: continue
                    for j in range(i + 1, min(n, i + 3) + 1):
                        num = [x[0].isdigit() for x, _ in parts[max(0, i - 1):j]]                    # 数字只和后面的量词并：来月 8日，不是 来月8 日
                        if i == 0: num.insert(0, False)
                        if num[0] and (not num[1] or num[1:] == [True]) or any(num[2:]) and not num[1] or num[1:] == [True] and n > 1: continue
                        size = sum(len(x) for x, _ in parts[i:j])
                        put(j, q, True, got[0] + .7 + .3 * (j - i - 1) + max(0, len(r) - size * 3) * .2)
    end = min(((n, m, l) for l in (False, True) if (n, m, l) in best), key=lambda k: best[k][0], default=None)
    if not end: return None
    cost, out, k = best[end][0], [], end
    while best[k][1]:
        b = best[k][1]; out.append((''.join(x for x, _ in parts[b[0]:k[0]]), read[b[1]:k[1]])); k = b
    return cost, out[::-1]

# ───────────────────────── 3. 按词切开
_tok = None
def tokens(ja):
    """[(原文, 起点, 读音)]。没装 SudachiPy 就返回空，只标说得准的"""
    global _tok
    if _tok is None:
        try:
            from sudachipy import Dictionary, SplitMode
            t = Dictionary(dict='core').tokenizer(mode=SplitMode.A); _tok = lambda s: [(m.surface(), m.begin(), hira(m.reading_form())) for m in t.tokenize(s)]
        except ImportError: _tok = lambda s: []
    return _tok(ja)

LETTER = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'えー びー しー でぃー いー えふ じー えいち あい じぇー けー える えむ えぬ おー ぴー きゅー あーる えす てぃー ゆー ぶい だぶりゅー えっくす わい ぜっと'.split()))
NAME = {'LINE': 'らいん', 'Suica': 'すいか', 'PayPay': 'ぺいぺい', 'PASMO': 'ぱすも', 'Zoom': 'ずーむ', 'SIM': 'しむ', 'VISA': 'びざ', 'Visa': 'びざ', 'Wi-Fi': 'わいふぁい', '%': 'ぱーせんと', '％': 'ぱーせんと'}
# 词典挑得不对、或者接在数字后面会断错的
FORCE = {'薬局': 'やっきょく', '部屋': 'へや'}                      # 分词切错的词（当薬・局、1部・屋）
ALSO = {'万': ('まん',), '億': ('おく',), '円': ('えん',), '千': ('せん', 'ぜん'), '入': ('い', 'はい'), '開': ('ひら', 'あ'), '日': ('にち', 'ひ'), '時': ('じ',), '分': ('ふん', 'ぶん', 'わ'), '人': ('にん', 'ひと'), '行': ('い', 'ゆ', 'おこな')}
def pieces(ja):
    """每个要读的段里有哪几个词：{起点: [(原文, 几种可能的读音)]}"""
    hint = {}                                                  # 位置 → (长度, 读音)
    for s, b, r in tokens(ja):
        if not KANJI.search(s) or re.search('[0-9A-Za-z]', s) or s.startswith('分出'): continue     # 「5日分出します」不是 分出
        at, sols = solve(s, r)
        if not sols: continue
        runs = [(x, o) for x, o, lit in at if lit is None]
        got = min(sols, key=lambda g: sum(abs(len(y) - 2 * len(x)) for (x, _), y in zip(runs, g)))
        for (x, o), y in zip(runs, got): hint[b + o] = (len(x), y)
    for w, r in FORCE.items():
        for m in re.finditer(w, ja): hint[m.start()] = (len(w), r); [hint.pop(m.start() - k) for k in (1, 2) if hint.get(m.start() - k, (0,))[0] > k]
    out = {}
    for s, b, lit in atoms(ja):
        if lit is not None: continue
        ps, i = [], 0
        while i < len(s):
            if b + i in hint and i + hint[b + i][0] <= len(s): n, r = hint[b + i]; x = s[i:i + n]; ps.append((x, (r, *ALSO.get(x, ())))); i += n; continue
            m = re.match(r'[0-9]([0-9,，]*[0-9])?', s[i:])
            if m: ps += digits(m[0]); i += len(m[0]); continue
            m = re.match(r'[A-Za-z][A-Za-z-]*|[%％]', s[i:])
            if m: x = m[0]; ps.append((x, (NAME[x],) if x in NAME else (''.join(LETTER[c] for c in x),) if x.isupper() else ())); i += len(x); continue
            j = i + 1
            while j < len(s) and s[i] not in ALSO and b + j not in hint and s[j] not in ALSO and KANJI.match(s[j]): j += 1
            ps.append((s[i:j], ALSO.get(s[i:j], ()))); i = j
        out[b] = ps
    return out

NUM = re.compile('[0-9]|[一二三四五六七八九十百]+$')
COUNT = re.compile('[万億千円時分番階枚人名個本回月日年歳才度話号冊杯件台点割泊秒通箱皿桁組膳％%]|時間|時半|分間|日間|年間|週間|番線|号室|号車|人前|人分|文字|丁目|円分|部屋')
def split(ps, read):
    """一段要读的 → [(原文, 读音)]。切不准就整块"""
    whole = [(''.join(x for x, _ in ps), read)]
    if len(ps) < 2: return whole
    tries = [share(ps, read)]
    # 房间号、门牌、电话：一位一位念
    if any(x[0].isdigit() for x, _ in ps): tries.append(share([y for x, e in ps for y in ([(c, SPELL[int(c)]) for c in x] if x.isdigit() else [(x, e)])], read))
    got = min((t for t in tries if t), key=lambda t: t[0], default=None)
    if not got: return whole
    # 分清楚归分清楚，显示时数和量词还是一整块：356円|さんびゃくごじゅうろくえん。拆成 3 5 6 反而认不出是多少
    out = []
    for x, r in got[1]:
        if out and NUM.match(out[-1][0]) and (x[0].isdigit() and out[-1][0].isdigit() or COUNT.fullmatch(x) or out[-1][0][-1] + x in ('番線', '号室')): out[-1] = (out[-1][0] + x, out[-1][1] + r)
        else: out.append((x, r))
    return out

# ───────────────────────── 合起来
@lru_cache(None)
def _price(ps, read): got = share(ps, read); return got[0] if got else 9
price = lambda ps, read: _price(tuple(ps), read)
def align(ja, kana):
    """返回 (段, 状态)。段：[(原文, 读音或 None)]；状态：plain 没有要标的 / only 只有一种切法 / best 挑出来的 / fail / same 英文照抄"""
    if ja in FIXED: return FIXED[ja], 'best'
    if not READ.search(ja): return [(ja, None)], 'plain'
    if ja == kana: return [(ja, None)], 'plain'
    at, sols = solve(ja, kana)
    if not sols: return None, 'fail'
    ps = pieces(ja); runs = [(s, b) for s, b, lit in at if lit is None]
    state = 'only'
    if len(sols) > 1:
        cost = {id(g): sum(price(ps[b], y) for y, (_, b) in zip(g, runs)) for g in sols}
        sols.sort(key=lambda g: cost[id(g)])
        if cost[id(sols[1])] - cost[id(sols[0])] < .2: return None, 'fail'
        state = 'best'
    out, k = [], 0
    for s, b, lit in at:
        if lit is not None:
            if out and out[-1][1] is None: out[-1] = (out[-1][0] + s, None)
            else: out.append((s, None))
        else: out += split(ps[b], sols[0][k]); k += 1
    return out, state

mark = lambda segs: ''.join(s if r is None else f'{{{s}|{r}}}' for s, r in segs)
FIXED = {'だいたい3日か4日ですね。': [('だいたい', None), ('3日', 'みっか'), ('か', None), ('4日', 'よっか'), ('ですね。', None)]}     # 两种切法一样像，人来定
def ruby(ja, kana):
    segs, state = align(ja, kana)
    return None if segs is None else mark(segs)

MARK = re.compile(r'\{([^|}]+)\|([^}]+)\}')
def verify(ja, kana, m):
    """去掉读音 = 原文；换成读音 = kana（数字里的横线、小数点和 ヶ 另有读法，先去掉再比）"""
    loose = lambda s: re.sub(r'[-－.．:：,，、。？！?!\sのゖゕかがけ]|てん|じ', '', s)
    return MARK.sub(r'\1', m) == ja and loose(hira(MARK.sub(r'\2', m))) == loose(hira(kana))

# ───────────────────────── 在全部内容上试
def contents():
    """(哪一类, 出处, 日文, 假名)"""
    for f in sorted(glob.glob(os.path.join(ROOT, 'site/content/*.json'))):
        u = json.load(open(f, encoding='utf-8'))
        if not (isinstance(u, dict) and 'asks' in u): continue
        for c in u['clips']:
            for i, l in enumerate(c['lines']): yield '台词', f"{c['id']}/{i}", l['ja'], l['kana']
        for a in u['asks']:
            for k in ('variants', 'replies'):
                for v in a[k]: yield '常用表达', a['id'], v['ja'], v['kana']
            for v in a['variants']:
                if v.get('reply'): yield '常用表达', a['id'], v['reply']['ja'], v['reply']['kana']
        for k in ('say', 'keywords'):
            for v in u[k]: yield '常用表达', u['id'], v['ja'], v['kana']
        for t in u['tests']:
            for v in [t['listen'], t['correct'], *t['wrong']]:
                if v.get('kana'): yield '自测', t['id'], v['ja'], v['kana']
        for b in u['bank']:
            if b['audio'] and b['read']: yield '题库', b['id'], b['audio'], b['read']

def main(args):
    if len(args) == 2 and not args[0].startswith('--'): print(ruby(*args)); return
    n, odd = {}, []
    for kind, src, ja, kana in contents():
        segs, state = align(ja, kana)
        c = n.setdefault(kind, dict(全部=0, 不用标=0, 只有一种切法=0, 靠词典挑的=0, 对不上=0, 验算不过=0)); c['全部'] += 1
        c[{'plain': '不用标', 'only': '只有一种切法', 'best': '靠词典挑的', 'fail': '对不上'}[state]] += 1
        if segs is None: odd.append(('对不上', src, ja, kana)); continue
        m = mark(segs)
        if not verify(ja, kana, m): c['验算不过'] += 1; odd.append(('验算不过', src, ja, m)); continue
        for s, r in segs:
            if r and (len(s) >= 5 and not s.isascii()): odd.append(('没切开的长词', src, s, r))
    for k, c in n.items():
        ok = c['全部'] - c['对不上'] - c['验算不过']
        print(f"{k}：{ok}/{c['全部']} = {ok / c['全部']:.2%}　" + '　'.join(f'{a} {b}' for a, b in c.items() if a != '全部'))
    if '--odd' in args:
        seen = set()
        for o in odd:
            if o[2:] not in seen: seen.add(o[2:]); print('　'.join(o))
    how = next((a for a in ('--write', '--add') if a in args), None)
    if how:
        kana = json.load(open(os.path.join(ROOT, 'tools/kana.json'), encoding='utf-8')); p = args[args.index(how) + 1]
        old = json.load(open(p, encoding='utf-8')) if how == '--add' else {}
        out = {ja: m for ja, k in kana.items() if ja not in old and (m := ruby(ja, k)) and m != ja}
        print(f'kana.json {len(kana)} 句，标好 {len(out)} 句，不用标 {sum(ruby(j, k) == j for j, k in kana.items())} 句，对不上 {sum(ruby(j, k) is None for j, k in kana.items())} 句')
        for j, k in kana.items():
            if ruby(j, k) is None and j not in old: print('对不上：', j, k)
        json.dump({**old, **out}, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0); print('写好了', p)

if __name__ == '__main__': main(sys.argv[1:])
