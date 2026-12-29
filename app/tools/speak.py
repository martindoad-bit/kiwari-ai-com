"""【系统：录音】配音：一批句子、一段长对话、只对读音。声音是 VOICEVOX 念的，署名写在 src/copy/settings.ts。

装（一次）：找个空文件夹当「声音库」，默认 /home/claude/vv，换地方就设环境变量 SPEAK_VV。里面要有
  py/                         python 的虚拟环境：pip install voicevox_core（官方 GitHub 发的 whl）pyopenjtalk-plus numpy
  voicevox_onnxruntime*/      官方发的 onnxruntime
  vvm/vvms/N.vvm              声音：git clone --filter=blob:none https://github.com/VOICEVOX/voicevox_vvm vvm；git -C vvm checkout 0.16.3 -- vvms/{3,4,6,8,10,15}.vvm
  还要系统里有 ffmpeg

跑（都用声音库里的 python：$SPEAK_VV/py/bin/python tools/speak.py …）：
  lines 输入.json             一批句子：[{ja, kana, voice, slow?}] → items/xx/xxxxxxxxxxxxxxxx.mp3，名字 = sha256('course/' + ja) 的前 16 位。已经有的跳过（仓库里有、副本没检出的也算）
                              slow: true 是单念一个词。voice 写下面 VOICES 里的名字；词一律用「词」，句子「女」「男」各半，要换口气再用别的
  long  tools/long-new.json [编号 …]   长对话：long/编号.mp3，每句一个 items，每句的起点写进 --cut。谁用哪个声音写在 speak-cast.json
  course 单子.json            单词和例句：node tools/build-vocab.mjs --need > 单子.json，标了 word 的单念一个词。原来的课程也是它：node tools/build-course.mjs --need。词、句子各用谁的声音它自己分，个别的写在 speak-course.json
  talk 单子.json              「聊一个话题」：node tools/build-course.mjs --topics --need > 单子.json。本人一律玄野，对方一个话题一个人，写在 speak-cast.json 的 talk
  check 输入.json             只对读音，不出声，几秒钟：念的和 kana 对不上的全列出来
  --out 目录                  放录音的地方，默认仓库的 audio/（副本里没检出也能写，提交用 git add --sparse audio/…）
  --again                     已经有的也重配，盖在同一个名字上
  --all                       对话里已经有一字不差的，也配（平时跳过，用对话里那句）
  --look  --show              只对读音，不出声；把每句的读法打出来
  --cut 文件                  默认 /tmp/speak/long-cut.json，格式同 tools/long-cut.json，多一样 recordings（每句单独的一条）。收进仓库：node tools/long-new.mjs 这个文件

断了再跑一遍就行：每合成一句存一句（/tmp/speak/wav），接着没做的做。两个核上，一秒声音大约要合成一秒。

读音怎么定：先看 speak-read.json（按原文换成好念的字，或者直接写读法），再让引擎分析，再跟 kana 逐拍对。
对不上的照 kana 改过来（音调留着原来的，可能不自然，会列出来）；没有 kana 的照引擎的念。
听不见也要看的：结束时报每个人的音高、每秒几拍、响度、句间多久。"""
import argparse, collections, difflib, functools, glob, hashlib, io, json, os, re, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(HERE)
VV = os.environ.get('SPEAK_VV', '/home/claude/vv'); WORK = os.environ.get('SPEAK_WORK', '/tmp/speak')
SR = 24000
# 名字: (.vvm, 声音编号, 男女, 音高加减, 快慢, 起伏)。音高很灵：减 .03 就低一成，别过 .05。快慢已经调平：写 1.0 的，谁都是每秒 7.4 拍上下（不算句子前后的空白）
# 只用 settings.ts 里署过名的人；加别人，先请文案加署名
VOICES = {
    '玄野': (4, 11, 'm', 0, .9, 1.0),         # 年轻男的，145Hz。「王」就是他
    '剣崎': (4, 21, 'm', -.03, 1.0, 1.0),     # 沉着的男的：医生、窗口。原来跟玄野一样高，听着分不开，压低一成到 130Hz
    '青山': (15, 13, 'm', 0, 1.0, 1.0),       # 低嗓门的中年男的，106Hz：课长、老板
    '青山喜': (15, 83, 'm', 0, 1.0, 1.0),     # 同一个人，高兴、热络，118Hz
    'リツ': (3, 9, 'f', 0, 1.0, 1.0),         # 利落的女的，255Hz
    'WhiteCUL': (8, 23, 'f', 0, 1.1, 1.0),    # 年轻女的，282Hz
    'No7': (6, 29, 'f', 0, 1.0, 1.0),         # 稳的女的，261Hz
    'No7播': (6, 30, 'f', 0, 1.0, 1.0),       # 同一个人，播音腔：客服、总机、念单词，222Hz
    'No7读': (6, 31, 'f', 0, 1.0, 1.0),       # 同一个人，慢悠悠念故事，每秒 5.5 拍
}
ALIAS = {'词': 'No7播', '女': 'No7', '男': '玄野'}
LOUD = -22.5          # 每句响度（LUFS）：现有短对话中位 -23.9，长对话 -22.4
HEAD, TAIL = .12, .15 # 单句前后留白，跟现有的一样
# 停顿（秒）：逗号前是「はい」「あ」这种短的、别的逗号、句号、问号、叹号、……
SHORT, COMMA, STOP = .11, .19, {'。': .38, '？': .36, '！': .32, '…': .62}
# src/audio/timing.ts 靠句间的空白切句：上一句最晚在 starts 前 0.356 秒收声，这一句最早在 starts 后 0.066 秒出声
BEFORE, AFTER = .37, .10

