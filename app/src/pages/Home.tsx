/**
 * 首页：最上面一张大卡，只答「现在点哪里」；紧跟着并排两块；下面是方图，按生活分六组。不问问题，不替他挑别的。
 * 大卡接着他上次做的（HomeCard.ts 的 sideOf）：听对话的，是那件事，下面两块是课程、口语；学课的，是下一节课，课程那一块换成对话，点了就放。课程没读到、都学完了，照听对话的来。
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { readyToSay, useCanSay } from '../audio';
import { basics, common, home } from '../copy';
import { UNITS } from '../content';
import { getCourse, getLesson } from '../course';
import { dayNo } from '../engine/day';
import { FLAGS } from '../flags';
import { useSavedClips } from '../offline';
import { deck, useDeck } from '../play/deck';
import { playUnit, resumeLast } from '../play/open';
import { soon } from '../quiet';
import { bloomsOf, homeHint, type Bloom, type Hint } from '../review/home';
import { go } from '../router';
import { getLearn, useBase, useLearn, type Base } from '../store';
import type { Learn } from '../types';
import { Link, Pix, Zh } from '../ui';
import InstallHint from '../ui/InstallHint';
import { useKeys } from '../ui/keys';
import { Settle } from '../ui/settle';
import { mixOf, nameOf, pathOf, ScenePic } from '../world';
import { useOnline, useSavedScenes } from '../world/saved';
import { thing } from '../world/things';
import { Flowers, Sign, spotName } from '../world/Town';
import { begun, canPlay, courseLine, didOf, FIRST_UNIT, GROUPS, lessonOf, lessonsFrom, lineOf, sideOf, talkOf, TEMPLE, tipOf, wordsWait, type Card, type Lessons, type Seen } from './HomeCard';
import './Home.css';

export default function Home() {
  const learn = useLearn(), v = useDeck(), online = useOnline(), saved = useSavedScenes(), have = useSavedClips(), lit = online ? null : saved, blooms = useMemo(() => bloomsOf(learn), [learn]);
  // 学过的才读课程；没网的时候都读一下，读得出来的才亮着
  const base = useBase(), on = begun(base), course = useCourse(FLAGS.basics && (!online || on)), learnable = online || !!course, today = useToday();
  const { lessons, hold } = useLessons(learn, base, course, online), next = lessons ? lessonOf(base, lessons) : undefined;
  // 没网的时候，放不出来的不出
  const tip = lessons ? tipOf(learn, base, lessons, (id) => online || have.has(id)) : null, talk = talkOf(learn, v, tip), can = online || talk.here || !!talk.tip || canPlay(talk.k, have, learn);
  const spot = (no: number) => <Spot key={no} no={no} off={!!lit && !lit.includes(no)} bloom={blooms[no]} />, words = <WordsWait base={base} course={course} today={today} />;
  return (
    <main className="page wide hm">
      <h1 className="vh">{common.app}</h1>
      {lit ? <p className="hm-off" role="status">{lit.length || can || course ? home.lit : home.off}</p> : null}
      <Top talk={can || hold ? talk : null} lesson={next} words={words} hold={hold} today={today} />
      {FLAGS.basics ? <div className="hm-ways">
        {next ? <Way onClick={() => listen(talk)} icon="wen-listen" name={home.talk.name} line={home.talk.line(GO[talk.way], titleOf(talk.k))} look={can ? '' : 'off'} />
          : <Way to="/basics" icon="wen-point" name={common.names.basics} line={courseLine(base, course?.head ?? null)} look={hold ? 'hold' : !learnable ? 'off' : !on ? '' : course ? 'on' : 'on wait'}>{words}</Way>}
        <Way to="/speak" icon="huahua-speak" name={common.names.speak} line={home.speak} look={!learnable && !can ? 'me off' : 'me'} />
      </div> : null}
      <InstallHint />
      <div className="hm-groups">{GROUPS.map(({ id, places }) => (
        <section key={id} aria-labelledby={`hm-${id}`}><h2 id={`hm-${id}`}>{home.groups[id]}</h2><ul>{places.map((no) => <li key={no}>{spot(no)}</li>)}</ul></section>
      ))}</div>
      {FLAGS.basics ? null : spot(TEMPLE)}
    </main>
  );
}

/** 今天是第几天。手机上切走再回来，页面没有重开：隔了一天，提醒的那几句要跟着换 */
function useToday(): number {
  const [day, set] = useState(() => dayNo(Date.now()));
  useEffect(() => { const look = () => set(dayNo(Date.now())); document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look); }, []);
  return day;
}

