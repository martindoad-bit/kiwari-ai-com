// 【系统：页·基础】先读 docs/系统.md。
/**
 * 课程 /basics，/basics?t=words 直接开在「词汇表」那一栏。最上面一张卡说今天：上次学到一半的，或者接下来该学的那一节，点一下就开始；下面一行是到日子的词，开始学之前、学完以后都顺手（一天只学不复习，记不住）。做不做他定。
 * 往下分两栏：目录（五组，一组 16 节，最底下是寺子屋的专项题）、词汇表（核心五组，扩展一长条）。哪一节、哪一张都能直接点，不锁。
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import { preload } from '../audio';
import { basics as words, common, home } from '../copy';
import { getCourse, getLesson, type CourseHead } from '../course';
import { cx, Top, useKeepScroll, useKept } from '../pages/ca-kit';
import { go, usePath } from '../router';
import { useBase, type Base } from '../store';
import { Btn, Link, Loading, Pix, Seg, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { signOf } from '../world';
import { thing } from '../world/things';
import { Lost, Point, ReviewRow, useLoad, wakePhone } from './parts';
import { lessonNow, setState, whole, wordsIn, type Words } from './plan';

type SetHead = CourseHead['sets'][number];
type Tab = 'lessons' | 'words';
const GROUPS = [1, 2, 3, 4, 5];
/** 寺子屋：数字、日期、片假名那些专项题 */
const TEMPLE = 0;

export default function Basics() {
  const { got, bad, retry } = useLoad(getCourse, 'course'), tab: Tab = new URLSearchParams(usePath().split('?')[1] ?? '').get('t') === 'words' ? 'words' : 'lessons';
  return (
    <main className="page bs-page">
      <Top title={words.title} to="/" />
      {got ? <Page key={tab} from={tab} head={got.head} all={got.words} /> : bad ? <Lost off={words.off.home} retry={retry} /> : <Loading />}
    </main>
  );
}

