"""对方是男声还是女声 → src/world/voices.json。头像照它配，免得女声配了男的脸。重配过录音就再跑一次（要 ffmpeg、numpy，两三分钟）。
先用 docs/音高.csv（段落、对方音高）；一段里有几个人说话的、表里没有的，拿台词录音估。165Hz 以上当女声：两堆中间空着一大截，不会分错。
写法：{"1.1": "fmmf"} 第几个字就是第几段；一段里几个人的单独写 {"1.1-11/店员 A": "f"}。- 是没有这一段，? 是估不出来。"""
import csv, glob, json, os, subprocess
from concurrent.futures import ThreadPoolExecutor
import numpy as np

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
known = {r['段落']: float(r['对方音高Hz']) for r in csv.DictReader(open(f'{R}/docs/音高.csv', encoding='utf-8-sig')) if r['对方音高Hz']}

def pitch(files):
    out = []
    for f in files[:4]:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{R}/site/audio/{f}', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout
        x = np.frombuffer(raw, np.float32)
        for i in range(0, len(x) - 1024, 512):
            w = x[i:i + 1024]
            if np.sqrt((w ** 2).mean()) < .02: continue
            ac = np.fft.irfft(abs(np.fft.rfft((w - w.mean()) * np.hanning(1024), 4096)) ** 2)[:400]; ac /= ac[0] + 1e-9
            lo, hi = 16000 // 380, 16000 // 75; k = lo + int(ac[lo:hi].argmax())
            if ac[k] > .5: out.append(16000 / k)
    return float(np.median(out)) if len(out) > 8 else None
sex = lambda hz: '?' if hz is None else 'f' if hz >= 165 else 'm'

one, many = {}, []
for f in glob.glob(f'{R}/site/content/[0-9]*.json'):
    for c in json.load(open(f))['clips']:
        who = {}
        for l in c['lines']:
            if not l['isMe']: who.setdefault(l['speaker'], []).append(l['recording'])
        if len(who) == 1 and c['id'] in known: one[c['id']] = sex(known[c['id']])
        else: many += [(c['id'], s if len(who) > 1 else None, fs) for s, fs in who.items()]
out = {}
with ThreadPoolExecutor() as ex:
    for (cid, s, _), hz in zip(many, ex.map(lambda t: pitch(t[2]), many)):
        if s is None: one[cid] = sex(hz)
        else: out[f'{cid}/{s}'] = sex(hz)
for cid, v in one.items():
    u, n = cid.split('-'); n = int(n); s = out.get(u, ''); out[u] = s.ljust(n, '-')[:n - 1] + v + s[n:]
order = lambda k: [int(x) for x in k.split('/')[0].replace('-', '.').split('.')]
json.dump({k: out[k] for k in sorted(out, key=lambda k: (order(k), k))}, open(f'{R}/src/world/voices.json', 'w'), ensure_ascii=False, indent=0)
print(len(one), '段一个人说，', len(out) - len({c.split('-')[0] for c in one}), '个是几个人里的一个；估不出来的', [k for k, v in {**one, **{k: v for k, v in out.items() if '/' in k}}.items() if v == '?'])
