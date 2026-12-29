// 【系统：答题】先读 docs/系统.md。
/**
 * 一组题从头走到尾。单词、句子、复习共用，题和记分都由上面传进来（types.ts 的 RunProps）。
 * 停在哪都算数：答一道记一道。中途退出、切出去、整页没了，手上那道答过的也记得上。
 */
import { useEffect, useRef, useState } from 'react';
import { preload, readyToSay } from '../audio';
import { Task } from '../ui';
import { Build } from './Build';
import { deal, hush, left as leftOf, returns, step } from './line';
import { shape } from './judge';
import { Over } from './Over';
import { FOOT, type Told } from './parts';
import { Pick } from './Pick';
import { Say } from './Say';
import { useSound } from './sound';
import { GROUP, type Grade, type Q, type RunProps } from './types';
import { quiz as words } from '../copy';
import './quiz.css';

/** 不方便出声：这回打开 App 期间都算，关了就忘 */
let hushed = false;

/** 换下一组：叫了 onMore，等上面换一份 qs 来（换 key 的，整个重来，也行） */
export function Run(p: RunProps) {
  const [now, set] = useState({ qs: p.qs, n: 0 }), [busy, setBusy] = useState(false);
  useEffect(() => { if (busy && p.qs !== now.qs) { set({ qs: p.qs, n: now.n + 1 }); setBusy(false); } }, [busy, p.qs, now]);
  return <Walk key={now.n} {...p} qs={now.qs} busy={busy} onMore={p.onMore && (() => { setBusy(true); p.onMore!(); })} />;
}

/** 手上这道答成了几分。sent：记下来了，不能再改 */
interface Mark { q: Q; g: Grade; days: number; sent: boolean }

function Walk({ title, qs, again, gap, onGrade, onMore, left, kana = true, onClose, busy }: RunProps & { busy: boolean }) {
  const [quiet, setQuiet] = useState(hushed), [round, setRound] = useState(() => deal(qs, quiet)), sound = useSound(), mark = useRef<Mark | null>(null), [sealed, setSealed] = useState(false), told = useRef<Told>({ by: null }).current;
  const slot = round.line[0], q = slot && shape(slot.q, quiet), rest = leftOf(round), save = useRef(onGrade); save.current = onGrade;
  const send = () => { const m = mark.current; if (m && !m.sent) { m.sent = true; save.current(m.q, m.g); } };

  // 切出去、锁屏、整页没了：答过的先记下
  useEffect(() => {
    const away = () => { if (document.hidden && mark.current) { send(); setSealed(true); } };
    document.addEventListener('visibilitychange', away); addEventListener('pagehide', send);
    return () => { document.removeEventListener('visibilitychange', away); removeEventListener('pagehide', send); send(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 缺东西的题出不了，也就没人记它：是传进来的不对，开发的时候说一声
  useEffect(() => { if (import.meta.env.DEV) { const bad = qs.filter((x) => !shape(x, false)); if (bad.length) console.warn('quiz: bad question', bad); } }, [qs]);
  useEffect(() => { document.querySelector('.taskbody')?.scrollTo(0, 0); preload(round.line.slice(0, 5).flatMap(({ q: x }) => [x.hear, x.right, x.ex].flatMap((y) => y?.recording ?? []))); }, [round]);

  /** 第二回起不记分，日子还是头一回定的那个 */
  const grade = (g: Grade): number => {
    if (!slot || !q) return 1;
    const m = mark.current; if (m?.sent) return m.days;
    if (slot.nth > 1) { const days = round.log.find((l) => l.no === slot.no)?.days ?? 1; mark.current = { q, g, days, sent: true }; return days; }
    const days = gap(q, g); mark.current = { q, g, days, sent: false };
    if (g < 3) send();
    return days;
  };
  const next = () => { const m = mark.current; if (!m) return; send(); mark.current = null; setSealed(false); sound.stop(); setRound(step(round, m.g, m.days, again, quiet)); };
  const turn = (on: boolean) => { hushed = on; setQuiet(on); if (on) setRound(hush(round)); };

  const same = slot && { q: q!, sound, kana, nth: slot.nth, more: returns(slot), sealed, onGrade: grade, onNext: next }, key = slot && `${slot.no}/${slot.nth}`;
  return (
    <Task title={title} sub={slot ? words.left(rest) : undefined} along={slot ? { at: round.count - rest + 1, of: round.count, label: words.left(rest) } : undefined} onClose={() => { send(); onClose(); }} foot={FOOT}>
      {/* iPhone 只让点过一次的页面自己开口念：有要靠手机念的，点哪一下都先叫醒它 */}
      <div className="qz" onClickCapture={() => { if (qs.some((x) => !(x.hear ?? x.right).recording)) readyToSay(); }}>
        {!same ? <Over log={round.log} left={left ?? Math.max(0, qs.length - GROUP)} sound={sound} kana={kana} busy={busy} onMore={onMore} onLeave={onClose} />
          : same.q.form === 'pick' ? <Pick key={key} {...same} told={told} />
          : same.q.form === 'build' ? <Build key={key} {...same} told={told} onLoud={slot.q.form === 'say' ? () => turn(false) : undefined} />
          : <Say key={key} {...same} gap={(g) => gap(same.q, g)} onQuiet={() => turn(true)} />}
      </div>
    </Task>
  );
}
