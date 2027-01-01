"""【系统：内容】给书配音，VOICEVOX 念的。用「声音库」里的 python 跑，怎么装写在 app/tools/speak.py 开头（只检出了 kiku/ 的副本，先 git sparse-checkout add app/tools）：
  $SPEAK_VV/py/bin/python kiku/tools/book/voice.py R7 [第几集 …]    配过、稿没改的跳过；中途断了再跑一遍，接着配
  … R7 --look     只对读音，不出声，几秒钟。念的跟假名行对不上的都列出来
先跑过 make_books.py R7，没有 ✗ 再来。出来的是 audio/集的编号.mp3，每句的起止记进 script/books/voice/R7.json。
重配的换新名字（R7-03-2.mp3），旧的删掉：手机里存着旧录音，同名就会放错。
谁用哪个声音写在稿的「人物」里，第一个人是讲故事的人，没写谁说的都由他念。声音的名字看 speak.py 的 VOICES。"""
import json, os, re, sys
K = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); APP = os.path.dirname(K) + '/app/tools'; sys.dont_write_bytecode = True
sys.path[:0] = [K + '/tools', K + '/tools/book', APP]
if not os.path.exists(APP + '/speak.py'): sys.exit('没有 app/tools/speak.py：git sparse-checkout add app/tools')
try: import numpy as np, speak as S
except ImportError as x: sys.exit(f'缺 {x.name}：要用声音库里的 python 跑，装法在 app/tools/speak.py 开头')
import make_books as M, suji
if not os.path.isdir(S.VV): sys.exit(f'没有声音库 {S.VV}：装好以后设环境变量 SPEAK_VV，装法在 app/tools/speak.py 开头')
PACE = {'青山': 5.7, 'リツ': 6.0, 'WhiteCUL': 6.0}  # 每秒几拍，没写的 5.8。叙述再慢一点；难度 1 的书整本都慢
args = [a for a in sys.argv[1:] if a[:1] != '-']; see = '--look' in sys.argv
if not args: sys.exit(__doc__)
b, bad = M.parse(f'{M.SRC}{args[0]}.md'); only = {int(x) for x in args[1:]}; f = f"{M.SRC}voice/{b['id']}.json"; had = M.load(f) if os.path.exists(f) else {}; wrong = 0
V = {c['name']: c['voice'] for c in b['cast']}; slow = b.get('难度') == '1'; who = lambda l: l.get('who') or l.get('voice') or ''
bad += [f'没有这个声音：{v}。有 {" ".join(S.VOICES)}' for v in sorted(set(V.values()) - set(S.VOICES))] + [f"人物里没登记：{w}" for w in sorted({who(l) for e in b['eps'] for l in e['lines']} - {'', *V})]
if bad: sys.exit('\n'.join(bad))
quiet = lambda s: np.zeros(int(s * S.SR), np.float32); comma = lambda s: re.sub(r'(?<![？！])　', '、', s)  # 小票里用空格隔开的，停一下
for e in b['eps']:
    of = M.sign(b, e); old = had.get(e['id']); rec = old and old.get('rec', e['id'])
    if only and e['ep'] not in only or not see and old and old['of'] == of and os.path.exists(f'{K}/audio/{rec}.mp3'): continue
    track, t, prev, at = [quiet(.3)], .3, None, []
    for i, l in enumerate(e['lines'], 1):
        say = suji.say(re.sub(r'[\s「」『』（）]', '', comma(l['kana']))); txt = re.sub(r'[\s「」『』（）]', '', comma(l['ja']))
        try: parts, fixed, odd = S.plan(txt, say)
        except Exception as x: sys.exit(f"{e['id']} 第 {i} 句念不了：{txt} ／ {say}：{x!r}")
        if see and fixed: print(e['id'], i, '照假名改了', txt, '|', *fixed)
        for x in odd: print(e['id'], i, '对不上', txt, '|', say, '|', x); wrong += 1
        if see: continue
        v = V.get(who(l), b['cast'][0]['voice']); y = S.line(parts, v, pace=PACE.get(v, 5.8) - .2 * (not who(l)) - .2 * slow, tempo=.8 if slow else .9)
        if prev is not None: g = (.65 if prev == who(l) else .8) + .1 * slow; track.append(quiet(g)); t += g
        a = t; track.append(y); t += len(y) / S.SR; at.append([round(a, 2), round(t, 2)]); prev = who(l)
    if see: continue
    new = e['id'] if not old else f"{e['id']}-{int((re.match(re.escape(e['id']) + r'-(\d+)$', rec) or [0, 1])[1]) + 1}"
    S.save(np.concatenate([*track, quiet(.4)]), f'{K}/audio/{new}.mp3', '64k' if slow else '48k')
    had[e['id']] = dict(**({'rec': new} if old else {}), sec=round(t + .4), of=of, at=at)
    M.save_voice(f, b, had)
    if old and os.path.exists(f'{K}/audio/{rec}.mp3'): os.remove(f'{K}/audio/{rec}.mp3')
    print(e['id'], f'{t:.0f} 秒', new + '.mp3', flush=True)
print(f'对不上 {wrong} 句' if wrong else '读音都对得上', '' if see else '。再跑 python3 kiku/tools/make_books.py')
