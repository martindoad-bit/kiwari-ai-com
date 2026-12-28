// 【系统：页·基础】先读 docs/系统.md。
/**
 * 词的一轮 /basics/go：最多 40 个（review/words.ts 的 ROUND），三四分钟，随时能停，停在哪都算数（答一个记一个）。?more=1 不管到没到日子。
 * 出哪些、先后、哪天再来都是 review/words.ts 定的：开始的时候拿一次，留着走完。听的三选一，说的自己判；带 line 的是小节里「换着说」的句子。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Ellipsis } from 'lucide-react';
import { canSay, PACES, preload, setPace } from '../audio';
import { basics as words, common, review } from '../copy';
import { getCourse, getLesson, type CourseWord, type Saying } from '../course';
import { dayNo } from '../engine/day';
import { answerSay, answerWord, muteWord, wordsDue, wordState, type Due } from '../review/words';
import { back, replace, usePath } from '../router';
import { wordQuiz } from '../steps';
import { getBase, updateBase, useLearn } from '../store';
import type { Pace } from '../types';
import { Btn, IconBtn, Loading, Pix, Seg, Sheet, Task } from '../ui';
import { PaceMark } from '../ui/PaceMark';
import { useSettle } from '../ui/settle';
import { FOOT, Foot, Lost, Mute, Quiz, Row, SayCard, useLoad, useSound, wakePhone, WordFace, type Opt, type Sound } from './parts';
import { askable, lineOf, type Words } from './plan';

const { names } = common, leave = () => back('/basics');
/** 「不再复习」点错了，这么久以内能撤销（毫秒），跟句子的复习一样 */
const REGRET = 7000;
/** 一张。w 是词，没有就是一句「换着说」 */
interface One { x: Due; p: Saying; w?: CourseWord; opts?: Opt[] }
interface Round { ones: One[]; /** 有几个没有录音、手机也念不了，没出 */ mute: boolean }

/** 排一轮。到日子的没有了，也给一轮，不空着 */
async function deal(all: Words, more: boolean): Promise<Round> {
  const now = Date.now(), b = getBase(), got = wordsDue(b, all, now, more), due = got.length || more ? got : wordsDue(b, all, now, true);
  const phone = due.some((x) => !x.line && x.lane === 'ear' && !all[x.id]?.recording) && await canSay(), xs = askable(due, all, (w) => !!w.recording || phone), seed = String(Math.random());
  // 那一节撤了、读不到的，跳过去
  const bodies = new Map(await Promise.all([...new Set(xs.filter((x) => x.line).map((x) => lineOf(x.id)[0]))].map(async (id) => [id, await getLesson(id).catch(() => null)] as const)));
  const ones = xs.flatMap((x): One[] => {
    if (x.line) { const [id, n] = lineOf(x.id), p = bodies.get(id)?.say[n]; return p ? [{ x, p }] : []; }
    const w = all[x.id]; if (x.lane === 'say') return [{ x, p: w, w }];
    const { opts } = wordQuiz(all, x.id, seed); return opts.length > 1 ? [{ x, p: w, w, opts }] : [];
  });
  return { ones, mute: xs.length < due.length };
}

export default function Go() {
  const more = new URLSearchParams(usePath().split('?')[1] ?? '').get('more') === '1', [n, setN] = useState(0);
  const { got, bad, retry } = useLoad(async () => { const { words: all } = await getCourse(); return { round: await deal(all, more && !n) }; }, `go/${n}`), empty = !!got && !got.round.ones.length;
  // 一个词都没学过：没什么可复习的，回课程
  useEffect(() => { if (empty && !got.round.mute) replace('/basics'); }, [empty]); // eslint-disable-line react-hooks/exhaustive-deps
  if (got && !empty) return <Walk key={n} round={got.round} onMore={() => setN(n + 1)} />;
  return <Task title={words.go.title} onClose={leave} foot={empty ? <Btn wide kind="primary" data-main onClick={leave}>{names.leave}</Btn> : undefined}>{bad ? <Lost off={words.off.go} retry={retry} /> : empty ? got.round.mute ? <Mute>{common.sound.none}</Mute> : null : <Loading />}</Task>;
}