read = lambda p: json.load(open(p, encoding='utf-8'))
opt = lambda n, d: read(os.path.join(HERE, n)) if os.path.exists(os.path.join(HERE, n)) else d

# ---------- 读音 ----------
H2K = str.maketrans({chr(i): chr(i + 96) for i in range(0x3041, 0x3097)})
VOWEL = {c: v for v, cs in {'ア': 'アカサタナハマヤラワガザダバパャァヮ', 'イ': 'イキシチニヒミリギジヂビピィ', 'ウ': 'ウクスツヌフムユルグズヅブプュゥヴ', 'エ': 'エケセテネヘメレゲゼデベペェ', 'オ': 'オコソトノホモヨロヲゴゾドボポョォ', 'ン': 'ン'}.items() for c in cs}
MORA = re.compile(r"_?[ァ-ヶー][ャュョァィゥェォヮ]*")
def moras(kana):
    """かな → 一拍一个的片假名；ー 换成前面的元音"""
    out = []
    for m in MORA.findall(kana.translate(H2K)):
        if m == 'ー': m = VOWEL.get(out[-1][-1], 'ア') if out else 'ア'
        out.append({'ヲ': 'オ', 'ヂ': 'ジ', 'ヅ': 'ズ', 'ヵ': 'カ', 'ヶ': 'ケ'}.get(m, m))
    return out
def same(ms):
    """只为了比：おう＝おお、えい＝ええ、いう＝ゆう"""
    out = [m.lstrip('_') for m in ms]
    for i in range(1, len(out)):
        v = VOWEL.get(out[i - 1][-1])
        if out[i] == 'ウ' and out[i - 1] == 'イ': out[i - 1] = 'ユ'
        if (out[i], v) in (('ウ', 'オ'), ('イ', 'エ')): out[i] = v
    return out
LIKE = {('ワ', 'ハ'), ('エ', 'ヘ')}
def pair(a, b):
    """两串拍子对齐，改动最少的那种：[(念的第几拍, 写的第几拍)]，没有对上的是 None。助词 は、へ 念成 ワ、エ 几乎不算改"""
    cost = np.zeros((len(a) + 1, len(b) + 1)); cost[:, 0] = np.arange(len(a) + 1); cost[0] = np.arange(len(b) + 1)
    w = [[0 if x == y else .1 if (x, y) in LIKE else 1.1 for y in b] for x in a]
    for i in range(len(a)):
        for j in range(len(b)): cost[i + 1, j + 1] = min(cost[i, j] + w[i][j], cost[i, j + 1] + 1, cost[i + 1, j] + 1)
    i, j, out = len(a), len(b), []
    while i or j:
        if i and j and abs(cost[i, j] - cost[i - 1, j - 1] - w[i - 1][j - 1]) < 1e-6: i -= 1; j -= 1; out.append((i, j))
        elif i and abs(cost[i, j] - cost[i - 1, j] - 1) < 1e-6: i -= 1; out.append((i, None))
        else: j -= 1; out.append((None, j))
    return out[::-1]
