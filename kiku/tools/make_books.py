#!/usr/bin/env python3
"""【系统：内容】书稿 → data/books.json（目录）、data/books/编号.json（正文）。稿怎么写、先后几步：script/books/README.md
  python3 kiku/tools/make_books.py            全部生成一遍；有一个 ✗，就一个文件都不写
  python3 kiku/tools/make_books.py R7         只查这一本，不写文件：对不上的、太长的、没教过的词、量出来多难。没配音也能查
  python3 kiku/tools/make_books.py --check    不写文件，看 data/ 是不是稿生成的那样（test/read.test.mjs 用）
要装：pip install fugashi unidic-lite（只有标假名用它）。在哪个目录里跑都行。
录音每句的起止在 script/books/voice/编号.json，tools/book/voice.py 写的。稿改过、录音没重配，这里会说是哪一集。
稿的开头写了「录音：没有」的书不查录音：目录和正文里多一个 mute，每集没有 sec，每句没有 a、b。没写的，少一条录音都是 ✗。"""
import hashlib, json, os, re, sys
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC, OUT, ART = K + '/script/books/', K + '/data/', os.path.dirname(K) + '/art/'
sys.path.insert(0, K + '/tools/book'); sys.dont_write_bytecode = True
load = lambda p: json.load(open(p, encoding='utf-8')); has = os.path.exists
KANA, HAN = 'ぁ-んァ-ヶー', '一-龯々〆'
ZOO = {'f-' + x for x in 'bear calico caretaker cat doctor huahua otter puppy rabbit sparrow tanuki ting wen'.split()}  # 动物和吉祥物（caretaker 是乌龟）：故事里的人不用，稿的开头写了「动物：可以」的不管
ONLY = {'录音': '没有', '动物': '可以'}  # 开头这两行要么不写，要么只有这一种写法
LONG = 75  # 一段最多这么多假名（空格标点也算）：手机一行约 17 个，四行半
count = lambda s: sum(c.isalnum() or c in 'ー々〆' for c in s)                # 字数：标点、空格不算
size = lambda l: len(re.sub(r'\s', '', l['kana']))
# ？！后面还有话，就空一格。稿里空不空都行
gap = lambda s: re.sub(r'([？！])[ 　]*(?=[^」』）？！\s\u200b])', r'\1　', re.sub(r'([？！])\u200b', r'\1', s))

def quoted(s):
    """整句都在一对引号里：人说的话，或者信、纸条、小票上的字"""
    if s[:1] not in '「『': return False
    n = 0
    for i, c in enumerate(s):
        n += c in '「『'; n -= c in '」』'
        if not n: return i == len(s) - 1
    return False

