// 【系统：页·基础】先读 docs/系统.md。
/**
 * 一节 /basics/lesson/1-03：新词 → 听一听 → 用法 → 说一说 → 小结。顶上一直看得见到第几步、这一步还剩几张。
 * 随时能走：位置记在这一条浏览记录里，刷新、点返回再进来，都接着刚才那一张；关了 App 的，看 plan.ts 的 resume。
 * 到了小结，这一节才算学完，词进复习。
 */
import { useEffect, useMemo } from 'react';
import { preload } from '../audio';
import { basics as words, common } from '../copy';
import { getCourse, getLesson, type CourseHead, type CourseWord, type Lesson as Body, type Saying } from '../course';
import { headOf } from '../engine';
import { cx, Empty, useKept } from '../pages/ca-kit';
import { homeOf } from '../play/list';
import { playClip } from '../play/open';
import { answerSay, finishLesson, wordState } from '../review/words';
import { back, replace } from '../router';
import { PaceBtn } from '../steps/Bits';
import { getBase, updateBase, useBase } from '../store';
import { Btn, Loading, Pix, Task, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { whereOf } from '../world';
import { thing } from '../world/things';
import { Foot, FOOT, Lost, Mute, Next, Point, Quiz, ReviewRow, Row, SayCard, useLoad, useSound, wakePhone, WordCard, type Sound } from './parts';
import { apart, land, lessonAfter, meet, resume, sizes, wordsIn, type At, type Words } from './plan';

const HOME = '/basics', { names } = common;
const leave = () => back(HOME);
/** 地址不对，或者这一节的正文还没有 */
const isNone = (e: unknown, id: string) => e instanceof Error && e.message === `lesson ${id}`;

export default function Lesson({ id }: { id: string }) {
  const { got, bad, retry } = useLoad(async () => { const [{ head, words: all }, lesson] = await Promise.all([getCourse(), getLesson(id)]); return { head, all, lesson }; }, id);
  if (got) return <Page key={id} {...got} />;
  return <Task title={names.basics} closeIcon="back" onClose={leave}>{!bad ? <Loading /> : isNone(bad, id) ? <Empty to={HOME} label={words.end.leave} onGo={leave} title>{words.none.lesson}</Empty> : <Lost off={words.off.lesson} retry={retry} />}</Task>;
}

/** 走到一半去了别的页，再从目录点进来，也接着：这回打开 App 期间都算 */
const left = new Map<string, { at: At; ids: string[] }>();
/** 这一节有哪些声音 */
const soundsOf = (l: Body, ws: CourseWord[]): Saying[] => [...ws.flatMap((w) => [w, w.ex]), ...l.hear.flatMap((h) => [h.say, h.vs]), ...l.ex, ...l.say];

function Page({ head, all, lesson }: { head: CourseHead; all: Words; lesson: Body }) {
  const key = `bs-${lesson.id}`, sound = useSound();
  // 开头就定下来出哪几个词：答着答着划掉的，不从手底下抽走
  const [ids, setIds] = useKept<string[]>(`${key}-ids`, left.get(lesson.id)?.ids ?? wordsIn(getBase(), lesson, all).map((w) => w.id)), ask = useMemo(() => ids.flatMap((id) => (Object.hasOwn(all, id) ? [all[id]] : [])), [ids, all]), size = sizes(lesson, ask.length);
  const [raw, setAt] = useKept<At>(key, left.get(lesson.id)?.at ?? resume(getBase(), lesson)), { step, n } = land(raw, size), sounds = useMemo(() => soundsOf(lesson, ask), [lesson, ask]);
  const next = () => setAt(land({ step, n: n + 1 }, size));
  // 一开始就写进这一条浏览记录：去听一段再点返回，还是小结
  useEffect(() => { setIds(ids); setAt({ step, n }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 先都读好：进了隧道也走得完
  useEffect(() => { preload(sounds.flatMap((x) => x.recording ?? [])); }, [sounds]);
  // 到了小结才算学完。再从目录点进来，是想重学，从头
  useEffect(() => { if (step !== 4) { left.set(lesson.id, { at: { step, n }, ids }); return; } left.delete(lesson.id); updateBase((b) => finishLesson(b, lesson, Date.now())); }, [step, n, lesson]); // eslint-disable-line react-hooks/exhaustive-deps
  // 换了一张，从上面看起
  useEffect(() => { document.querySelector('.taskbody')?.scrollTo(0, 0); }, [step, n]);
  const card = `${step}/${n}`, w = step === 0 ? ask[n] : undefined, h = step === 1 ? lesson.hear[n] : undefined, s = step === 3 ? lesson.say[n] : undefined;
  return (
    <Task title={lesson.title} closeIcon="back" onClose={leave} right={<PaceBtn />} foot={FOOT}>
      <Steps at={{ step, n }} size={size} />
      <div className="bs-in" onClickCapture={() => wakePhone(sounds)}>
        {w ? <WordCard key={card} w={w} sound={sound} onAnswer={(yes) => updateBase((b) => meet(b, w.id, yes, Date.now()))} onNext={next} /> : null}
        {h ? <Hear key={card} h={h} sound={sound} onNext={next} /> : null}
        {step === 2 ? <Note lesson={lesson} sound={sound} onNext={next} /> : null}
        {s ? <SayCard key={card} p={s} sound={sound} onAnswer={(ok) => updateBase((b) => answerSay(b, `${lesson.id}/${n}`, ok, Date.now()))} onNext={next} /> : null}
        {step === 4 ? <End lesson={lesson} head={head} all={all} sound={sound} /> : null}
      </div>
    </Task>
  );
}

/** 五步，一步一格，一格里有几张就分几截。走过的是绿的 */
const NAMES = [words.steps.words, words.steps.hear, words.steps.note, words.steps.say, words.steps.end];
const Steps = ({ at, size }: { at: At; size: number[] }) => (
  <div className="bs-steps" role="img" aria-label={`${words.stepAt(at.step + 1)}：${NAMES[at.step]}`}>{NAMES.map((name, i) => (
    <div key={name} className={cx(i < at.step && 'past', i === at.step && 'here')}><b>{name}</b><span>{Array.from({ length: Math.max(1, size[i]) }, (_, k) => <i key={k} className={cx((i < at.step || (i === at.step && (k < at.n || i === 4))) && 'past', i === at.step && k === at.n && 'here')} />)}</span></div>
  ))}</div>
);

/** 听差别：答完两句摆在一起，先放刚才那句，再放拿来比的，不一样的那一截标出来 */
function Hear({ h, sound, onNext }: { h: Body['hear'][number]; sound: Sound; onNext(): void }) {
  const { say, vs } = h, both = (ok: boolean) => void sound.run([['q', say, { slow: !ok }], ...(sound.can(vs) ? [['vs', vs, { slow: !ok }] as [string, Saying, { slow: boolean }]] : [])]);
  return (
    <Quiz p={say} ask={words.hear} opts={h.opts.map((zh, i) => ({ zh, right: i === h.ok }))} sound={sound} after={both} onAnswer={() => {}} onNext={onNext}>
      <section className="bs-part bs-two"><h2>{words.pair}</h2><div className="box"><Row k="q" p={say} sound={sound} cut={apart(say.ja, vs.ja)} /><Row k="vs" p={vs} sound={sound} cut={apart(vs.ja, say.ja)} /></div>{sound.can(vs) === false ? <Mute>{common.sound.none}</Mute> : null}</section>
    </Quiz>
  );
}

function Note({ lesson: l, sound, onNext }: { lesson: Body; sound: Sound; onNext(): void }) {
  return (
    <div className="bs-card" {...useSettle()}>
      <div className="bs-open">
        <section className="bs-note"><h1><Point>{l.point}</Point></h1>{l.note.map((x) => <p key={x}><Zh>{x}</Zh></p>)}</section>
        {l.ex.length ? <section className="bs-part"><h2>{words.ex}</h2><div className="box">{l.ex.map((p, i) => <Row key={i} k={`ex${i}`} p={p} sound={sound} />)}</div>{l.ex.some((p) => sound.can(p) === false) ? <Mute>{common.sound.none}</Mute> : null}</section> : null}
      </div>
      <Foot on="note"><Next onNext={onNext} /></Foot>
    </div>
  );
}

/** 小结。去听一段放在最上面：学完马上用得上的就是它；还有到日子的词，下面一行顺手就能复习；再下面是这一节的词和句子，点了都能放 */
function End({ lesson: l, head, all, sound }: { lesson: Body; head: CourseHead; all: Words; sound: Sound }) {
  const b = useBase(), clip = l.clip ? headOf(l.clip) : undefined, next = lessonAfter(b, head, l.id), green = clip ? 'secondary' : 'primary';
  // 只列真进了复习的：说「认识」的划掉了，不来，不能写「已加入复习」
  const mine = l.words.flatMap((id) => (Object.hasOwn(all, id) ? [all[id]] : [])).filter((w) => b.words[w.id]?.ear && !b.words[w.id].off && !wordState(b, w).known);
  return (
    <div className="bs-card bs-end" {...useSettle()}>
      <header><Pix name="huahua-joy" size={96} /><h1>{words.end.title}</h1></header>
      {clip && l.clip ? <section className="bs-part"><h2>{words.end.clip}</h2><button type="button" className="box bs-clip" data-main onClick={() => playClip(l.clip!)}><Pix name={thing(homeOf(l.clip)).icon} size={46} /><span className="grow"><b><Zh>{clip.s ?? clip.title}</Zh></b><small><Zh>{whereOf(l.clip)}</Zh></small></span><span className="btn primary small">{names.start}</span></button></section> : null}
      <ReviewRow all={all} due />
      {l.say.length ? <section className="bs-part"><h2>{words.end.says}</h2><div className="box">{l.say.map((p, i) => <Row key={i} k={`say${i}`} p={p} sound={sound} me />)}</div></section> : null}
      {mine.length ? <section className="bs-part"><h2>{words.end.words}<small>{words.end.added}</small></h2><div className="box">{mine.map((w) => <Row key={w.id} k={`w:${w.id}`} p={w} sound={sound} />)}</div></section> : null}
      <Foot on="end">{next ? <div className="pair"><Btn onClick={leave}>{words.end.leave}</Btn><Btn kind={green} data-main={!clip || undefined} onClick={() => replace(`/basics/lesson/${next}`)}>{words.end.next}</Btn></div> : <Btn wide kind={green} data-main={!clip || undefined} onClick={leave}>{words.end.leave}</Btn>}</Foot>
    </div>
  );
}