def diff(got, want):
    """念出来的和写着的差在哪：[(念的, 写的, 前后几拍)]。助词 は、へ，电话号码里拖长的 に、ご 不算"""
    a, b, out, run = same(got), same(want), [], []
    ok = lambda i, j: i is not None and (j is None and i and a[i - 1] + a[i] in ('ニイ', 'ゴオ') or j is not None and (a[i] == b[j] or (a[i], b[j]) in LIKE))
    for i, j in [*pair(a, b), ('end', 0)]:
        if i != 'end' and not ok(i, j): run.append((i, j)); continue
        if run:
            x, y = [i for i, _ in run if i is not None], [j for _, j in run if j is not None]; at = x[0] if x else i if i != 'end' and i is not None else len(a); end = x[-1] + 1 if x else at
            out.append((''.join(a[k] for k in x), ''.join(b[k] for k in y), f"{''.join(a[max(0, at - 3):at])}[{''.join(a[k] for k in x)}→{''.join(b[k] for k in y)}]{''.join(a[end:end + 3])}")); run = []
    return out

@functools.cache
def _front():
    import pyopenjtalk
    return pyopenjtalk
def analyse(text):
    """一截原文 → [{m: 几拍, acc: 降在第几拍（0 不降）, q: 上扬, p: 后面停}]"""
    out = []; new = True
    for n in _front().run_frontend(text):
        p = n['pron']
        if not re.search('[ァ-ヶー]', p):
            if out and '？' in p: out[-1]['q'] = out[-1]['p'] = True
            elif out and p.strip(): out[-1]['p'] = True
            new = True; continue
        ms = []
        for x in re.findall(r"[ァ-ヶー][ャュョァィゥェォヮ]*’?", p): ms.append(('_' if x.endswith('’') else '') + x.rstrip('’'))
        if new or n['chain_flag'] != 1 or not out: out.append({'m': [], 'acc': n['acc'], 'q': False, 'p': False})
        if n['orig'] == 'たい' and n['pos'] == '助動詞': out[-1]['acc'] = len(moras(''.join(out[-1]['m']))) + 1 # 〜たい 降在「た」，引擎照动词原来的念
        out[-1]['m'] += ms; new = False
    for x in out: x['m'] = moras(''.join(x['m']))
    return [x for x in out if x['m']]
DULL = {*'キクシスチツヒフピプ', 'シュ', 'チュ', 'ヒュ', 'キュ'}
def hush(ms, acc):
    """该轻读的元音标出来（です、ました、ふくろ），不标就一个个念实了，不像人说话"""
    return [('_' + m if m in DULL and k + 1 != acc and (ms[k + 1][0] in 'カキクケコサシスセソタチツテトハヒフヘホパピプペポ' if k + 1 < len(ms) else m == 'ス') and not (k and ms[k - 1] in DULL) else m) for k, m in enumerate(ms)]
def spell(s):
    """直接写的读法：ヨンハ'チ/ニイナ'ナノ、イチサ'ン？ → 同上"""
    out = []
    for x in re.findall(r"[^/、？]+[、？]*", s):
        body = x.rstrip('、？'); acc = len(moras(body.split("'")[0])) if "'" in body else 0
        out.append({'m': hush(moras(body.replace("'", '')), acc), 'acc': acc, 'q': '？' in x, 'p': '、' in x})
    return out
READ = opt('speak-read.json', {})
READ.pop('说明', None); WRONG = READ.pop('kana', {})
RULE = re.compile('|'.join(f'({k})' for k in READ) or r'(?!)'); SAY = list(READ.values())
def phrases(text):
    out = []
    for part in re.split(r'(〈[^〉]*〉)', RULE.sub(lambda m: SAY[m.lastindex - 1], text)):
        if part.startswith('〈'): out += spell(part[1:-1])
        elif part:
            for c in re.match(r'[、？]*', part)[0]: out and out[-1].update({'p': True} if c == '、' else {'q': True, 'p': True})
            out += analyse(part.lstrip('、？')) if part.strip('、？') else []
    return out
def cut(ja):
    """一句台词切成一口气一截：[(原文, 收尾是哪种)]。引号里的问号不切"""
    ja = re.sub(r'([。！])」', '」', ja).replace('　', '').replace(' ', '')
    out, i = [], 0
    for m in re.finditer(r'(?:…+[。？！]?|[。？！]+)(?!」)', ja):
        body = ja[i:m.start()]; i = m.end(); mark = '…' if '…' in m[0] else m[0][-1]
        if re.search(r'[^「」、…\s]', body): out.append([body + ('？' if '？' in m[0] else ''), mark])
    if re.search(r'[^「」、…\s]', ja[i:]): out.append([ja[i:], '。'])
    return [(re.sub('[「」『』]', '', a), b) for a, b in out]
