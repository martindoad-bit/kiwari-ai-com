/**
 * 口语 /speak：练开口的四级，由易到难，哪级都能直接点。里面三样：/speak/reply 听后回答、/speak/swap 看中文说、/speak/three 连说三句；第四样是和文桑聊（/talk）。
 * 前两样走法一样，在 SpeakRound.tsx；第三样在 SpeakThree.tsx；要算的都在 SpeakKit.ts。
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Badge } from '../ai/parts';
import { useCanSay } from '../audio';
import { getUnit } from '../content';
import { getLesson, getTopics, type Lesson } from '../course';
import { speak } from '../copy';
import { heardClips } from '../engine';
import { dayNo } from '../engine/day';
import { homeOf } from '../play/list';
import { calm } from '../quiet';
import { askKey } from '../review';
import { missedBefore, placeOf } from '../review/cards';
import { answerSay, saysDue } from '../review/words';
import { back } from '../router';
import { replyRound, unitsFor, type Reply } from '../steps/reply';
import { noted } from '../steps/Trip';
import { getLearn } from '../store';
import { getBase, updateBase } from '../store/base';
import { Failed, Link, Loading, Pix, Task, Zh } from '../ui';
import { Missing, Top } from './ca-kit';
import { askedAt, swapsFrom, unsaidBefore } from './SpeakKit';
import { Round, type Turn } from './SpeakRound';
import Three from './SpeakThree';
import './Speak.css';

const { levels } = speak;
/** 一节都没学过的，从头一节拿 ／ 一段都没听过的，和文桑聊便利店结账 */
const FIRST = '1-01', STORE = '1.1';
const learnt = () => { const xs = Object.keys(getBase().lessons); return xs.length ? xs : [FIRST]; };
/** 学过的几节。有几节读不到的，用读到的；一节都没有，才算没读到 */
const lessonsOf = async (more: string[] = []): Promise<Lesson[]> => { const xs = (await Promise.allSettled([...new Set([...learnt(), ...more])].map(getLesson))).flatMap((x) => (x.status === 'fulfilled' ? [x.value] : [])); if (!xs.length) throw new Error('lessons'); return xs; };

export default function Speak({ part }: { /** 地址里 /speak/ 后面那一截；不写是四级那一页 */ part?: string }) {
  return part === undefined ? <Home /> : part === 'reply' ? <Replies /> : part === 'swap' ? <Swaps /> : part === 'three' ? <Three /> : <Missing />;
}

/** 四级一页 */
function Home() {
  // 点了当场就能开口：三级要的内容先读着。读不到不要紧，进去了会再读
  useEffect(() => { for (const f of [() => Promise.all(unitsFor(getLearn()).map(getUnit)), () => lessonsOf(), getTopics]) calm<unknown>(f).catch(() => {}); }, []);
  /** 和文桑聊哪件事：最近听的那件 */
  const [last] = useState(() => { const id = heardClips(getLearn())[0]; return id ? homeOf(id) : STORE; });
  const rows = [{ to: '/speak/reply', icon: 'ting-speak', ...levels.reply }, { to: '/speak/swap', icon: 'notebook', ...levels.swap }, { to: '/speak/three', icon: 'huahua-speak', ...levels.three }, { to: `/talk/${last}`, icon: 'wen-speak', ...levels.talk, ai: true }];
  return (
    <main className="page">
      <Top title={speak.title} to="/" />
      <div className="box sk-levels">{rows.map((x) => <Link key={x.to} className="li" to={x.to}><Pix name={x.icon} size={60} /><span className="grow"><b>{x.name}{'ai' in x ? <Badge /> : null}</b><small><Zh>{x.about}</Zh></small></span><ChevronRight size={20} aria-hidden="true" /></Link>)}</div>
    </main>
  );
}

/** 取一轮。again：再来一轮，没读到的也是再读一次 */
function useRound<T>(get: (seed: string) => Promise<T>) {
  const [seed, setSeed] = useState(() => String(Math.random())), [got, setGot] = useState<{ seed: string; xs: T | null } | null>(null), now = got?.seed === seed ? got : null;
  useEffect(() => { let on = true; get(seed).then((xs) => { if (on) setGot({ seed, xs }); }, () => { if (on) setGot({ seed, xs: null }); }); return () => { on = false; }; }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  return { seed, xs: now?.xs ?? null, failed: !!now && now.xs === null, again: () => setSeed(String(Math.random())) };
}
const Wait = ({ title, failed, retry }: { title: string; failed: boolean; retry(): void }) => <Task title={title} closeIcon="back" onClose={close}>{failed ? <Failed text={navigator.onLine ? undefined : speak.off} retry={retry} /> : <Loading />}</Task>;
const close = () => back('/speak');

/** 听后回答：题从他听过的几件事里来（steps/reply.ts） */
function Replies() {
  const can = useCanSay(), r = useRound((seed) => replyRound(getLearn(), seed, can)), today = dayNo(Date.now());
  const turns = useMemo(() => r.xs?.map((x): Turn => ({ id: x.key, p: x.p, them: x.them, more: x.more, unit: x.unit })) ?? [], [r.xs]);
  if (!r.xs?.length) return <Wait title={levels.reply.name} failed={r.failed || !!r.xs} retry={r.again} />;
  /** 没听懂对方那句的，跟练一练里按的一样，进复习 */
  const lost = (x: Reply) => void getUnit(x.unit).then((u) => { const at = askedAt(u, x); if (at) noted(askKey(at.ask), { ok: false, how: 'pick', kind: 'hear', v: at.v }); }, () => {});
  return <Round key={r.seed} title={levels.reply.name} turns={turns} better={(t) => { const l = getLearn(); return missedBefore(l, t.id, placeOf(l, t.id, { kind: 'say' }), 'say', today); }}
    onAnswer={(t, ok) => noted(t.id, { ok, how: 'self', kind: 'say', ja: t.p.ja })} onLost={(t) => lost(r.xs!.find((x) => x.key === t.id)!)} onAgain={r.again} onClose={close} />;
}
/** 看中文说：到日子的先来（review/words.ts 的 saysDue），再从学过的几节里的「换着说」补 */
function Swaps() {
  const can = useCanSay(), r = useRound(async (seed) => { const b = getBase(), due = saysDue(b, Date.now()); return swapsFrom(b, await lessonsOf(due.map((x) => x.split('/')[0])), seed, can, due); }), today = dayNo(Date.now());
  if (!r.xs?.length) return <Wait title={levels.swap.name} failed={r.failed || !!r.xs} retry={r.again} />;
  return <Round key={r.seed} title={levels.swap.name} turns={r.xs} better={(t) => unsaidBefore(getBase(), t.id, today)} onAnswer={(t, ok) => updateBase((b) => answerSay(b, t.id, ok, Date.now()))} onAgain={r.again} onClose={close} />;
}
