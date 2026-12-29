// 【系统：答题】先读 docs/系统.md。
/**
 * 一组题从头走到尾。单词、句子、复习共用，题和记分都由上面传进来（types.ts 的 RunProps）。
 * 停在哪都算数：答一道记一道。中途退出、切出去、整页没了，手上那道答过的也记得上。
 */
import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { preload, readyToSay } from '../audio';
import { IconBtn, Task } from '../ui';
import { Build } from './Build';
import { deal, fixed, hush, left as leftOf, past, returns, step } from './line';
import { shape } from './judge';
import { Over } from './Over';
import { FOOT, type Told } from './parts';
import { Pick } from './Pick';
import { useQuiet } from './quiet';
import { Say } from './Say';
import { useSound } from './sound';
import { GROUP, type Grade, type Q, type RunProps } from './types';
import { quiz as words } from '../copy';
import './quiz.css';

/** 换下一组：叫了 onMore，等上面换一份 qs 来（换 key 的，整个重来，也行） */
export function Run(p: RunProps) {
  const [now, set] = useState({ qs: p.qs, n: 0 }), [busy, setBusy] = useState(false);
  useEffect(() => { if (busy && p.qs !== now.qs) { set({ qs: p.qs, n: now.n + 1 }); setBusy(false); } }, [busy, p.qs, now]);
  return <Walk key={now.n} {...p} qs={now.qs} busy={busy} onMore={p.onMore && (() => { setBusy(true); p.onMore!(); })} />;
}

/** 手上这道答成了几分。sent：记下来了，不能再改 */
interface Mark { q: Q; g: Grade; days: number; sent: boolean }

function Walk({ title, qs, again, gap, onGrade, onMore, left, missed, kana = true, onClose, busy }: RunProps & { busy: boolean }) {
  const [quiet, turnQuiet] = useQuiet(), [round, setRound] = useState(() => deal(qs, quiet)), sound = useSound(), mark = useRef<Mark | null>(null), [sealed, setSealed] = useState(false), told = useRef<Told>({ by: null }).current;
  /** 答案已经出来了的这道：再点「不方便出声」也不换样子，不然是看着答案再答一遍 */
  const [held, setHeld] = useState<Q | null>(null), slot = round.line[0], q = slot && (held ?? shape(slot.q, quiet)), rest = leftOf(round), save = useRef(onGrade); save.current = onGrade;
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

  /** 第二回起不记分，日子还是头一回定的那个。给出去的是写在屏幕上的：还没定的是 null，不写 */
  const grade = (g: Grade): number | null => {
    if (!slot || !q) return null;
    setHeld(q); const shown = (x: Grade, days: number) => (fixed(round, x) ? days : null);
    const m = mark.current; if (m?.sent) return shown(m.g, m.days);
    if (slot.nth > 1) { const days = round.log.find((l) => l.no === slot.no)?.days ?? 1; mark.current = { q, g, days, sent: true }; return shown(g, days); }
    const days = gap(q, g); mark.current = { q, g, days, sent: false };
    if (g === 1) send();
    return shown(g, days);
  };
  const next = () => { const m = mark.current; if (!m) return; send(); mark.current = null; setSealed(false); setHeld(null); sound.stop(); setRound(step(round, m.g, m.days, again, quiet)); };
  /** 「不方便出声」点一下换过来。点上了，要开口说、又改不成拼的选的几道拿掉 */
  const turn = () => { if (!quiet) setRound(hush(round, !!held)); turnQuiet(); };

  const same = slot && { q: q!, sound, kana, quiet, nth: slot.nth, more: returns(slot), sealed, onGrade: grade, onNext: next }, key = slot && `${slot.no}/${slot.nth}`, /** 本来是要说的，改成了拼、选：题面上多一行，点了变回去 */ loud = slot?.q.form === 'say' ? turn : undefined;
  return (
    <Task title={title} sub={slot ? words.left(rest) : undefined} along={slot ? { at: past(round) + 1, of: round.count, label: words.left(rest) } : undefined} onClose={() => { send(); onClose(); }} foot={FOOT}
      right={slot ? <IconBtn up label={quiet ? words.loud : words.quiet} onClick={turn}>{quiet ? <VolumeX size={20} /> : <Volume2 size={20} />}</IconBtn> : undefined}>
      {/* iPhone 只让点过一次的页面自己开口念：有要靠手机念的，点哪一下都先叫醒它 */}
      <div className="qz" onClickCapture={() => { if (qs.some((x) => !(x.hear ?? x.right).recording)) readyToSay(); }}>
        {!same ? <Over quiet={quiet} log={round.log} missed={missed} left={left ?? Math.max(0, qs.length - GROUP)} sound={sound} kana={kana} busy={busy} onMore={onMore} onLeave={onClose} />
          : same.q.form === 'pick' ? <Pick key={key} {...same} told={told} onLoud={loud} />
          : same.q.form === 'build' ? <Build key={key} {...same} told={told} onLoud={loud} />
          : <Say key={key} {...same} gap={(g) => gap(same.q, g)} onQuiet={turn} onOpen={() => setHeld(same.q)} />}
      </div>
    </Task>
  );
}