def force(ps, want):
    """照写着的 kana 改：拍子换掉，降调的位置跟着挪"""
    at = [k for k, p in enumerate(ps) for _ in p['m']]; got = [m for p in ps for m in p['m']]; a, b = same(got), same(want); new = [[] for _ in ps]; where = {}; last = 0
    for i, j in pair(a, b):
        if i is not None: last = at[i]; where[i] = (last, len(new[last]) - (j is None))
        elif last + 1 < len(ps) and sum(at[x] == last for x in where) == at.count(last): last += 1 # 这一组念完了又多出来的，归后面那一组
        if i is not None and j is None: new[last] += [got[i]] if i and a[i - 1] + a[i] in ('ニイ', 'ゴオ') else []
        else: new[last].append(got[i] if i is not None and (a[i] == b[j] or (a[i], b[j]) in LIKE) else want[j])
    i = 0
    for k, p in enumerate(ps):
        n = len(p['m'])
        if p['acc']: p = {**p, 'acc': max(1, min(len(new[k]), where.get(i + p['acc'] - 1, (k, p['acc'] - 1))[1] + 1))}
        i += n; ps[k] = {**p, 'm': new[k]}
    return [p for p in ps if p['m']]
def note(ps):
    """[{…}] → 引擎认的写法。不降的记在最后一拍"""
    out = ''
    for i, p in enumerate(ps):
        a = p['acc'] if 0 < p['acc'] <= len(p['m']) else len(p['m'])
        out += ''.join(m + ("'" if k + 1 == a else '') for k, m in enumerate(p['m'])) + ('？' if p['q'] else '') + ('' if i + 1 == len(ps) else '、' if p['p'] else '/')
    return out
TWIN = {'開': '空'} # 读音对不上的时候先换成同音、同调的字试：開く（あく）
def swaps(ja, kana):
    """汉字、数字一段一段对上假名，念错的那段换成假名再给引擎认：[(换之前, 换之后的整句)]"""
    k2h = lambda t: ''.join(chr(ord(c) - 96) if 'ァ' <= c <= 'ヶ' else c for c in re.sub(r'[^ぁ-んァ-ヶー一-龥々〆0-9A-Za-z]', '', t))
    runs = [(m.start(), m.end()) for m in re.finditer(r'[一-龥々〆0-9A-Za-z]+', ja)]; pat, i = '', 0
    for a, b in runs: pat += re.escape(k2h(ja[i:a])) + '(.+?)'; i = b
    m = re.fullmatch(pat + re.escape(k2h(ja[i:])), k2h(kana)) if runs else None
    for n, (a, b) in enumerate(runs if m else []):
        for x, y in TWIN.items():
            if x in ja[a:b]: yield a, b, ja[a:b].replace(x, y)
        if not re.search('[0-9]', ja[a:b]): yield a, b, m[n + 1] # 数字换成假名，引擎就分不出词了
def plan(ja, kana, word=False):
    """一句台词 → ([(读法, 收尾)], 照 kana 改过的, 还是对不上的)。先换字让引擎重认（音调准），认不出再一拍一拍硬改"""
    for x, y in WRONG.items(): kana = (kana or '').replace(x, y)
    want = moras(kana); look = lambda t: [(phrases(a), b) for a, b in cut(t)]; flat = lambda ps: [p for q, _ in ps for p in q]; off = lambda ps: diff([m for p in flat(ps) for m in p['m']], want) if kana else []
    parts = look(ja); bad = was = off(parts); fixed = [b[-1] for b in bad]
    while bad:
        for a, b, t in swaps(ja, kana):
            now = look(ja[:a] + t + ja[b:]); left = off(now)
            if len(left) < len(bad): ja, parts, bad = ja[:a] + t + ja[b:], now, left; break
        else: break
    if bad and word and (now := look(kana)) and not off(now): parts, bad = now, []
    if bad:
        fixed = [b[-1] + ('（硬改，音调不一定对）' if b in bad else '') for b in was] if was != bad else [b[-1] + '（硬改，音调不一定对）' for b in bad]
        ps = flat(parts)
        for i, p in enumerate(ps): p['at'] = i
        it = {p['at']: p for p in force(ps, want)}; n = 0
        for k, (q, b) in enumerate(parts): parts[k] = ([it[n + i] for i in range(len(q)) if n + i in it], b); n += len(q)
        bad = off(parts)
    return [(note(ps), b) for ps, b in parts if ps], fixed, [b[-1] for b in bad]

