/** 首页：最上面一张大卡，只答「现在点哪里」；紧跟着并排两块，课程（补词和语法）、口语（练开口）；下面是方图，按生活分六组。不问问题，不替他挑别的 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { useCanSay } from '../audio';
import { common, home } from '../copy';
import { UNITS } from '../content';
import { getCourse } from '../course';
import { dayNo } from '../engine/day';
import { FLAGS } from '../flags';
import { useSavedClips } from '../offline';
import { deck, useDeck } from '../play/deck';
import { playUnit, resumeLast } from '../play/open';
import { soon } from '../quiet';
import { bloomsOf, homeHint, type Bloom, type Hint } from '../review/home';
import { go } from '../router';
import { useBase, useLearn, type Base } from '../store';
import { Link, Pix, Zh } from '../ui';
import InstallHint from '../ui/InstallHint';
import { useKeys } from '../ui/keys';
import { Settle } from '../ui/settle';
import { mixOf, nameOf, pathOf, ScenePic } from '../world';
import { useOnline, useSavedScenes } from '../world/saved';
import { thing } from '../world/things';
import { Flowers, Sign, spotName } from '../world/Town';
import { begun, canPlay, cardOf, courseLine, FIRST_UNIT, GROUPS, lineOf, TEMPLE, wordsWait, type Card } from './HomeCard';
import './Home.css';

export default function Home() {
  const learn = useLearn(), v = useDeck(), online = useOnline(), saved = useSavedScenes(), have = useSavedClips(), lit = online ? null : saved, blooms = useMemo(() => bloomsOf(learn), [learn]);
  // 没网的时候，放不出来的，大卡不出
  const card = cardOf(learn, v), can = online || card.here || canPlay(card.k, have, learn), today = useToday();
  // 学过的才读课程；没网的时候都读一下，读得出来的才亮着
  const base = useBase(), on = begun(base), course = useCourse(FLAGS.basics && (!online || on)), learnable = online || !!course;
  const spot = (no: number) => <Spot key={no} no={no} off={!!lit && !lit.includes(no)} bloom={blooms[no]} />;
  return (
    <main className="page wide hm">
      <h1 className="vh">{common.app}</h1>
      {lit ? <p className="hm-off" role="status">{lit.length || can || course ? home.lit : home.off}</p> : null}
      <Top card={can ? card : null} today={today} />
      {FLAGS.basics ? <div className="hm-ways">
        <Way to="/basics" icon="wen-point" name={common.names.basics} line={courseLine(base, course?.head ?? null)} look={!learnable ? 'off' : !on ? '' : course ? 'on' : 'on wait'}><WordsWait base={base} course={course} today={today} /></Way>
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
/** 课程的目录和词。首页不等它：还没读到、读不到都是 null。want 不要就不读；网回来了再读一次 */
function useCourse(want: boolean): Course | null {
  const [got, set] = useState(kept), online = useOnline();
  // 他已经点了、声音还没出来的，等出了声再读，不抢它的网
  useEffect(() => { if (got || !want) return; let on = true; soon(() => { if (on) getCourse().then((c) => { kept = c; if (on) set(c); }, () => {}); }); return () => { on = false; }; }, [got, want, online]);
  return got;
}
/** 并排的一块：整块点得动。里面再有别的能点的（children），浮在上面。look（样子在 Home.css）：me 他自己开口的；on 学过的；wait 还没读到；off 没网，打不开 */
const Way = ({ to, icon, name, line, look, children }: { to: string; icon: string; name: string; line: string; look: string; children?: ReactNode }) => (
  <div className={`box hm-way ${look}`}>
    <Link className="hm-to" to={to}><span className="hm-face"><Pix name={icon} size={44} /></span><b>{name}</b><small><Zh>{line}</Zh></small></Link>
    {children}
  </div>
);
/** 有词要复习才出，点了直接开始。没有红点，不写几个 */
function WordsWait({ base, course, today }: { base: Base; course: Course | null; today: number }) {
  const phone = useCanSay(), wait = useMemo(() => !!course && wordsWait(base, course.words, Date.now(), phone), [base, course, today, phone]);
  return wait ? <Link className="hm-words" to="/basics/go">{common.names.wordReview}</Link> : null;
}

/** 一个地方。寺子屋是横的一条（课程关了才在首页），样子在 Home.css */
const Spot = ({ no, off, bloom }: { no: number; off: boolean; bloom?: Bloom }) => (
  <Link className={`hm-spot${no === TEMPLE ? ' long' : ''}${off ? ' off' : ''}`} to={pathOf(no)} aria-label={spotName(no)}><ScenePic scene={no} lazy /><Sign no={no} /><Flowers no={no} bloom={bloom} /></Link>
);

/** 大卡：这件事的画、名字、一行小字、绿的键，整块都能点。正在放的时候也在，不然页面会跳。底下有时多一行，一次只一行 */
function Top({ card, today }: { card: Card | null; today: number }) {
  const learn = useLearn(), online = useOnline(), have = useSavedClips(), clip = card && !card.here ? card.clip : undefined;
  // 没网的时候，放不出来的不提
  const hint = useMemo(() => homeHint(learn, Date.now(), (u) => online || canPlay(u, have, learn)), [learn, online, have, today]);
  const start = () => { if (card?.here) go('/play'); else if (card?.way === 'start') playUnit(FIRST_UNIT); else resumeLast(); };
  useKeys({ Enter: !!card && start });
  // 点了马上出声：要放的那段先读好
  useEffect(() => { if (!clip) return; const x = setTimeout(() => deck.warm(clip), 250); return () => clearTimeout(x); }, [clip]);
  if (!card && !hint) return null;
  return (
    <div className="box hm-card">
      {card ? <Settle on={`${card.k}/${card.way}`}><button type="button" className="hm-go" onClick={start} data-main><Inside card={card} /></button></Settle> : null}
      {hint ? <More hint={hint} /> : null}
    </div>
  );
}
const GO = { start: common.names.start, resume: common.names.resume, drill: common.names.drill, again: common.replay };
function Inside({ card }: { card: Card }) {
  const { k, way } = card, unit = UNITS[k], scene = unit?.scene ?? Number(k.slice(1)), line = lineOf(card);
  return <>
    <ScenePic key={k} scene={scene} unit={unit?.id} />
    <span className="hm-in"><strong><Zh>{unit ? nameOf(k) : mixOf(scene)}</Zh></strong>{line ? <small><Zh>{line}</Zh></small> : null}<span className="btn primary wide">{GO[way]}</span></span>
  </>;
}
const More = ({ hint: h }: { hint: Hint }) => (
  <Link className="hm-more" to={h.to === 'try' ? `/try/${h.unit}` : '/review/go'}>
    <Pix name={h.to === 'try' ? thing(h.unit).icon : 'notebook'} size={32} /><b>{h.to === 'try' ? home.tryNew(thing(h.unit).name) : home.last(h.what, h.when)}</b><ChevronRight size={20} aria-hidden="true" />
  </Link>
);
