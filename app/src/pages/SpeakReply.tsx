/**
 * 听后回答 /speak/reply：一轮八句，都是他拨的那一档（steps/reply.ts 挑的）。每句先看场合，听对方说，他答，再听示范，自己判说没说出来。
 * 没说出来的隔几句再来，也记进复习；做到一半走了，回来接着剩下的几句。做完能说太难、太简单，下一轮挪一档。
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useCanSay } from '../audio';
import { common, quiz, reply, review, speak } from '../copy';
import { dayNo } from '../engine/day';
import type { Step } from '../grade';
import { deck } from '../play/deck';
import { QuietBtn, useQuiet } from '../quiz';
import { askKey, lost as remember } from '../review';
import { missedBefore, placeOf } from '../review/cards';
import { back } from '../router';
import { PaceBtn } from '../steps/Bits';
import { End, EndFoot, type Left } from '../steps/End';
import { cx } from '../steps/practice';
import { stepFor } from '../steps/reply';
import { Fine, Foot, noted, Path, secsFor, Where } from '../steps/Trip';
import { BACK, bringBack } from '../steps/walk';
import { getLearn, keep, update, useLearn } from '../store';
import { useSpend } from '../time';
import { Btn, Failed, Loading, Task, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { nameOf } from '../world';
import { plain } from '../world/cast';
import { GradeShift } from './SpeakGrade';
import { keepRound, roundLeft, type Round } from './SpeakHalf';
import { fromOf, lookSecs, type Turn } from './SpeakKit';
import { bring, clear, landed, lookAhead, prepare, sluggish, takeRound } from './SpeakNext';
import { AskFoot, Block, Mute, MyTurn, RecordRow, Said, Them, useExchange } from './SpeakTurn';

const { names } = common, title = names.reply;
const close = () => back('/speak');
const today = () => dayNo(Date.now());
/** 每答一句，隔这么久再去取下一轮的（毫秒） */
const AHEAD = 3000;

