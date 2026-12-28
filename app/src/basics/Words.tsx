// 【系统：页·基础】先读 docs/系统.md。
/**
 * 一张词汇表 /basics/words/1-2。没挑过的先挑：一个一个放音，认识的划掉，不认识的留下。停在半路的，记录里有，接着没问的往下问。
 * 挑完的看表：每个词点喇叭听，点字打开看例句，点错了在那儿改。
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronRight, Volume2 } from 'lucide-react';
import { preload } from '../audio';
import { basics as words, common, review } from '../copy';
import { getCourse, type CourseHead, type CourseWord } from '../course';
import { cx, Empty } from '../pages/ca-kit';
import { muteWord } from '../review/words';
import { back, replace } from '../router';
import { PaceBtn } from '../steps/Bits';
import { getBase, updateBase, useBase } from '../store';
import { Btn, Ja, Loading, Pix, Seg, Sheet, Task, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { Foot, FOOT, Lost, Mute, useLoad, useSound, wakePhone, WordCard, WordFace, type Sound } from './parts';
import { choose, markOf, nextSet, setState, thenOf, toAsk, type Words } from './plan';

/** 直接打开的，返回到「词汇表」那一栏 */
const HOME = '/basics?t=words', leave = () => back(HOME);
type SetHead = CourseHead['sets'][number];

export default function WordSet({ id }: { id: string }) {
  const { got, bad, retry } = useLoad(getCourse, 'course'), set = got?.head.sets.find((s) => s.id === id);
  if (got && set) return <Page key={id} set={set} head={got.head} all={got.words} />;
  return <Task title={common.names.wordList} closeIcon="back" onClose={leave}>{got ? <Empty to={HOME} label={words.pick.leave} onGo={leave} title>{words.none.words}</Empty> : bad ? <Lost off={words.off.words} retry={retry} /> : <Loading />}</Task>;
}

function Page({ set, head, all }: { set: SetHead; head: CourseHead; all: Words }) {
  const b = useBase(), sound = useSound(), mine = useMemo(() => set.words.flatMap((id) => (Object.hasOwn(all, id) ? [all[id]] : [])), [set, all]), state = setState(b, set);
  /** 这一轮要问的；null 是没在问 */
  const [run, setRun] = useState<CourseWord[] | null>(null), [at, setAt] = useState(0), [seen, setSeen] = useState<CourseWord | null>(null);
  const w = run?.[at], over = !!run && !w, todo = toAsk(b, set, all), can = todo.filter((x) => sound.can(x)), first = todo[0]?.id;
  // 点了马上出声：要问的头几个先读好
  useEffect(() => { preload(todo.slice(0, 3).flatMap((x) => x.recording ?? [])); }, [first]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (w) preload([w, w.ex, ...run!.slice(at + 1, at + 4)].flatMap((x) => x.recording ?? [])); document.querySelector('.taskbody')?.scrollTo(0, 0); }, [w, over]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { wakePhone(can); setAt(0); setRun(toAsk(getBase(), set, all).filter((x) => sound.can(x))); };

  if (w) {
    const n = run!.length, rest = words.pick.left(n - at);
    return (
      <Task title={set.name} sub={rest} along={{ at: at + 1, of: n, label: rest }} closeIcon="back" onClose={leave} right={<PaceBtn />} foot={FOOT}>
        <WordCard key={w.id} w={w} sound={sound} onAnswer={(yes) => updateBase((x) => choose(x, head, w.id, yes, Date.now()))} onNext={() => setAt(at + 1)} />
      </Task>
    );
  }
  const table = (xs: CourseWord[]) => <div className="box">{xs.map((x) => <Line key={x.id} w={x} sound={sound} onOpen={() => { sound.stop(); setSeen(x); }} />)}</div>, asked = mine.filter((x) => !todo.includes(x));
  /** 没录音、手机也念不了的，没法问 */
  const mute = todo.some((x) => sound.can(x) === false);
  return (
    <Task key={over ? 'over' : 'table'} title={set.name} closeIcon="back" onClose={leave} right={<PaceBtn />} foot={over || (state !== 'done' && can.length) ? FOOT : undefined}>
      {over ? <Over set={set} mine={mine} table={table} next={nextSet(b, head, set.id)} mute={mute} />
        : state === 'done' ? table(mine) : <>
          {can.length ? <div className="bs-start"><Pix name="huahua-listen" size={132} /><p><Zh>{words.pick.about}</Zh></p></div> : null}
          {mute ? <Mute>{common.sound.none}</Mute> : null}
          {can.length ? <Foot on="start"><Btn kind="primary" big wide data-main onClick={start}>{state === 'half' ? words.pick.resume : words.pick.start}</Btn></Foot> : null}
          {/* 一个都没法问：不拦着，字和意思照样给看 */}
          {can.length ? asked.length ? table(asked) : null : mute ? table(mine) : null}
        </>}
      {seen ? <WordSheet w={seen} head={head} sound={sound} onClose={() => { sound.stop(); setSeen(null); }} /> : null}
    </Task>
  );
}