interface Log { one: One; ok: boolean; /** 就是这一下，算「听得懂」「说得出」了 */ fresh: boolean }
function Walk({ round, onMore }: { round: Round; onMore(): void }) {
  const sound = useSound(), [ones, setOnes] = useState(round.ones), [at, setAt] = useState(0), [log, setLog] = useState<Log[]>([]), [menu, setMenu] = useState(false), [gone, setGone] = useState<One | null>(null), one = ones[at] as One | undefined, over = !one, going = useRef(false);
  useEffect(() => { going.current = false; preload(ones.slice(at, at + 4).flatMap((y) => [y.p.recording, y.w?.ex.recording].filter((s): s is string => !!s))); document.querySelector('.taskbody')?.scrollTo(0, 0); }, [at, ones]);
  useEffect(() => { if (!gone) return; const t = setTimeout(() => setGone(null), REGRET); return () => clearTimeout(t); }, [gone]);
  /** 答了马上记 */
  const answer = (ok: boolean) => {
    if (!one) return; const { x, w } = one, now = Date.now(), sure = () => !!w && wordState(getBase(), w)[x.lane], had = sure();
    updateBase((b) => (x.line ? answerSay(b, x.id, ok, now) : answerWord(b, x.id, x.lane, ok, now))); setLog((l) => [...l, { one, ok, fresh: !had && sure() }]);
  };
  const next = () => { if (going.current) return; going.current = true; setAt(at + 1); };
  const never = () => { setMenu(false); if (!one?.w) return; sound.stop(); updateBase((b) => muteWord(b, one.x.id)); setGone(one); setLog((l) => l.filter((y) => y.one !== one)); setOnes(ones.filter((y) => y !== one)); };
  /** 撤销：就在手上这一张前面放回来，中间答过的不重来 */
  const regret = () => { if (!gone) return; updateBase((b) => muteWord(b, gone.x.id, false)); setOnes((ys) => [...ys.slice(0, at), gone, ...ys.slice(at)]); setGone(null); };
  const sorry = gone ? <div className="bs-gone" role="status"><span>{words.go.gone}</span><button type="button" onClick={regret}>{review.undo}</button></div> : null;

  if (over) return <Task title={words.go.title} onClose={leave} foot={FOOT}><Over log={log} count={ones.length} mute={round.mute} sound={sound} onMore={() => { wakePhone(ones.map((y) => y.p)); onMore(); }} />{sorry}</Task>;
  const { x, p, w, opts } = one, rest = words.go.left(ones.length - at), key = `${x.id}/${x.lane}`;
  return (
    <Task title={words.go.title} sub={rest} along={{ at: at + 1, of: ones.length, label: rest }} onClose={leave} right={<IconBtn up label={review.more} onClick={() => setMenu(true)}><Ellipsis size={20} /></IconBtn>} foot={FOOT}>
      <div className="bs-in" onClickCapture={() => wakePhone(ones.map((y) => y.p))}>
        {opts && w ? <Quiz key={key} p={p} ask={words.go.ear} opts={opts} sound={sound} after={(ok) => void sound.run(ok ? [['w', w]] : [['w', w, { slow: true }], ...(sound.can(w.ex) ? [['ex', w.ex] as [string, Saying]] : [])])} onAnswer={answer} onNext={next}><WordFace w={w} sound={sound} /></Quiz>
          : <SayCard key={key} p={p} sound={sound} onAnswer={answer} onNext={next}>{w ? <WordEx w={w} sound={sound} /> : null}</SayCard>}
      </div>
      {sorry}
      {menu ? <Menu onNever={w ? never : null} onClose={() => setMenu(false)} /> : null}
    </Task>
  );
}
const WordEx = ({ w, sound }: { w: CourseWord; sound: Sound }) => <section className="bs-part"><h2>{words.ex}</h2><div className="box"><Row k="ex" p={w.ex} sound={sound} /></div></section>;

function Menu({ onNever, onClose }: { /** 「换着说」的句子没有 */ onNever: (() => void) | null; onClose(): void }) {
  const { pace } = useLearn().prefs;
  return (
    <Sheet title={review.more} onClose={onClose}>
      <div className="bs-sheet">
        <Seg<Pace> label={review.pace.label} value={pace} options={[...PACES].sort((a, b) => 'snf'.indexOf(a[0]) - 'snf'.indexOf(b[0])).map((v) => ({ v, name: <PaceMark pace={v} />, label: review.pace[v] }))} onPick={setPace} />
        {onNever ? <div className="box"><button type="button" className="li" onClick={onNever}><b className="grow">{review.noMore}</b></button></div> : null}
      </div>
    </Sheet>
  );
}

/** 练完：先写新掌握的，再是没过的，听的、说的、整句的分开。都答了、都对，才说「都听懂了」 */
function Over({ log, count, mute, sound, onMore }: { log: Log[]; count: number; mute: boolean; sound: Sound; onMore(): void }) {
  const [title] = useState(() => {
    const ear = log.some((l) => l.one.x.lane === 'ear'), say = log.some((l) => l.one.x.lane === 'say'); if (!log.length || log.length < count || log.some((l) => !l.ok)) return log.length ? review.done : null;
    return ear && say ? review.allRight.both : ear ? review.allRight.ear : review.allRight.say;
  });
  const fresh = log.filter((l) => l.fresh), miss = log.filter((l) => !l.ok), { weak } = words.go;
  /** 真的明天来，才写「明天会再出现」：今天早些时候答对过的，一天只认头一回，不一定 */
  const soon = (xs: Log[]) => { const b = getBase(), day = dayNo(Date.now()) + 1; return xs.every(({ one: { x } }) => (b.words[x.id]?.[x.lane]?.due ?? Infinity) <= day); };
  const piles = useMemo(() => [
    { title: words.go.fresh, xs: fresh, me: false, again: false },
    { title: weak.ear, xs: miss.filter((l) => l.one.x.lane === 'ear'), me: false, again: soon(miss.filter((l) => l.one.x.lane === 'ear')) },
    { title: weak.say, xs: miss.filter((l) => l.one.x.lane === 'say' && l.one.w), me: true, again: soon(miss.filter((l) => l.one.x.lane === 'say' && l.one.w)) },
    { title: review.weak.say, xs: miss.filter((l) => l.one.x.line), me: true, again: false },
  ].filter((y) => y.xs.length), [log]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="bs-card bs-end" {...useSettle()}>
      <header><Pix name="wen-done" size={96} />{title ? <h1>{title}</h1> : null}</header>
      {piles.map((y) => <section key={y.title} className="bs-part"><h2>{y.title}{y.again ? <small>{words.go.again}</small> : null}</h2><div className="box">{y.xs.map(({ one: { x, p } }) => <Row key={`${x.id}/${x.lane}`} k={`${y.title}${x.id}/${x.lane}`} p={p} me={y.me} sound={sound} mark={y.title !== words.go.fresh ? null : <em className="bs-tag" data-mark={x.lane}>{words.mark[x.lane]}</em>} />)}</div></section>)}
      {mute ? <Mute>{common.sound.none}</Mute> : null}
      <Foot on="over"><div className="pair"><Btn kind="primary" data-main onClick={leave}>{names.leave}</Btn><Btn onClick={onMore}>{names.again}</Btn></div></Foot>
    </div>
  );
}