/** 上次停在半路、还是这一档的，接着；不然新的一轮。再来一组，照那时候拨的档 */
export default function Replies() {
  const can = useCanSay(), start = (): { n: number; step: Step; from: Round | null } => { const step = stepFor(getLearn()); return { n: 0, step, from: roundLeft(step, today()) }; };
  const [now, setNow] = useState(start), [got, setGot] = useState<{ n: number; xs: Turn[] | null } | null>(null), xs = now.from ? now.from.list : got?.n === now.n ? got.xs : undefined;
  useEffect(() => {
    if (now.from) return; let on = true; const put = (ys: Turn[] | null) => { if (on) setGot({ n: now.n, xs: ys }); };
    takeRound(now.step, can).then(put, () => put(null)); return () => { on = false; };
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  const again = () => setNow({ n: now.n + 1, step: stepFor(getLearn()), from: null });
  if (!xs) return <Task title={title} closeIcon="back" onClose={close}>{xs === null ? <Failed text={navigator.onLine ? undefined : speak.off} retry={again} /> : <Loading />}</Task>;
  return <Walk key={now.n} from={now.from ?? { day: today(), step: now.step, list: xs, at: 0, log: [], good: [] }} onAgain={again} />;
}

function Walk({ from, onAgain }: { from: Round; onAgain(): void }) {
  const [r, setR] = useState(from), said = useRef(''), [quiet] = useQuiet(), t = r.list[r.at] as Turn | undefined;
  useSpend(quiet ? 'quiz' : 'say');
  // 对话还放着的，停下：声音底下没法开口
  useEffect(() => { deck.pause(); }, []);
  // 眼前这句的先取，再是后面两句的
  useEffect(() => { if (t) bring(r.list.slice(r.at, r.at + 3).flatMap((x) => [x.them.recording!, x.p.recording!])); }, [r]); // eslint-disable-line react-hooks/exhaustive-deps
  // 写在 bring 后面：先要了，才等得到
  const hold = useHold(quiet ? undefined : t?.them.recording);
  // 做到一半了，趁他想、趁他说，把下一轮要的内容取来：先让眼前几句的录音走
  useEffect(() => { if (!t || r.at < 2) return; const x = setTimeout(() => void lookAhead(r.step), AHEAD); return () => clearTimeout(x); }, [r]); // eslint-disable-line react-hooks/exhaustive-deps
  /** null：在心里说的，不问他说出来没有，也不记 */
  const done = (ok: boolean | null) => {
    const me = t!, l = getLearn(), met = r.log.some((x) => x.id === me.key), log = [...r.log, { id: me.key, ok }], last = new Map(log.map((x) => [x.id, x.ok]));
    // 以前哪天没说出来的就是这一句，今天头一回就说出来了：做完写出来
    const better = ok && !met && missedBefore(l, me.key, placeOf(l, me.key, { kind: 'say' }), 'say', today());
    const list = ok !== false || log.filter((x) => x.id === me.key && x.ok === false).length > BACK ? r.list : bringBack(r.list, r.at, () => me, (x) => x.key, (id) => last.get(id) === true);
    if (ok !== null) noted(me.key, { ok, how: 'self', kind: 'say', ja: me.p.ja });
    const next: Round = { ...r, day: today(), list, log, at: r.at + 1, good: better ? [...r.good, me.key] : r.good }; setR(next); keepRound(next.at < list.length ? next : null);
  };
  /** 没听懂对方那句的，跟听对话时按的一样，进复习 */
  const lost = () => { const at = fromOf(t!.from); if ('ask' in at) noted(askKey(at.ask), { ok: false, how: 'pick', kind: 'hear', v: at.v }); else { update((l) => remember(l, at.clip, at.line, Date.now(), t!.them)); keep(); } };
  if (t) return (
    <Task title={title} sub={quiz.left(r.list.length - r.at)} closeIcon="back" onClose={close} right={<PaceBtn />} foot={<div id="wk-foot" />}>
      <Path n={r.list.length} at={r.at} grave={plain(t.unit)} hold={hold} />
      <One key={r.at} t={t} hold={hold} said={said} onLost={lost} onDone={done} />
    </Task>
  );
  const by = new Map(r.list.map((x) => [x.key, x])), row = (id: string): Left => ({ p: by.get(id)!.p, me: true }), missed = [...new Set(r.log.flatMap((x) => (x.ok === false ? [x.id] : [])))];
  const lists = [{ title: review.better.say, xs: r.good.map(row) }, { title: review.weak.say, xs: missed.map(row) }];
  return (
    <Task title={title} closeIcon="back" onClose={close} foot={<EndFoot onAgain={onAgain} onLeave={close} />}>
      <Ready>{(bare) => <End title={missed.length ? review.done : r.log.every((x) => x.ok !== null) ? review.allRight.say : review.done} under={<GradeShift step={r.step} />} lists={lists}>{bare ? null : <Fine unit={r.list[0].unit} few />}</End>}</Ready>
    </Task>
  );
}

/** 做完了：下一轮照他现在的档先排好。点了太难、太简单，照新的档重排。网慢的，底下的画等下一轮头一句的录音走了再取：bare */
function Ready({ children }: { children(bare: boolean): ReactNode }) {
  const can = useCanSay(), step = stepFor(useLearn()), [hold, setHold] = useState(sluggish);
  useEffect(() => { let on = true; const free = () => { if (on) setHold(false); }; prepare(step, can).then((xs) => landed(xs[0].them.recording!)).then(free, free); return () => { on = false; }; }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className={hold ? 'sk-plain' : undefined} style={{ display: 'contents' }}>{children(hold)}</div>;
}

/** 对方这一句的录音还在路上：画先不取，让它先到 */
function useHold(recording: string | undefined): boolean {
  const [free, setFree] = useState(''), hold = !!recording && free !== recording && !clear(recording);
  useEffect(() => { if (!recording) return; let on = true; void landed(recording).then(() => { if (on) setFree(recording); }); return () => { on = false; }; }, [recording]);
  return hold;
}

function One({ t, hold, said, onLost, onDone }: { t: Turn; hold: boolean; /** 放不出声的缘故，写过哪一样了 */ said: { current: string }; onLost(): void; onDone(ok: boolean | null): void }) {
  const { them, p, more, unit } = t, [quiet, turn] = useQuiet(), x = useExchange({ them, p, look: lookSecs(t.scene), secs: secsFor(p), onLost }), { ear, open } = x, sober = plain(unit);
  // 换了一句，从场合看起：上一句往下翻过的，回到顶上
  const top = useRef<HTMLDivElement>(null); useLayoutEffect(() => { top.current?.closest('.taskbody')?.scrollTo({ top: 0 }); }, []);
  const judge = (ok: boolean | null) => { ear.stop(); onDone(ok); };
  useKeys({ ' ': open ? () => void ear.play('me', p) : x.again, 0: !open && !x.told && x.lost, 9: !open && !x.hinted && x.hint, 1: open && !quiet && (() => judge(false)), 2: open && !quiet && (() => judge(true)), Enter: !open && x.model });
  return (
    <div className={cx('wk say sk', open && 'open')} ref={top} {...x.settle}>
      <Where unit={unit} at={t.at} name={nameOf(unit)} place={t.scene} hold={hold} />
      <div className="wk-in">
        <Them x={x} them={them} who={t.who} />
        {x.mute ? <Mute key={x.mute} why={x.mute} said={said} /> : null}
        {open ? <>
          <Block title={speak.sample} first><Said p={p} on={ear.on('me')} can={ear.can(p)} onPlay={() => void ear.play('me', p)} /></Block>
          {more.length ? <Block title={names.other}>{more.map((y, i) => <Said key={i} p={y} on={ear.on(`more${i}`)} can={ear.can(y)} onPlay={() => void ear.play(`more${i}`, y)} />)}</Block> : null}
          <RecordRow ear={ear} k="me" p={p} />
        </> : <><MyTurn x={x} hint={t.hint} small={reply.hinted} sober={sober || hold} /><QuietBtn on={quiet} turn={turn} /></>}
      </div>
      <Foot>{!open ? <AskFoot x={x} /> : quiet ? <Btn wide kind="primary" data-main onClick={() => judge(null)}>{review.next}</Btn>
        : <><p className="sk-judge"><Zh>{speak.judge}</Zh></p><div className="pair"><Btn onClick={() => judge(false)}>{names.unsaid}</Btn><Btn onClick={() => judge(true)}>{names.saidIt}</Btn></div></>}</Foot>
    </div>
  );
}