# ---------- 声音 ----------
@functools.cache
def engine():
    from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer
    import pyopenjtalk
    ort = Onnxruntime.load_once(filename=sorted(glob.glob(f'{VV}/voicevox_onnxruntime*/lib/libvoicevox_onnxruntime.so.1*'))[0])
    d = pyopenjtalk.OPEN_JTALK_DICT_DIR
    return Synthesizer(ort, OpenJtalk(d.decode() if isinstance(d, bytes) else str(d)), cpu_num_threads=int(os.environ.get('SPEAK_THREADS', 2)))
# 问句末尾：引擎给几个人翘得太轻，听着像平的。最后一拍抬高多少、拉长几倍（翘的那一下跟着抬）、至少抬到多高：不到那个高度，声音不理，照样往下掉。青山怎么抬都往下掉，句句问话的人别用他
LIFT = {'玄野': (.15, 1.4, 4.98), '剣崎': (.2, 1.4), '青山喜': (.42, 1.4, 5.1), 'リツ': (.2, 1.3, 5.55)}
_loaded = set()
def ready(vvm):
    from voicevox_core.blocking import VoiceModelFile
    if vvm in _loaded: return
    f = f'{VV}/vvm/vvms/{vvm}.vvm'
    if not os.path.exists(f): sys.exit(f'没有这个声音：{f}。跑 git -C {VV}/vvm checkout 0.16.3 -- vvms/{vvm}.vvm')
    with VoiceModelFile.open(f) as m: engine().load_voice_model(m)
    _loaded.add(vvm)
def breath(notation, voice, speed, pitch, tone):
    """一口气 → 波形，前后各 0.05 秒空白。合成过的直接拿"""
    vvm, sid, *_ = VOICES[voice]; lift = LIFT.get(voice, ()) if notation.endswith('？') else (); key = hashlib.sha256(json.dumps([notation, sid, round(speed, 3), round(pitch, 3), round(tone, 3), SHORT, COMMA, *lift]).encode()).hexdigest()[:20]
    f = f'{WORK}/wav/{key}.npy'
    if os.path.exists(f): return np.load(f)
    from voicevox_core import AudioQuery
    ready(vvm); s = engine(); aps = s.create_accent_phrases_from_kana(notation, sid); since = 0
    for a in aps:
        since += len(a.moras)
        if (m := a.pause_mora): d = (SHORT if since <= 4 else COMMA) * speed; since = 0; m.__setitem__('vowel_length', d) if isinstance(m, dict) else setattr(m, 'vowel_length', d) # 这一版引擎给的是 dict
    if lift:
        m = aps[-1].moras[-1]; g = lambda k: m[k] if isinstance(m, dict) else getattr(m, k); put = m.__setitem__ if isinstance(m, dict) else lambda k, v: setattr(m, k, v)
        if g('pitch') > 0: put('pitch', max(g('pitch') + lift[0], *lift[2:], 0)); put('vowel_length', g('vowel_length') * lift[1])
    q = AudioQuery.from_accent_phrases(aps); q.speed_scale, q.pitch_scale, q.intonation_scale = speed, pitch, tone
    q.pre_phoneme_length = q.post_phoneme_length = .05 * speed; q.output_sampling_rate = SR; q.output_stereo = False
    x = np.frombuffer(s.synthesis(q, sid)[44:], np.int16).astype(np.float32) / 32768
    os.makedirs(f'{WORK}/wav', exist_ok=True); np.save(f + '.tmp.npy', x); os.replace(f + '.tmp.npy', f); return x
def weigh(x):
    """响度（LUFS，照 BS.1770 的 K 加权，400ms 一格、-10 相对门限）；短过一格的整段算"""
    n = len(x); f = np.fft.rfftfreq(max(n, SR), 1 / SR); z = np.exp(-2j * np.pi * f / 48000)
    h = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z ** 2) / (1 - 1.69065929318241 * z + .73248077421585 * z ** 2) * (1 - 2 * z + z ** 2) / (1 - 1.99004745483398 * z + .99007225036621 * z ** 2)
    y = np.fft.irfft(np.fft.rfft(x, max(n, SR)) * h)[:n]; w = min(n, int(.4 * SR)); p = np.array([(y[i:i + w] ** 2).mean() for i in range(0, max(1, n - w + 1), int(.1 * SR))])
    lu = lambda v: -.691 + 10 * np.log10(v + 1e-12)
    p = p[lu(p) > -70] if (lu(p) > -70).any() else p; return float(lu(p[lu(p) > lu(p.mean()) - 10].mean()))
def edges(x, floor=-45):
    e = np.sqrt(np.convolve(x ** 2, np.ones(240) / 240, 'same')) > 10 ** (floor / 20); i = np.where(e)[0]
    return (int(i[0]), int(i[-1]) + 1) if len(i) else (0, len(x))