def parse(path):
    """稿 → 一本书。写法不对的记在 bad 里，带第几行"""
    b = dict(id=os.path.basename(path)[:-3], cast=[], eps=[]); bad = []; e = None; block = []; cut = False
    def flush():
        nonlocal block, cut
        if not block: return
        if len(block) % 3: bad.append(f'第 {block[0][0]} 行开始的这一段有 {len(block)} 行。一句三行（假名、汉字、中文），一段该是三的倍数')
        else:
            for i in range(0, len(block), 3):
                (n, kana), (_, ja), (_, zh) = block[i:i + 3]; m = re.match(r'【(.+?)(？?)】', kana); l = dict(at=n, kana=kana[m.end():] if m else kana, ja=gap(ja), zh=zh)
                if m: l['voice' if m[2] else 'who'] = m[1]
                if not i and e['lines']: l['p'] = 2 if cut else 1
                e['lines'].append(l)
        block = []; cut = False
    for n, raw in enumerate(open(path, encoding='utf-8'), 1):
        s = raw.strip(); k, _, v = s.partition('：')
        if s.startswith('## '):
            flush(); m = re.match(r'## (\d+) (.+?)｜(.+)', s)
            if not m: bad.append(f'第 {n} 行：一集的开头写成「## 1 日文名｜中文名」'); m = re.match('()()()', '')
            e = dict(ep=int(m[1] or 0), name=m[2], zh=m[3], art='', words=[], tip='', lines=[]); b['eps'].append(e); cut = False
        elif s.startswith('# '): b['name'], _, b['zh'] = s[2:].partition('｜')
        elif e is None:
            if k == '人物':
                x = v.split('｜')
                if len(x) in (3, 4): b['cast'].append(dict(name=x[0], zh=x[1], voice=x[2] if len(x) == 4 else '', face=x[-1]))  # 三样的是没写声音，没有录音的书才行，look() 里查
                else: bad.append(f'第 {n} 行：人物写成「人物：名字｜是谁｜声音｜头像」，没有录音的书不写声音')
            elif k in ('简介', '题材', '难度', '封面', '集号', '接着', *ONLY): b[k] = v
            elif s: bad.append(f'第 {n} 行看不懂：{s[:30]}')
        elif k == '插画':
            loose = cut and not block; flush(); last = e['lines'][-1] if e['lines'] else None  # 画跟在刚写完的那一段后面：先读到，再看到
            if not v or not last or loose or 'pic' in last: bad.append(f'第 {n} 行：插画写成「插画：b-R7-01a」，单独一行，放在它画的那一段后面；换场的 ＊ 写在它后面')
            else: last['pic'] = v
        elif not s: flush()
        elif s in ('＊', '*'): flush(); cut = True
        elif not e['lines'] and not block and k in ('新词', '语法', '图'):
            if k == '新词':
                for x in v.split('；'):
                    m = re.match(f'((?:[{KANA}〜]+ )+)(.+)$', x.strip())
                    if m: e['words'].append([m[1].strip(), m[2]])
                    elif x.strip(): bad.append(f'第 {n} 行：新词写成「まどぎわ 窗边；おく 放」，这一个不对：{x}')
            else: e['tip' if k == '语法' else 'art'] = v
        else: block.append((n, s))
    flush(); pre = b.get('集号', b['id'] + '-')
    for e in b['eps']: e['id'] = f"{pre}{e['ep']:02d}"
    return b, bad

def sign(b, e):
    """这一集念的是什么、谁念的。变了就要重配"""
    V = {c['name']: c['voice'] for c in b['cast']}; me = b['cast'][0]['voice'] if b['cast'] else ''; bare = lambda s: re.sub(r'\s', '', s)
    return hashlib.sha256(json.dumps([[V.get(l.get('who') or l.get('voice'), me), bare(l['ja']), bare(l['kana'])] for l in e['lines']], ensure_ascii=False).encode()).hexdigest()[:12]

