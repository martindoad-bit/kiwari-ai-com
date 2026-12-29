// 【系统：页·句子】先读 docs/系统.md。
/**
 * 学新句子 /lines/learn。一句一句看，五句看完就考（每句两样，走【答题】），考完接着看下五句。
 * 对方说的：先给场合，放声音，字盖着；放完一遍，日文、中文自己出来。他说的：一上来就都给，跟着听。
 * 今天的学够了再进来（?more=1），是他自己加学的，不算今天的份额，没学完的下次接着那几句；?from=17 只从那一组里出。随时能走，回来接着（group.tsx）；叉、「结束练习」，从哪来回哪去。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { preload } from '../audio';
import { common, quiz, sentences as words } from '../copy';
import { daysOf, mark } from '../memory';
import { cx, Empty } from '../pages/ca-kit';
import { isQuiet, Mute, QuietBtn, Run, today, useQuiet, useSound, type Sound } from '../quiz';
import { back, usePath } from '../router';
import { PaceBtn, Wave } from '../steps/Bits';
import { getMem, useLearn, useMem } from '../store';
import { useSpend } from '../time';
import { Btn, Ja, Pix, Task, Zh, type Along } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { again, type Line, type Phrases } from '.';
import { answered, extraFor, finish, leave, open, questions, restOf, resume, unseen, type Group } from './group';
import { SideLine, SlowBtn, useLines } from './parts';

const close = () => back('/lines');

export function LinesLearn() {
  const { all, wait } = useLines();
  return all ? <Walk all={all} /> : <Task title={words.run.learn} onClose={close}>{wait}</Task>;
}

function Walk({ all }: { all: Phrases }) {
  const ask = new URLSearchParams(usePath().split('?')[1] ?? ''), more = ask.get('more') === '1', from = ask.get('from') ?? undefined, mem = useMem(), { kana } = useLearn().prefs, sound = useSound();
  const [g, setG] = useState(() => { const b = getMem(), day = today(); return resume(b, all, day, from) ?? open(b, all, day, more ? extraFor(b, all, day, from).goal : b.set.lines, from); });
  /** 走到哪了，现在的：离开的那一下（Run 收尾才记的最后一题）也要认得 */
  const now = useRef(g), put = (x: Group | null, done?: boolean) => { now.current = x; setG(x); if (x) (done ? finish : leave)(x); };
  useSpend(g ? 'quiz' : null);
  // 这几句的声音先取好，翻过去马上就有
  useEffect(() => { if (g) preload(g.ids.slice(g.at).flatMap((id) => all.lines[id].recording ?? [])); }, [g?.seed]); // eslint-disable-line react-hooks/exhaustive-deps

  const on = !!g && g.at >= g.ids.length;
  /** 这一组要考的。开考那一刻定下来，答着不重算 */
  const qs = useMemo(() => (on ? questions(g!, all) : null), [on, g?.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { const b = getMem(); put(open(b, all, today(), now.current?.goal ?? b.set.lines, now.current?.from)); };
  // 上次刚好考完就关了的：没有要考的了，接着看下几句
  useEffect(() => { if (qs && !qs.length) start(); }, [qs]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!g) return <Task title={words.run.learn} onClose={close}><Empty to="/lines" label={common.back} onGo={close} title>{words.all(Object.keys(all.lines).length)}</Empty></Task>;
  /** 做完那页写「今天还剩几个」：加学的不写，接不接着学随他 */
  const rest = restOf(g.goal, mem, all, today());
  if (on) {
    if (!qs?.length) return <Task title={words.run.learn} onClose={close}>{null}</Task>;
    return <Run key={g.seed} title={words.run.learn} qs={qs} kana={kana} left={rest.more ? 0 : rest.n} onClose={close} onMore={unseen(mem, all, today()).length ? start : undefined}
      gap={(q, x) => daysOf(q.id, x, q.k)} again={(q) => again(q, all, `${g.seed}/${q.k}`) ?? q}
      onGrade={(q, x) => { mark(q.id, x, q.k); const y = answered(now.current!, q); put(y, !questions(y, all).length); }} />;
  }
  const l = all.lines[g.ids[g.at]];
  return <Card key={l.id} l={l} kana={kana ?? true} sound={sound} sub={rest.n ? (rest.more ? quiz.left : quiz.over.left)(rest.n) : undefined} along={{ at: g.at + 1, of: g.ids.length }} onNext={() => put({ ...g, at: g.at + 1 })} />;
}

/** 一句：场合、声音、日文、中文，和学到什么样算会。声音放不出来的、不方便出声的，字先亮着 */
function Card({ l, kana, sound, sub, along, onNext }: { l: Line; kana: boolean; sound: Sound; sub?: string; along: Along; onNext(): void }) {
  const [shown, setShown] = useState(l.side === 'me' || isQuiet()), [failed, setFailed] = useState(false), [quiet, turn] = useQuiet(), can = sound.can(l), mute = can === false || failed, open = shown || mute, settle = useSettle(open);
  const hear = async (auto?: boolean, slow?: boolean) => {
    const x = await sound.play('l', l, { slow, auto }); setFailed(x === 'failed');
    // 断了的不算听过一遍，字先不出来
    if (x !== 'cut') setShown(true);
  };
  useEffect(() => { if (can && !isQuiet()) void hear(true); }, [can]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys({ ' ': () => { if (can) void hear(); } });
  return (
    <div className="sen-task" {...settle}>
      <Task title={words.run.learn} sub={sub} along={{ ...along, label: sub }} onClose={close} right={<PaceBtn />}
        foot={<div className="sen-foot">{open ? <Btn big wide kind="primary" data-main onClick={() => { sound.stop(); onNext(); }}>{common.study.next}</Btn> : <Btn big wide kind="primary" data-main onClick={() => setShown(true)}>{common.study.show}</Btn>}</div>}>
        <div className="box sen-card">
          <SideLine side={l.side} />
          <div className="sen-mid">
            <p className="sen-where"><Zh>{l.where}</Zh></p>
            <div className="sen-slot">{open ? <div className="sen-both"><p className="ja"><Ja p={l} kana={kana} /></p><p className="mean"><Zh>{l.zh}</Zh></p></div> : <Pix name="huahua-listen" size={112} />}</div>
          </div>
          <div className="sen-hear">
            {can ? <button type="button" className={cx('sen-say', sound.on('l') && 'on')} aria-label={common.replay} onClick={() => void hear()}><span className="sen-horn" aria-hidden="true"><Volume2 size={26} /></span><Wave ja={l.ja} on={sound.on('l')} /></button> : null}
            {can && sound.phone(l) ? <small>{common.sound.phone}</small> : null}
            {mute ? <Mute>{failed ? common.sound.failed : common.sound.none}</Mute> : null}
            <div className="sen-links">{can ? <SlowBtn onClick={() => void hear(false, true)} /> : null}<QuietBtn on={quiet} turn={() => { turn(); if (quiet) void hear(); else setShown(true); }} /></div>
          </div>
        </div>
      </Task>
    </div>
  );
}