def natural(notation, voice):
    """原速念，光说话要几秒（不算停顿）"""
    ready(VOICES[voice][0]); g = lambda o, k: (o[k] if isinstance(o, dict) else getattr(o, k)) or 0
    return sum(g(m, 'vowel_length') + g(m, 'consonant_length') for a in engine().create_accent_phrases_from_kana(notation, VOICES[voice][1]) for m in a.moras)
def line(parts, voice, speed=1.0, pitch=0.0, tone=1.0, tempo=1.0, pace=None):
    """一整句 → 波形，响度调好，前后留白裁好。pace：每秒几拍，写了就照它定快慢，不管 speed"""
    v = VOICES[voice]; out = []
    if pace: speed = min(1.2, max(.7, pace * sum(natural(n, voice) for n, _ in parts) / beats(parts))) / v[4]
    for i, (n, mark) in enumerate(parts):
        out.append(breath(n, voice, v[4] * speed, v[3] + pitch, v[5] * tone))
        if i + 1 < len(parts): out.append(np.zeros(int(max(0, STOP[mark] / tempo - .1) * SR), np.float32))
    x = np.concatenate(out); x = x * 10 ** ((LOUD - weigh(x)) / 20); top = np.abs(x).max()
    if top > .7: x = np.where(np.abs(x) > .55, np.sign(x) * (.55 + .17 * np.tanh((np.abs(x) - .55) / .17)), x) # 最响不过 -3dB
    a, b = edges(x); h, t = int(HEAD * SR), int(TAIL * SR); x = np.concatenate([np.zeros(h, np.float32), x, np.zeros(t, np.float32)])[a:b + h + t]
    k = int(.01 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); return x.astype(np.float32)
def save(x, path, rate='48k'):
    os.makedirs(os.path.dirname(path), exist_ok=True); tmp = path + '.tmp.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, tmp], input=(np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes(), check=True); os.replace(tmp, path)