/* ---------- 课程、口语 ---------- */
type Course = Awaited<ReturnType<typeof getCourse>>;
/** 读到过就留着：从课程回到首页，当场写得出下一节 */
let kept: Course | null = null;
/** 课程的目录和词。首页不等它：undefined 还没读到，null 读不到。want 不要就不读；网回来了再读一次 */
function useCourse(want: boolean): Course | null | undefined {
  const [got, set] = useState<Course | null | undefined>(kept ?? undefined), online = useOnline();
  // 他已经点了、声音还没出来的，等出了声再读，不抢它的网
  useEffect(() => { if (got || !want) return; let on = true; soon(() => { if (on) getCourse().then((c) => { kept = c; keepLessons(c.head.lessons); if (on) set(c); }, () => { if (on) set(null); }); }); return () => { on = false; }; }, [!!got, want, online]); // eslint-disable-line react-hooks/exhaustive-deps
  return got;
}
/**
 * 目录在手机里另存一份小的。整份课程不小，每次打开还要先去网上问有没有新的，慢的时候要几秒：等它，大卡就得先出对话、再变成课。
 * 有这一份，一打开就是下一节课。没有、存不进去的，照 useLessons 等一下
 */
const KEY = 'kiwari.lessons';
const savedLessons = (): Lessons | null => { try { return lessonsFrom(localStorage.getItem(KEY)); } catch { return null; } };
const keepLessons = (xs: Lessons) => { try { const s = JSON.stringify(xs); if (localStorage.getItem(KEY) !== s) localStorage.setItem(KEY, s); } catch { /* 存不进去，下次再等一下 */ } };
/** 上次看首页是什么样，只记在这回打开里 */
let seen: Seen | null = null;
/** 目录还没读到的时候，大卡空着等这么多毫秒 */
const HOLD = 800;
/**
 * 大卡该是下一节课的时候，给它目录；该是对话的，是 null。
 * 是哪一样，打开这一页的时候定，看着的时候不换。目录还没有的，大卡先空着（hold），读到了就出；到时候还没有、读不到，这一回照旧出对话，后来读到了也不换，下次来再是课
 */
function useLessons(learn: Learn, base: Base, course: Course | null | undefined, online: boolean): { lessons: Lessons | null; hold: boolean } {
  const [side] = useState(() => (FLAGS.basics ? sideOf(learn, base, seen) : 'talk')), [late, setLate] = useState(false);
  // 没网的时候不信存着的那份：课程真读得出来，才说得出「开始学」
  const [saved] = useState(() => (side === 'lesson' && !kept && online ? savedLessons() : null)), lessons = side === 'lesson' && !late ? course?.head.lessons ?? saved : null, hold = side === 'lesson' && !late && !lessons;
  useEffect(() => { seen = { t: Date.now(), did: didOf(base), side }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!hold) return; const x = setTimeout(() => setLate(true), course === null ? 0 : HOLD); return () => clearTimeout(x); }, [hold, course]);
  return { lessons, hold };
}
/** 并排的一块：整块点得动，去一页（to），或者当场做（onClick）。里面再有别的能点的（children），浮在上面。look（样子在 Home.css）：me 他自己开口的；on 学过的；wait 还没读到；hold 还不知道是哪一块，先空着；off 没网，打不开 */
function Way({ to, onClick, icon, name, line, look, children }: { to?: string; onClick?(): void; icon: string; name: string; line: string; look: string; children?: ReactNode }) {
  const inside = <><span className="hm-face"><Pix name={icon} size={44} /></span><b>{name}</b><small><Zh>{line}</Zh></small></>;
  return <div className={`box hm-way ${look}`}>{to ? <Link className="hm-to" to={to}>{inside}</Link> : <button type="button" className="hm-to" onClick={onClick}>{inside}</button>}{children}</div>;
}
/** 有词要复习才出，点了直接开始。没有红点，不写几个。只跟着课程：平常挂在课程那一块，大卡是课的时候在大卡底下 */
function WordsWait({ base, course, today }: { base: Base; course: Course | null | undefined; today: number }) {
  const phone = useCanSay(), wait = useMemo(() => !!course && wordsWait(base, course.words, Date.now(), phone), [base, course, today, phone]);
  return wait ? <Link className="hm-words" to="/basics/go">{common.names.wordReview}<ChevronRight size={18} aria-hidden="true" /></Link> : null;
}

/** 一个地方。寺子屋是横的一条（课程关了才在首页），样子在 Home.css */
const Spot = ({ no, off, bloom }: { no: number; off: boolean; bloom?: Bloom }) => (
  <Link className={`hm-spot${no === TEMPLE ? ' long' : ''}${off ? ' off' : ''}`} to={pathOf(no)} aria-label={spotName(no)}><ScenePic scene={no} lazy /><Sign no={no} /><Flowers no={no} bloom={bloom} /></Link>
);