/** 挑完了：不认识的在上，下面写着接下来会怎样；认识的在下。还有几个放不了音、没问的，说清楚，不写「挑完了」 */
function Over({ set, mine, table, next, mute }: { set: SetHead; mine: CourseWord[]; table(xs: CourseWord[]): ReactNode; next: string | null; mute: boolean }) {
  const b = useBase(), yes = mine.filter((w) => !['no', null].includes(markOf(b, w))), no = mine.filter((w) => !yes.includes(w) && b.words[w.id]), then = { course: words.pick.then[1], review: words.pick.then[2], mixed: words.pick.mixed }[thenOf(b, set.layer, no)];
  return (
    <div className="bs-card bs-end" {...useSettle()}>
      <header><Pix name="huahua-joy" size={96} />{mute ? null : <h1><Zh>{no.length ? words.pick.done : words.pick.all}</Zh></h1>}</header>
      {mute ? <Mute>{common.sound.none}</Mute> : null}
      {no.length ? <section className="bs-part"><h2>{review.strange}<small><Zh>{then}</Zh></small></h2>{table(no)}</section> : null}
      {yes.length ? <section className="bs-part"><h2>{review.know}<small><Zh>{words.pick.known}</Zh></small></h2>{table(yes)}</section> : null}
      <Foot on="over">{next ? <div className="pair"><Btn onClick={leave}>{words.pick.leave}</Btn><Btn kind="primary" data-main onClick={() => replace(`/basics/words/${next}`)}>{words.pick.next}</Btn></div> : <Btn wide kind="primary" data-main onClick={leave}>{words.pick.leave}</Btn>}</Foot>
    </div>
  );
}

/** 表里的一行：左边喇叭，点字打开 */
function Line({ w, sound, onOpen }: { w: CourseWord; sound: Sound; onOpen(): void }) {
  const b = useBase(), m = markOf(b, w), off = !!b.words[w.id]?.off, k = `t:${w.id}`, on = sound.on(k);
  return (
    <div className={cx('bs-line', on && 'on', off && 'off')}>
      {sound.can(w) ? <button type="button" className="bs-lhorn" aria-label={(on ? common.stopHear : common.hear)(w.ja)} onClick={() => { if (on) sound.stop(); else void sound.play(k, w); }}><span><Volume2 size={21} aria-hidden="true" /></span></button> : <span className="bs-lhorn" />}
      <button type="button" className="bs-lopen" onClick={onOpen}><span className="grow"><Ja p={w} kana /><small><Zh>{w.zh}</Zh></small></span>{m && !off ? <em data-mark={m}>{words.mark[m]}</em> : null}<ChevronRight size={18} aria-hidden="true" /></button>
    </div>
  );
}
/** 点开的一个词：例句，认不认识（点错了在这儿改），不再复习的放回来 */
function WordSheet({ w, head, sound, onClose }: { w: CourseWord; head: CourseHead; sound: Sound; onClose(): void }) {
  const b = useBase(), m = b.words[w.id], mark = markOf(b, w), now = mark && (mark === 'no' ? 'no' : 'yes');
  return (
    <Sheet title={common.names.wordList} onClose={onClose}>
      <div className="bs-sheet"><WordFace w={w} sound={sound} />{sound.can(w) === false ? <Mute>{common.sound.none}</Mute> : null}
        {m?.off ? <Btn wide onClick={() => updateBase((x) => muteWord(x, w.id, false))}>{review.askAgain}</Btn>
          : <Seg<'no' | 'yes'> label={words.ask} value={now} options={[{ v: 'no', name: review.strange }, { v: 'yes', name: review.know }]} onPick={(v) => { if (v !== now) updateBase((x) => choose(x, head, w.id, v === 'yes', Date.now())); }} />}
      </div>
    </Sheet>
  );
}