def pitch_of(x):
    out = []
    for i in range(0, len(x) - 2048, 480):
        w = x[i:i + 2048]
        if np.sqrt((w ** 2).mean()) < .02: continue
        ac = np.fft.irfft(np.abs(np.fft.rfft((w - w.mean()) * np.hanning(2048), 8192)) ** 2)[:SR // 60]; ac /= ac[0] + 1e-9
        k = SR // 450 + int(ac[SR // 450:SR // 70].argmax())
        if ac[k] > .5: out.append(SR / k)
    return out
name = lambda key: (lambda h: f'items/{h[:2]}/{h}.mp3')(hashlib.sha256(key.encode()).hexdigest()[:16])
beats = lambda parts: sum(len(MORA.findall(n)) for n, _ in parts)

# ---------- 几种用法 ----------
WORD, TALK = 5.6, 7.1 # 批量配的：单念一个词、一句话，光说话每秒几拍。算上前后留白，句子约 6.3 拍，跟现有对话一样
def tell(where, ja, fixed, bad):
    for x in fixed: print(f'　照 kana 改了　{where}　{ja}　{x}')
    for x in bad: print(f'　还是对不上　{where}　{ja}　{x}')
def lines(a):
    xs = read(a.file); had = {}
    if not a.all:
        for f in glob.glob(f'{APP}/site/content/[0-9]*.json') + glob.glob(f'{APP}/../content/[0-9]*.json'):
            for c in read(f)['clips']:
                for l in c['lines']: had.setdefault(l['ja'], l.get('recording'))
    speak([x for x in xs if not had.get(x['ja'])], a); print('对话里有、没配的', sum(bool(had.get(x['ja'])) for x in xs))
def speak(xs, a):
    """一句一条。x：{ja, kana, voice, slow?, tone?, speed?, pitch?, file?}"""
    seen = {}; n = collections.Counter(); stat = collections.defaultdict(list)
    for i, x in enumerate(xs):
        ja = x['ja']; v = ALIAS.get(x['voice'], x['voice']); out = x.get('file') or name('course/' + ja); path = os.path.join(a.out, out)
        if v not in VOICES: sys.exit(f'没有这个声音：{v}。有：{" ".join([*ALIAS, *VOICES])}')
        if out in seen:
            if moras(seen[out]) != moras(x.get('kana', '')): print(f'　撞名　{ja}：{seen[out]} 和 {x.get("kana")} 是同一个文件名，只配了前一个')
            n['重复'] += 1; continue
        seen[out] = x.get('kana', '')
        if any(map(os.path.exists, (path, f'{APP}/site/audio/{out}'))) and not a.again and not a.look: n['已经有'] += 1; continue
        parts, fixed, bad = plan(ja, x.get('kana'), x.get('slow')); tell(i, ja, fixed, bad); n['照 kana 改'] += bool(fixed); n['对不上'] += bool(bad)
        if a.show: print(v, ja, '|', ' '.join(p + b for p, b in parts))
        if a.look: continue
        w = line(parts, v, pitch=x.get('pitch', 0), tone=x.get('tone', 1.0), pace=(WORD if x.get('slow') else TALK) * x.get('speed', 1)); save(w, path); n['新配'] += 1; stat[v, bool(x.get('slow'))].append((beats(parts) / (len(w) / SR), np.median(pitch_of(w) or [0])))
        if n['新配'] % 50 == 0: print(f'　{i + 1}/{len(xs)}', flush=True)
    print(dict(n)); [print(f'　{v}{"　单个词" if slow else ""}　{len(r)} 句　每秒 {np.median([x[0] for x in r]):.1f} 拍　音高 {np.median([x[1] for x in r]):.0f}Hz') for (v, slow), r in stat.items()]
def course(a):
    """课程：词用「词」；句子男女各半，按字算出来，加了新句子老的也不换人。听差别的两句、一个话题里的示范和能换的词，同一个人"""
    bare = lambda s: re.sub(r'\{([^|{}]+)\|[^{}]+\}', r'\1', s).replace(' ', ''); T = os.path.join(HERE, 'course'); up = {}
    def top(x):
        while up.get(x, x) != x: x = up[x]
        return x
    def tie(x, y): a, b = sorted((top(x), top(y))); up[b] = a
    for g in range(1, 6):
        for l in read(f'{T}/lessons/{g}.json'):
            for h in l.get('hear') or []: tie(bare(h['say']['ja']), bare(h['vs']['ja']))
    words = {w for s in read(f'{T}/words.json')['sets'] for w in s['words']}; plus = opt('speak-course.json', {}); own = {top(k): v for k, v in plus.get('voices', {}).items()}; out = [] if a.again else [*plus.get('also', [])] # --again 只重配单子上的
    for x in read(a.file):
        if x.get('word') or x['who'] in words: out.append({**x, 'voice': '词', 'slow': True}); continue
        k = top(x['ja']) if re.match(r'\d', x['who']) or x['who'].endswith('的例句') else x['who']
        out.append({**x, 'voice': '男' if int(hashlib.sha256(k.encode()).hexdigest()[:8], 16) % 2 else '女', **own.get(k, {})})
    speak(out, a)
def talk(a):
    """话题：who 写「dinner」的是本人，写「dinner/them」的是对方。没给对方定声音的话题先停下，不替他挑"""
    CAST = opt('speak-cast.json', {}); them = CAST['talk']; xs = read(a.file); miss = {x['who'] for x in xs if '/' in x['who'] and x['who'].split('/')[0] not in them}
    if miss: sys.exit(f'没写对方用谁的声音：{" ".join(sorted(miss))}。写进 speak-cast.json 的 talk')
    speak([{**x, 'voice': '词', 'slow': True} if x['ja'] in them['word'] else {**x, **them[x['who'].split('/')[0]]} if '/' in x['who'] else {**x, 'voice': CAST['王']['voice']} for x in xs], a)
def wobble(key, by=.03): return 1 + by * (int(hashlib.sha256(key.encode()).hexdigest()[:4], 16) / 32768 - 1)
def turn(prev, l, me):
    """两句之间真正安静多久。接得快的不到半秒，要想一下的、手上有动作的长一点"""
    ja, was = l['ja'], prev['ja']
    if l.get('gap'): return 1.6
    if ja.startswith('…'): return 1.15
    if was.endswith('…') or was.endswith('……。'): return .85
    if re.match(r'(うーん|んー|えっと|えーと|えー、)', ja): return .75
    if prev['speaker'] == l['speaker']: return .6
    if re.match(r'(え[、？っ]|あ[、っ]|お[、ー]|はい|うん|いえ|いや|もちろん|本当|ですよね|オッケー|へえ|わあ|うわ)', ja) or len(was) < 9: return .48
    return .56 + (.1 if len(was) > 45 else 0) + (.06 if me else 0)
def long(a):
    CAST = opt('speak-cast.json', {}); out = read(a.cut) if os.path.exists(a.cut) else {}
    for x in read(a.file):
        if not x.get('lines') or (a.ids and x['id'] not in a.ids): continue
        who = {'王': CAST['王'], **CAST['long'].get(x['id'], {})}; miss = {l['speaker'] for l in x['lines']} - set(who)
        if miss: print(f'　{x["id"]} 没写谁的声音：{miss}。写进 speak-cast.json'); continue
        file = os.path.join(a.out, f'long/{x["id"]}.mp3'); sign = hashlib.sha256(json.dumps([[l['ja'], l.get('kana'), who[l['speaker']], bool(l.get('gap'))] for l in x['lines']], ensure_ascii=False).encode()).hexdigest()[:16]
        if out.get(x['id'], {}).get('of') == sign and 'recordings' in out[x['id']] and os.path.exists(file) and not a.again: continue
        track, starts, t, stat, recs = [], [], 0.0, collections.defaultdict(list), []; prev = None; gaps = []
        for i, l in enumerate(x['lines']):
            w = who[l['speaker']]; parts, fixed, bad = plan(l['ja'], l['kana']); tell(f'{x["id"]}/{i}', l['ja'], fixed, bad)
            y = line(parts, w['voice'], w.get('speed', 1) * wobble(x['id'] + l['ja']) * (1.03 if beats(parts) > 40 and not l['isMe'] else 1), w.get('pitch', 0), w.get('tone', 1), w.get('tempo', 1))
            rec = name(f'long/{x["id"]}/{l["speaker"]}/{l["ja"]}'); save(y, os.path.join(a.out, rec)); recs.append(rec)
            f0 = pitch_of(y); stat[l['speaker']].append((beats(parts), len(y) / SR, np.median(f0) if len(f0) > 8 else np.nan))
            g = 0 if prev is None else turn(prev, l, l['isMe']) * wobble(l['ja'] + str(i), .08); g and gaps.append(g)
            # 句子前后自带 HEAD、TAIL 的空白，补到想要的长短；起点放在两句中间，离上一句的尾巴至少 BEFORE
            g = max(g, BEFORE + AFTER) if g else 0; pad = max(0, g - HEAD - TAIL); track.append(np.zeros(int(round(pad * SR)), np.float32)); t += len(track[-1]) / SR
            starts.append(round(max(0, t + HEAD - AFTER), 3) if g else 0); track.append(y); t += len(y) / SR; prev = l
        track.append(np.zeros(int(.2 * SR), np.float32)); t += .2; save(np.concatenate(track), file, '64k')
        out[x['id']] = {'of': sign, 'path': f'long/{x["id"]}.mp3', 'starts': starts, 'sec': round(t, 1), 'recordings': recs}
        os.makedirs(os.path.dirname(a.cut), exist_ok=True)
        json.dump(out, open(a.cut + '.tmp', 'w', encoding='utf-8'), ensure_ascii=False, indent=1); os.replace(a.cut + '.tmp', a.cut)
        print(f'{x["id"]} {x["title"]} {t:.1f} 秒　整段每秒 {sum(r[0] for v in stat.values() for r in v) / t:.2f} 拍　句间 {min(gaps):.2f}–{max(gaps):.2f}　' + '　'.join(f'{k}（{who[k]["voice"]}）{sum(r[0] for r in v) / sum(r[1] for r in v):.1f} 拍 {np.nanmedian([r[2] for r in v]):.0f}Hz' for k, v in stat.items()), flush=True)
def check(a):
    n = collections.Counter()
    for x in read(a.file):
        for i, l in enumerate(x['lines'] if 'lines' in x else [x]):
            parts, fixed, bad = plan(l['ja'], l.get('kana'), l.get('slow')); tell(f'{x["id"]}/{i}' if 'id' in x else '', l['ja'], fixed, bad); n['句'] += 1; n['照 kana 改'] += bool(fixed); n['对不上'] += bool(bad)
            if a.show: print(x.get('id', ''), i, l['ja'], '|', ' '.join(p + b for p, b in parts))
    print(dict(n))
if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__.split('\n')[0]); p.add_argument('do', choices=['lines', 'long', 'course', 'talk', 'check']); p.add_argument('file'); p.add_argument('ids', nargs='*')
    p.add_argument('--out', default=os.path.join(APP, '../audio')); p.add_argument('--cut', default=f'{WORK}/long-cut.json'); p.add_argument('--again', action='store_true'); p.add_argument('--all', action='store_true'); p.add_argument('--show', action='store_true', help='把每句的读法也打出来'); p.add_argument('--look', action='store_true', help='lines、course、talk 用：只对读音，不出声')
    a = p.parse_args(); a.out = os.path.abspath(a.out); a.cut = os.path.abspath(a.cut); {'lines': lines, 'long': long, 'course': course, 'talk': talk, 'check': check}[a.do](a)