/** 去听：接哪一段看 HomeCard.ts。要在点击里直接叫 */
function listen({ here, tip, k, way, clip }: Card) { if (here) go('/play'); else if (tip) playUnit(k, { clip, line: getLearn().clips[clip!]?.stop }); else if (way === 'start') playUnit(FIRST_UNIT); else resumeLast(); }
/** 去学这一节。先垫一层课程页：这一节里的「返回课程」，回的真是课程。没有录音的词靠手机念，iPhone 要在点击里先叫醒 */
function learnIt(id: string) { readyToSay(); go('/basics'); go(`/basics/lesson/${id}`); }

/**
 * 大卡：画、名字、一行小字、绿的键，整块都能点。正在放的时候也在，不然页面会跳。
 * lesson 有，就是下一节课，键下面一行去目录和词汇复习；没有，是 talk 那件事。最底下有时多一行，一次只一行。hold 空着等，占着课的那么高
 */
function Top({ talk, lesson, words, hold, today }: { talk: Card | null; lesson?: Lessons[number]; words: ReactNode; hold: boolean; today: number }) {
  const learn = useLearn(), online = useOnline(), have = useSavedClips(), clip = talk && !talk.here && !hold ? talk.clip : undefined, id = lesson?.id;
  // 没网的时候，放不出来的不提
  const hint = useMemo(() => homeHint(learn, Date.now(), (u) => online || canPlay(u, have, learn)), [learn, online, have, today]);
  const start = id ? () => learnIt(id) : talk && !hold ? () => listen(talk) : false;
  useKeys({ Enter: start });
  // 点了马上出声、马上有字：要放的那段、要学的那节先读好
  useEffect(() => { if (!clip) return; const x = setTimeout(() => deck.warm(clip), 250); return () => clearTimeout(x); }, [clip]);
  useEffect(() => { if (!id) return; const x = setTimeout(() => void getLesson(id).catch(() => {}), 250); return () => clearTimeout(x); }, [id]);
  if (!talk && !lesson && !hint) return null;
  return (
    <div className={`box hm-card${hold ? ' hold' : ''}`}>
      {start || hold ? <Settle on={id ?? `${talk?.k}/${talk?.way}/${hold}`}><button type="button" className="hm-go" onClick={start || undefined} data-main>{lesson ? <Inside key="lesson" scene={TEMPLE} name={home.lesson.title(lesson.title)} line={<Point>{lesson.point}</Point>} go={home.lesson.start} /> : talk ? <Talk card={talk} /> : null}</button></Settle> : null}
      {lesson || hold ? <div className="hm-side"><Link to="/basics">{basics.tabs.lessons}<ChevronRight size={18} aria-hidden="true" /></Link>{lesson ? words : null}</div> : null}
      {hint ? <More hint={hint} /> : null}
    </div>
  );
}
const GO = { start: common.names.start, resume: common.names.resume, drill: common.names.drill, again: common.replay };
/** 「便利店 · 结账」；一个地方随机播放的，「便利店 · 随机播放」 */
const titleOf = (k: string) => (UNITS[k] ? nameOf(k) : mixOf(Number(k.slice(1))));
function Talk({ card }: { card: Card }) {
  const { k, way } = card, unit = UNITS[k], line = lineOf(card);
  return <Inside key={k} scene={unit?.scene ?? Number(k.slice(1))} unit={unit?.id} name={titleOf(k)} line={line ? <Zh>{line}</Zh> : null} go={GO[way]} />;
}
const Inside = ({ scene, unit, name, line, go }: { scene: number; unit?: string; name: string; line: ReactNode; go: string }) => <>
  <ScenePic scene={scene} unit={unit} />
  <span className="hm-in"><strong><Zh>{name}</Zh></strong>{line ? <small>{line}</small> : null}<span className="btn primary wide">{go}</span></span>
</>;
/** 这一节教的那一处，日文：〜ます／〜ました。只在「／」「・」后面换行，跟课程页一样 */
const Point = ({ children }: { children: string }) => <span className="hm-point" lang="ja">{children.split(/(?<=[／・])/).map((x, i) => <span key={i}>{x}</span>)}</span>;
const More = ({ hint: h }: { hint: Hint }) => (
  <Link className="hm-more" to={h.to === 'try' ? `/try/${h.unit}` : '/review/go'}>
    <Pix name={h.to === 'try' ? thing(h.unit).icon : 'notebook'} size={32} /><b>{h.to === 'try' ? home.tryNew(thing(h.unit).name) : home.last(h.what, h.when)}</b><ChevronRight size={20} aria-hidden="true" />
  </Link>
);
