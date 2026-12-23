"""做嘈杂段落的人声背景：先做 crowd.mp3（底稿，App 不用），再调响度得到 App 用的 crowd-9.mp3 和 crowd-6.mp3。
App 不会用到这个脚本，只在要重做素材时跑。

用法：python3 -I src/audio/make-crowd.py
做法：从 site/audio/items 挑 72 条不同人说的话，切成 0.35–0.8 秒的碎片打乱，8 层错开叠在一个首尾相接的 30 秒圆环上，
低通 2.5kHz，加一点混响。所有处理都在圆环上做，所以循环处接得上。最后把 RMS 定在比说话低 14 dB。
"""
import glob, json, os, random, subprocess
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AUDIO, OUT = f'{ROOT}/site/audio/', f'{ROOT}/src/audio/crowd.mp3'
SR, SECONDS, LAYERS, PICK = 24000, 30, 8, 72
SPEECH_RMS = -23.4   # 整段录音里有声部分的 RMS 中位数（ffmpeg silenceremove + astats，抽 120 段，dBFS）
BELOW = 14
N = SR * SECONDS
rnd = random.Random(14); rng = np.random.default_rng(14)

def decode(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
rms = lambda x: float(np.sqrt(np.mean(x * x) + 1e-15))

# 每个小节最多挑两条，都是对方说的，不用学习者自己那个声音
pool = []
for f in sorted(glob.glob(f'{ROOT}/site/content/*.json')):
    u = json.load(open(f))
    if not isinstance(u, dict): continue
    ls = sorted({l['recording'] for c in u.get('clips', []) for l in c['lines'] if not l['isMe'] and len(l['ja']) > 12})
    pool += rnd.sample(ls, min(2, len(ls)))
pieces = []
for p in rnd.sample(pool, PICK):
    x = decode(AUDIO + p); at = 0
    while at < len(x):
        n = int(SR * rnd.uniform(.35, .8)); s = x[at:at + n].copy(); at += n
        if len(s) < SR * .25 or rms(s) < .01: continue
        k = int(SR * .04); s[:k] *= np.linspace(0, 1, k); s[-k:] *= np.linspace(1, 0, k)
        pieces.append(s / rms(s))
rnd.shuffle(pieces)

mix = np.zeros(N)
for layer in range(LAYERS):
    at = int(SR * rnd.uniform(0, 1)); end = at + N; gain = rnd.uniform(.6, 1)
    while at < end:
        s = pieces[rnd.randrange(len(pieces))]
        mix[np.arange(at, at + len(s)) % N] += s * gain * rnd.uniform(.7, 1.1)
        at += len(s) + int(SR * rnd.uniform(-.08, .18))

# 圆环上的混响：0.5 秒衰减的噪声；直达声少一点，听起来远
ir = np.zeros(N); k = int(SR * .5); ir[:k] = rng.standard_normal(k) * np.exp(-np.arange(k) / (SR * .11)); ir /= np.sqrt(np.sum(ir ** 2))
F = np.fft.rfft; f = np.fft.rfftfreq(N, 1 / SR)
wet = np.fft.irfft(F(mix) * F(ir), N)
y = mix * .45 + wet * .9
# 低通 2.5kHz（4 阶）、去掉 120Hz 以下
H = 1 / np.sqrt(1 + (f / 2500) ** 8) * (1 / np.sqrt(1 + (120 / np.maximum(f, 1)) ** 4))
y = np.fft.irfft(F(y) * H, N)
# 压平起伏，免得突然冒出一声
env = np.sqrt(np.fft.irfft(F(y * y) * np.exp(-(f / 1.2) ** 2), N).clip(1e-9)); y = y / env ** .7
y *= 10 ** ((SPEECH_RMS - BELOW) / 20) / rms(y)
print('loop seam jump', abs(y[0] - y[-1]), 'max step', np.abs(np.diff(y)).max(), 'peak dBFS', 20 * np.log10(np.abs(y).max()))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', OUT], input=y.astype(np.float32).tobytes(), check=True)

# App 用的两份：iPhone 改不了音量，所以响度做在文件里。基础到进阶比对话轻 9 dB，实战轻 6 dB（LUFS，对 123 段嘈杂对话的中位数）
for name, gain in (('crowd-9', 5.7), ('crowd-6', 9.4)):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', OUT, '-af', f'volume={gain}dB', '-ac', '1', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', OUT.replace('crowd.mp3', name + '.mp3')], check=True)