def look(b, kinds, fg):
    """一本书对不对。✗ 是错，不改不让写；△ 是提醒，自己看着办"""
    bad, hint = [], []; names = {c['name'] for c in b['cast']}
    for k in ('name', 'zh', '简介', '题材', '难度', '封面', 'cast', 'eps'):
        if not b.get(k): bad.append(f"开头少了{dict(name='日文名', zh='中文名', cast='人物', eps='每一集').get(k, k)}")
    if b.get('题材') and b['题材'] not in kinds: bad.append(f"没有这个题材：{b['题材']}。有 {'、'.join(kinds)}，要加就加进 order.json 的 kinds")
    if b.get('难度') and b['难度'] not in '1234567': bad.append('难度写 1 到 7，看 script/难度.md')
    for k, v in ONLY.items():
        if b.get(k, v) != v: bad.append(f'开头的「{k}：{b[k]}」看不懂。只有「{k}：{v}」这一种写法，用不着就删掉整行')
    if '录音' not in b: bad += [f"人物 {c['name']} 少了声音：「人物：名字｜是谁｜声音｜头像」。这本要是不配音，开头加一行「录音：没有」" for c in b['cast'] if not c['voice']]
    for w, a in [('封面', b.get('封面')), *((c['name'] + '的头像', c['face']) for c in b['cast']), *((e['id'], e['art']) for e in b['eps']), *((e['id'] + ' 的插画', l['pic']) for e in b['eps'] for l in e['lines'] if 'pic' in l)]:
        if a and not has(f'{ART}{a}.webp'): bad.append(f'{w}：没有这张图 art/{a}.webp')
    if [e['ep'] for e in b['eps']] != list(range(1, len(b['eps']) + 1)): bad.append('集数要从 1 数起，不断')
    for e in b['eps']:
        for k, w in (('name', '日文名'), ('zh', '中文名'), ('art', '图'), ('words', '新词'), ('tip', '语法'), ('lines', '正文')):
            if not e[k]: bad.append(f"{e['id']} 少了{w}")
        pics = [i for i, l in enumerate(e['lines']) if 'pic' in l]; hint += [f"{e['id']} 两张插画只隔 {y - x} 句，在手机上会连成一片：{e['lines'][x]['pic']}、{e['lines'][y]['pic']}" for x, y in zip(pics, pics[1:]) if y - x < 8]
        para = 0; prev = None
        for l in e['lines']:
            at = f"{e['id']}（稿第 {l['at']} 行）"; who = l.get('who') or l.get('voice'); kind = l.get('who') or quoted(l['kana'])
            if who and who not in names: bad.append(f'{at} 人物里没登记：{who}')
            if re.search(f'[{HAN}]', l['kana']): bad.append(f"{at} 假名行里有汉字：{l['kana']}")
            if prev is not None and not l.get('p') and kind != prev: bad.append(f"{at} 换了人说话，或者话、纸条跟叙述换了，前面要空一行：{l['kana']}")
            if size(l) > 35: hint.append(f"{at} 一句太长，{size(l)} 个假名：{l['kana']}")
            para = size(l) if l.get('p') else para + size(l); prev = kind
            if para > LONG and para - size(l) <= LONG and para != size(l): hint.append(f"{at} 这一段太长，{para} 个假名了，从转弯的地方断开：{l['kana']}")
            if fg:
                l['ruby'] = gap(fg.ruby(l['ja'], l['kana']) or '')
                if not l['ruby']: bad.append(f"{at} 假名和汉字对不上：{l['kana']} ／ {l['ja']}")
    return bad, hint

def faces(books):
    """常出场的人（三集以上开口），脸不能跟别的书里的人重，几本换着看会串。「接着」的书是同一群人，反过来要一样。→ {书: [提醒]}"""
    at = {b['id']: b for b in books}; out = {i: [] for i in at}; seen = {}
    def root(i, n=0): return root(at[i]['接着'], n + 1) if n < 99 and at[i].get('接着') in at else i
    for b in books:
        if b.get('接着') and b['接着'] not in at: out[b['id']].append(f"「接着」写的 {b['接着']} 没有这本书")
        for c in b['cast']:
            often = sum(any(l.get('who') == c['name'] for l in e['lines']) for e in b['eps']) >= 3; me = (b, c, often, root(b['id']))
            if c['face'] in ZOO and '动物' not in b: out[b['id']].append(f"{c['name']} 的脸 {c['face']} 是动物，换一张人的")
            for o, d, much, r in seen.get(c['face'], []):
                if r != me[3] and (often or much): out[b['id']].append(f"{c['name']} 的脸 {c['face']}，《{o['zh']}》的 {d['name']} 也在用，换着看会串")
            for xs in seen.values():
                for o, d, _, r in xs:
                    if r == me[3] and o is not b and d['name'] == c['name'] and d['face'] != c['face']: out[b['id']].append(f"{c['name']} 在《{o['zh']}》里是 {d['face']}，这里是 {c['face']}，同一个人要同一张脸")
            seen.setdefault(c['face'], []).append(me)
    return out

def heard(b):
    """把录音的起止接回来。没有录音的书没有这一步，可是也不能留着以前配的"""
    f = f"{SRC}voice/{b['id']}.json"
    if '录音' in b: return [f"开头写着「录音：没有」，可是配过音。要录音就删掉那一行；不要，就删掉 script/books/voice/{b['id']}.json 和 audio/ 里它的录音"] if has(f) else []
    V = load(f) if has(f) else {}; bad = []; run = lambda e: f"声音库的 python kiku/tools/book/voice.py {b['id']} {e['ep']}"
    for e in b['eps']:
        v = V.get(e['id'])
        if not v: bad.append(f"{e['id']} 还没配音：{run(e)}"); continue
        if v['of'] != sign(b, e): bad.append(f"{e['id']} 的稿改过，录音还是旧的：{run(e)}"); continue
        rec = v.get('rec', e['id'])
        if not has(f'{K}/audio/{rec}.mp3'): bad.append(f"{e['id']} 的录音不见了：kiku/audio/{rec}.mp3")
        e.update(sec=v['sec'], **({'rec': rec} if rec != e['id'] else {}))
        for l, (x, y) in zip(e['lines'], v['at']): l['a'], l['b'] = x, y
    return bad

