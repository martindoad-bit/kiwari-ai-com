"""【系统：听力】VOICEVOX 怎么念：读音、音调、合成、响度。给 voice_pieces.py、book/voice.py 用，自己不跑。2027-01-02 从波波岛日语的 app/tools/speak.py 分出来，两边各改各的。
要一个「声音库」文件夹（环境变量 SPEAK_VV，默认 /home/claude/vv），里面是：
  py/                      python 虚拟环境：pip install voicevox_core（0.16 的 whl，VOICEVOX 官网的 GitHub 发布页）pyopenjtalk numpy
  voicevox_onnxruntime*/   同一页的 onnxruntime
  vvm/vvms/编号.vvm         声音文件，要哪几个看 voices.json。git 仓库 VOICEVOX/voicevox_vvm，只检出要用的
读音怎么定：先看 speak-read.json（按原文换成好念的字，或者直接写读法），再让引擎分析，再跟 kana 逐拍对。对不上的照 kana 改过来，音调留着原来的，会列出来。
读法的写法：〈オカエリナサ'イ〉，片假名一拍一个，' 是降在哪一拍后面，/ 分词组，、停一下。"""
import functools, glob, hashlib, json, os, re, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VV = os.environ.get('SPEAK_VV', '/home/claude/vv'); WORK = os.environ.get('SPEAK_WORK', '/tmp/speak')
SR = 24000
# 名字: (.vvm, 声音编号, 男女, 音高加减, 快慢, 起伏)。都写在 voices.json；下面几个是老稿用过的，新稿不用：青山龍星、No.7 商用要另外打招呼
def _voices():
    new = {k: (v['vvm'], v['id'], 'm' if v['sex'] == '男' else 'f', v.get('pitch', 0), 1.0, 1.0) for k, v in json.load(open(os.path.join(HERE, 'voices.json'), encoding='utf-8')).items()}
    return {'青山': (15, 13, 'm', 0, 1.0, 1.0), '青山喜': (15, 83, 'm', 0, 1.0, 1.0), 'No7': (6, 29, 'f', 0, 1.0, 1.0), 'No7播': (6, 30, 'f', 0, 1.0, 1.0), 'No7读': (6, 31, 'f', 0, 1.0, 1.0), **new}
VOICES = _voices()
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
def teru(ns):
    """〜てる：引擎一律降在「テ」后面（オキテ'ル），东京话跟 〜ている 一样降（オ'キテル、シッテル）。照 〜ている 再问一遍引擎，把降在哪儿搬过来"""
    for k, n in enumerate(ns[1:], 1):
        if n['orig'] not in ('てる', 'でる') or n['pos'] != '動詞' or n['chain_flag'] != 1: continue
        a = k - 1
        while a and ns[a]['chain_flag'] == 1: a -= 1
        b = k + 1
        while b < len(ns) and ns[b]['chain_flag'] == 1: b += 1
        head = ''.join(x['string'] for x in ns[a:k]); alt = _front().run_frontend(head + n['string'][0] + 'い' + n['string'][1:] + ''.join(x['string'] for x in ns[k + 1:b])); at = sum(x['mora_size'] for x in ns[a:k]) + 1
        if alt and alt[0]['string'] == ns[a]['string']: acc = alt[0]['acc']; ns[a]['acc'] = acc - 1 if acc > at else acc
def analyse(text):
    """一截原文 → [{m: 几拍, acc: 降在第几拍（0 不降）, q: 上扬, p: 后面停}]"""
    out = []; new = True; nodes = [dict(n) for n in _front().run_frontend(text)]; teru(nodes)
    for n in nodes:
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
beats = lambda parts: sum(len(MORA.findall(n)) for n, _ in parts)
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