function Page({ from, head, all }: { /** 地址里写的是哪一栏。进来以后换栏不改地址：改了页面会跳回最上面 */ from: Tab; head: CourseHead; all: Words }) {
  useKeepScroll();
  const b = useBase(), [tab, setTab] = useKept<Tab>('bsTab', from), [came, setCame] = useKept('bsCame', false), bar = useRef<HTMLDivElement>(null), { id: next, half } = lessonNow(b, head);
  // 头一回从「词汇表」进来，屏幕矮、字大的，表还在底下：卷到看得见。点返回回来的，还在原来的地方
  useEffect(() => { if (came) return; setCame(true); const el = bar.current; if (from === 'words' && el && el.getBoundingClientRect().top > innerHeight * 0.55) el.scrollIntoView(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Today b={b} head={head} all={all} next={next} half={half} />
    <div className="bs-tabs" ref={bar}><Seg<Tab> label={words.tabs.label} value={tab} options={[{ v: 'lessons', name: words.tabs.lessons }, { v: 'words', name: words.tabs.words }]} onPick={setTab} /></div>
    {tab === 'lessons' ? <Lessons b={b} head={head} next={next} /> : <Sets b={b} head={head} />}
  </>;
}

/** 今天：学到一半的或者下一节，和到日子的词。绿的只有「继续学」「开始学」；都学完了，没有绿的 */
function Today({ b, head, all, next, half }: { b: Base; head: CourseHead; all: Words; next: string | null; half: boolean }) {
  const l = head.lessons.find((x) => x.id === next), settle = useSettle(next), first = !Object.keys(b.lessons).length, start = () => { if (!l) return; wakePhone(l.words.flatMap((id) => all[id] ?? [])); go(`/basics/lesson/${l.id}`); };
  useKeys({ Enter: !!l && start });
  // 点了马上就有：正文和头几个词的声音先读好
  useEffect(() => { if (!l) return; const t = setTimeout(() => { void getLesson(l.id).catch(() => {}); preload(wordsIn(b, l, all).slice(0, 3).flatMap((w) => w.recording ?? [])); }, 250); return () => clearTimeout(t); }, [l?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = !l && whole(head);
  return (
    <div className="box bs-today" {...settle}>
      {l ? <div className="bs-go"><Pix name="wen-read" size={92} /><div><small>{half ? words.card.on : first ? words.card.first : words.card.next}</small><h2><Zh>{l.title}</Zh></h2><p><Point>{l.point}</Point></p></div><Btn kind="primary" big wide data-main onClick={start}>{half ? words.card.resume : words.card.start}</Btn></div>
        : done ? <div className="bs-go"><Pix name="wen-done" size={92} /><div><h2>{words.card.done}</h2><p><Zh>{words.card.after}</Zh></p></div></div> : null}
      <ReviewRow all={all} />
    </div>
  );
}

/** 一组一块，名字点了收起、打开。开头只开着正学到的那一组 */
function Heap({ id, open, name, about, done, children }: { id: string; open: boolean; name: string; about: string; done?: boolean; children: ReactNode }) {
  const [on, setOn] = useKept(`bsOn-${id}`, open);
  return (
    <section className={cx('bs-heap', on && 'on')}>
      <h2><button type="button" aria-expanded={on} aria-label={done ? words.doneOf(name) : undefined} onClick={() => setOn(!on)}><span><b>{name}</b><small><Zh>{about}</Zh></small></span>{done ? <Done /> : null}<ChevronDown size={20} aria-hidden="true" /></button></h2>
      {on ? <div className="box">{children}</div> : null}
    </section>
  );
}
const Done = () => <i className="bs-done" aria-hidden="true"><Check size={15} strokeWidth={3.6} /></i>;

function Lessons({ b, head, next }: { b: Base; head: CourseHead; next: string | null }) {
  const at = head.lessons.find((l) => l.id === next)?.g ?? 0, did = (id: string) => b.lessons[id] !== undefined;
  return <>
    {GROUPS.map((g) => { const xs = head.lessons.filter((l) => l.g === g); return xs.length ? (
      <Heap key={g} id={`l${g}`} open={g === at} {...words.groups[g]} done={xs.every((l) => did(l.id))}>{xs.map((l) => (
        <Link key={l.id} className={cx('li bs-li', l.id === next && 'now')} to={`/basics/lesson/${l.id}`} aria-label={did(l.id) ? words.doneOf(l.title) : undefined}><span className="grow"><b><Zh>{l.title}</Zh></b><small><Point>{l.point}</Point></small></span>{did(l.id) ? <Done /> : null}<ChevronRight size={20} aria-hidden="true" /></Link>
      ))}</Heap>
    ) : null; })}
    <div className="box bs-temple"><Link className="li" to={`/scene/${TEMPLE}`}><Pix name={thing('0.3').icon} size={42} /><span className="grow"><b>{signOf(TEMPLE)}</b><small><Zh>{home.subs[TEMPLE]}</Zh></small></span><ChevronRight size={20} aria-hidden="true" /></Link></div>
  </>;
}

/** 核心词汇照课程分五组；扩展词汇一长条，先露几张，从正挑到的那张上面一张露起 */
const FEW = 6;
function Sets({ b, head }: { b: Base; head: CourseHead }) {
  const [more, setMore] = useKept('bsMore', false), of = (layer: 1 | 2) => head.sets.filter((s) => s.layer === layer), core = of(1), wide = of(2), at = core.find((s) => setState(b, s) !== 'done')?.g ?? 0, ok = (xs: SetHead[]) => xs.every((s) => setState(b, s) === 'done');
  const cut = !more && wide.length > FEW + 1, from = Math.max(0, Math.min(wide.findIndex((s) => setState(b, s) !== 'done') - 1, wide.length - FEW));
  const row = (s: SetHead) => { const st = setState(b, s); return <Link key={s.id} className="li bs-li" to={`/basics/words/${s.id}`} aria-label={st === 'done' ? words.doneOf(s.name) : undefined}><span className="grow"><b><Zh>{s.name}</Zh></b></span>{st === 'half' ? <em>{words.half}</em> : st === 'done' ? <Done /> : null}<ChevronRight size={20} aria-hidden="true" /></Link>; };
  const title = (layer: 1 | 2) => <header className="bs-layer"><h2>{words.layers[layer].name}</h2><p><Zh>{words.layers[layer].about}</Zh></p></header>;
  return <>
    {title(1)}
    {GROUPS.map((g) => { const xs = core.filter((s) => s.g === g); return xs.length ? <Heap key={g} id={`w${g}`} open={g === at} {...words.groups[g]} done={ok(xs)}>{xs.map(row)}</Heap> : null; })}
    {wide.length ? <>{title(2)}<div className="box">{(cut ? wide.slice(from, from + FEW) : wide).map(row)}{cut ? <button type="button" className="li bs-more" onClick={() => setMore(true)}>{common.showMore}<ChevronDown size={18} aria-hidden="true" /></button> : null}</div></> : null}
  </>;
}