pick = lambda d, ks: {k: d[k] for k in ks.split() if k in d}
J = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
mute = lambda b: {'mute': True} if '录音' in b else {}  # 有录音的书不写这一样
def save_voice(f, b, V):
    """每集一行：{rec?, sec, of, at: [[起, 止], …]}"""
    os.makedirs(os.path.dirname(f), exist_ok=True); open(f, 'w', encoding='utf-8').write('{\n' + ',\n'.join(f"{J(e['id'])}:{J(V[e['id']])}" for e in b['eps'] if e['id'] in V) + '\n}\n')
def text(b):
    """正文，一句一行，改了哪句看得见"""
    eps = [J({**pick(e, 'id rec art sec words tip'), 'lines': 0})[:-2] + '[\n' + ',\n'.join(J(pick(l, 'p who kana ja ruby zh a b pic')) for l in e['lines']) + '\n]}' for e in b['eps']]
    return J({'id': b['id'], **mute(b), 'cast': {c['name']: c['face'] for c in b['cast']}})[:-1] + ',"eps":[\n' + ',\n'.join(eps) + '\n]}\n'
def shelf(kinds, books):
    """目录，一本一行。after：接着哪一本写的，那一本读完，大按钮先给这一本"""
    row = lambda b: J(dict(id=b['id'], name=b['name'], zh=b['zh'], intro=b['简介'], kind=b['题材'], level=int(b['难度']), art=b['封面'], **mute(b), **({'after': b['接着']} if b.get('接着') in {x['id'] for x in books} else {}), eps=[dict(pick(e, 'id ep name zh'), chars=sum(count(l['ja']) for l in e['lines'])) for e in b['eps']]))
    return f'{{"kinds":{J(kinds)},"books":[\n' + ',\n'.join(map(row, books)) + '\n]}\n'

def measure(b, fg, say=False):
    """多难：一行几个假名、没教过的词有多少。say：把每集的新词、没教过的词列出来"""
    H, squeeze = fg.hira, lambda s: re.sub(r'\s', '', s); L = [l for e in b['eps'] for l in e['lines']]; n = new = 0
    for l in L:
        for _, a, c in fg.words(l['ja']): n += 1; new += not {a, c} & fg.KNOWN
    stem = lambda w: w[:-1] if len(w) > 2 else w; full = [H(squeeze(''.join(l['kana'] for l in e['lines']))) for e in b['eps']]; learnt = []
    for i, e in enumerate(b['eps']) if say else ():
        mine = [H(squeeze(w)) for w, _ in e['words']]; un = {}
        for l in e['lines']:
            for s, a, c in fg.words(l['ja']):
                if not {a, c} & fg.KNOWN and not any(stem(x) in a or a in x for x in learnt + mine): un.setdefault(a, s)
        print(f"{e['id']} {e['zh']}　{sum(count(l['ja']) for l in e['lines'])} 字 {len(e['lines'])} 句 {1 + sum('p' in l for l in e['lines'])} 段 {sum(l.get('p') == 2 for l in e['lines'])} 次换场　新词 " + '、'.join(f"{w}（{full[i].count(stem(x))} 次，后面 {sum(t.count(stem(x)) for t in full[i + 1:])} 次）" for (w, _), x in zip(e['words'], mine)))
        if un: print('  △ 没教过的词：' + '、'.join(k if k == v else f'{k}[{v}]' for k, v in un.items()))
        learnt += mine
    return f"难度写的 {b.get('难度')}　一集 {sum(count(l['ja']) for l in L) // max(1, len(b['eps']))} 字　一行 {sum(map(size, L)) / max(1, len(L)):.1f} 个假名　常用词以外的 {100 * new // max(1, n)}%　对话 {100 * sum('who' in l for l in L) // max(1, len(L))}%"

