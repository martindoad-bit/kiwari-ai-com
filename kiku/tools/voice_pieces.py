"""【系统：内容】给听力配音，VOICEVOX 念的。用「声音库」里的 python 跑，怎么装写在 speak.py 开头：
  $SPEAK_VV/py/bin/python kiku/tools/voice_pieces.py T11 [T12 …]    没写编号，就是稿里写了 speak、还没有录音的那些
  … --look     只对读音，不出声。念的跟稿里 kana 对不上的都列出来
电话号码这种念法特别的，在那一句加 say，照 speak.py 的〈〉写法。谁用哪个声音写在稿的 speak 里：{"田中": "No7"}，名字看 voices.json。出来的是 audio/编号.mp3，每句的起止写进 data/voice.json。
改了稿重配：换新名字（T11-2.mp3），旧的删掉，名字记进稿的 rec。手机里存着旧录音，同名就会放错。
快慢（光说话，每秒几拍，不算停顿）：1 级 6.0，2 级 6.7，3 级 7.3，再往上 7.8。人平常说话 7 到 8。不靠拖长声音降难度，靠句子短。句和句之间停 0.7 到 0.9 秒。"""
import json, os, re, subprocess, sys
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True; sys.path.insert(0, K + '/tools')
try: import numpy as np, speak as S
except ImportError as x: sys.exit(f'缺 {x.name}：要用声音库里的 python 跑，装法在 kiku/tools/speak.py 开头')
PACE = {1: 6.0, 2: 6.7, 3: 7.3}; load = lambda p: json.load(open(f'{K}/{p}', encoding='utf-8')); quiet = lambda s: np.zeros(int(s * S.SR), np.float32); bare = lambda s: re.sub(r'[\s「」『』（）]', '', s)
see = '--look' in sys.argv; ids = [a for a in sys.argv[1:] if a[:1] != '-'] or [f[:-5] for f in sorted(os.listdir(K + '/script')) if re.fullmatch(r'[A-Z]\d+(-\d\d)?\.json', f) and 'speak' in load('script/' + f) and not os.path.exists(f"{K}/audio/{load('script/' + f).get('rec', f[:-5])}.mp3")]
def save(x, path):
    """比波波岛那边响 5.6 分贝：跟最早那四十篇一样响（-17.7 LUFS），一篇接一篇放的时候不用调音量。最响不过 -1.5dB"""
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(S.SR), '-ac', '1', '-i', '-', '-af', 'volume=5.6dB,alimiter=limit=0.84:level=false', '-c:a', 'libmp3lame', '-b:a', '64k', path], input=(np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes(), check=True)
SLOW = {k: v['slow'] for k, v in load('tools/voices.json').items() if v.get('slow')}; bad = 0
for pid in ids:
    p = load(f'script/{pid}.json'); track, t, prev, at = [quiet(.3)], .3, None, []
    for i, l in enumerate(p['lines'], 1):
        parts, fixed, odd = S.plan(bare(l.get('say', l['ja'])), bare(l['kana']))
        for x in fixed if see else (): print(pid, i, '照假名改了', l['ja'], x)
        for x in odd: print(pid, i, '对不上', l['ja'], '|', l['kana'], '|', x); bad += 1
        if see: continue
        v = p['speak'][l['who']]; w = S.line(parts, v, pace=PACE.get(p['level'], 7.8) * SLOW.get(v, 1), tempo=.9)
        if prev is not None: g = (.75 if prev == l['who'] else .65) + .1 * (p['level'] == 1) + .25 * l['ja'].startswith('…'); track.append(quiet(g)); t += g
        a = t; track.append(w); t += len(w) / S.SR; at.append([round(a, 2), round(t, 2)]); prev = l['who']
    if see: continue
    old = p.get('rec', pid); new = pid
    if os.path.exists(f'{K}/audio/{old}.mp3'): new = f"{pid}-{int((re.match(re.escape(pid) + r'-(\d+)$', old) or [0, 1])[1]) + 1}"
    save(np.concatenate([*track, quiet(.4)]), f'{K}/audio/{new}.mp3')
    if new != pid: p['rec'] = new; json.dump(p, open(f'{K}/script/{pid}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1); os.remove(f'{K}/audio/{old}.mp3')
    d = load('data/voice.json'); d[pid] = at; json.dump(d, open(f'{K}/data/voice.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(pid, p['name'], f'{t:.0f} 秒', new + '.mp3', flush=True)
print(f'对不上 {bad} 句' if bad else '读音都对得上')