def main(args):
    check = '--check' in args; only = [a for a in args if a[:1] != '-']; order = load(SRC + 'order.json'); ids = [f[:-3] for f in sorted(os.listdir(SRC)) if f.endswith('.md') and f != 'README.md']; bad, built = [], []
    try: import furigana as fg
    except ImportError as x:
        fg = None
        if not check: sys.exit(f'缺 {x.name}：pip install fugashi unidic-lite')
    if only and set(only) - set(ids): sys.exit(f"没有这本稿：{' '.join(set(only) - set(ids))}。有：{' '.join(ids)}")
    if not only:
        for i in ids: i in order['books'] or bad.append(f'{i}：没排进 script/books/order.json')
        for i in order['books']: i in ids or bad.append(f'{i}：order.json 里有，没有稿 script/books/{i}.md')
    for i in only or [i for i in order['books'] if i in ids]:
        b, wrong = parse(f'{SRC}{i}.md'); more, hint = look(b, order['kinds'], fg); wrong += more + ([] if only else heard(b)); bad += [f'{i}：{x}' for x in wrong]; built.append(b)
        if only and fg: print(f"《{b.get('name')}》{b.get('zh')}{'　没有录音' if '录音' in b else ''}"); line = measure(b, fg, True); print(line)
        if not check: [print('  △ ' + x) for x in hint]
    if not check:
        every = [parse(f'{SRC}{i}.md')[0] for i in [*[i for i in order['books'] if i in ids], *[i for i in ids if i not in order['books']]]]; twin = faces(every)
        for b in built: [print(f"  △ {b['id']}：{x}") for x in twin[b['id']]]
        if only: print('还没人用的脸：' + ' '.join(sorted({f[:-5] for f in os.listdir(ART) if re.match(r'f-.+\.webp$', f)} - (set() if all('动物' in b for b in built) else ZOO) - {c['face'] for b in every for c in b['cast']})))
    for x in bad: print('  ✗ ' + x)
    if only: print('没有错' if not bad else f'错 {len(bad)} 处'); return 1 if bad else 0
    lv = [(int(b['难度']), b['id']) for b in built if b.get('难度', '').isdigit()]
    for (x, i), (y, j) in zip(lv, lv[1:]):
        if x > y: bad.append(j); print(f'  ✗ order.json 的先后要由易到难：{i} 是 {x}，{j} 是 {y}')
    if bad: print(f'错 {len(bad)} 处，没写文件'); return 1
    want = {'books.json': shelf(order['kinds'], built), **{f"books/{b['id']}.json": None for b in built}}; had = {f'books/{f}' for f in os.listdir(OUT + 'books')} if has(OUT + 'books') else set()
    for b in built:
        f = f"books/{b['id']}.json"; now = load(OUT + f) if not fg and f in had else None
        if now: [l.update(ruby=m['ruby']) for e, o in zip(b['eps'], now['eps']) for l, m in zip(e['lines'], o['lines'])]  # 没装 fugashi：注音先借现成的，别的照比
        want[f] = text(b)
    diff = [f for f, s in want.items() if not has(OUT + f) or open(OUT + f, encoding='utf-8').read() != s] + sorted(had - set(want))
    if check:
        if not fg: print('没装 fugashi，注音没核对')
        for f in diff: print(f'  ✗ data/{f} 跟稿生成的不一样。跑 python3 kiku/tools/make_books.py')
        return 1 if diff else 0
    os.makedirs(OUT + 'books', exist_ok=True)
    for f in had - set(want): os.remove(OUT + f)
    for f, s in want.items(): open(OUT + f, 'w', encoding='utf-8').write(s)
    for b in built: print(f"{b['id']}《{b['zh']}》{len(b['eps'])} 集 {sum(count(l['ja']) for e in b['eps'] for l in e['lines'])} 字　{measure(b, fg)}")
    print(f"写了 {len(diff)} 个文件" if diff else '跟原来一样'); return 0

if __name__ == '__main__': sys.exit(main(sys.argv[1:]))
