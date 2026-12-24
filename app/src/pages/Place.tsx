/** 一个地方：/scene/5 整个地方，/unit/5.3 是同一页、先挑好那件事。挑对话、听这些、几样工具、照这样挑出来的对话 */
import { Fragment, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  ArrowLeft, AudioLines, Bookmark, Check, ChevronDown, ChevronRight, ChevronUp, Download, Info, Languages, ListChecks, MessageCircle, MessageCircleQuestion, MessagesSquare, MicVocal, Play, Plus, SlidersHorizontal, WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { SCENES, UNITS, unitOf } from '../content';
import { common, find, place as words } from '../copy';
import { countOf, headOf, isLong, progress, sceneNoOf, setFilter, setMix, spotOf, startOf, sureClips, toggleLater } from '../engine';
import { canSave, sizeOf, useSaved, useSavedClips } from '../offline';
import { deck } from '../play/deck';
import { wayLine } from '../play/now';
import { listFor, playFilter, ready } from '../play/open';
import { WAYS } from '../play/steps';
import { Filters } from '../play/Filters';
import { SaveOffline } from '../play/SaveOffline';
import { back, go } from '../router';
import { Kbd } from '../steps/practice';
import { setPrefs, update, useLearn } from '../store';
import type { ClipHead, ClipState, Filter, Learn, LongHead, UnitHead } from '../types';
import { Btn, IconBtn, LevelTag, Link, Sheet, UnitIcon, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { grave, Head, ScenePic } from '../world';
import { useOnline, useSavedScenes, useStored } from '../world/saved';
import { Sign } from '../world/Town';
import { cx, Missing, useKeepScroll, useKept } from './ca-kit';
import { ALSO, hasTool, narrow, pickedIn, TOGETHER, TOOLS, toolPath, windowOf, WORK, type Tool } from './place-kit';
import './Place.css';

export default function PlacePage({ scene, unit }: { scene?: number; unit?: string }) {
  const no = unit ? UNITS[unit]?.scene : scene;
  return no !== undefined && SCENES.some((s) => s.no === no) ? <Page no={no} unit={unit} /> : <Missing />;
}

/** 一次列出几段 */
const FEW = 12, MORE = 30;

function Page({ no, unit }: { no: number; unit?: string }) {
  useKeepScroll();
  const learn = useLearn(), s = SCENES.find((x) => x.no === no)!, { levels, fresh, order } = spotOf(learn, no);
  // 挑了哪几件只跟着这一页；难度、顺序每个地方各记各的，拨到哪就停在哪
  const [places, setPlaces] = useKept<string[]>('pcPlaces', [unit ?? String(no)]), [seed, setSeed] = useKept('pcSeed', 0), [open, setOpen] = useKept('pcOpen', false);
  const f = useMemo<Filter>(() => ({ places, levels, fresh, order }), [places, levels, fresh, order]);
  const change = (n: Filter) => {
    if (n.places !== f.places) setPlaces(n.places);
    if (n.order === 'rand' && f.order !== 'rand') setSeed(Math.floor(Math.random() * 1e6));
    update((l) => setFilter(l, n));
  };
  // 手帐里记过的词排在前面，要先读一份索引；读到以后再排一次，眼前的跟放的才是同一张
  const [has, setHas] = useState(false);
  useEffect(() => ready(order, () => setHas(true)), [order]);
  const list = useMemo(() => listFor(f, seed), [f, seed, learn, has]), ids = useStored(list), at = startOf(learn, ids); // eslint-disable-line react-hooks/exhaustive-deps
  const { on, all } = pickedIn(no, f), here = countOf(learn, { places: [String(no)], levels: [], fresh: false }), { secs } = countOf(learn, f);
  /** 挑的这几件都没有对话，只有题 */
  const quiz = !all && on.every((h) => !h.clips.length), start = () => { if (ids.length) playFilter(f, { seed, id: ids[at] }); };
  // 没网，这里一段都没存：点了只会放不出来，还把正在听的那张列表换掉。改成放得出来的几处
  const online = useOnline(), have = useSavedClips(), saved = useSavedScenes(), dead = !online && !quiz && ids.length > 0 && !ids.some((id) => have.has(id));
  const startSaved = () => playFilter({ ...f, places: saved.map(String) }, { mix: true }) || playFilter({ places: saved.map(String), levels: [], fresh: false, order: 'mix' }, { mix: true });
  useKeys({ Enter: !quiz && ids.length > 0 && (dead ? saved.length > 0 && startSaved : start) });
  // 条件展开以后往下翻，上面的大按钮看不见了：底下固定一个一样的，挑完就能点
  const [goBtn, away] = useAway(open && !quiz && !dead && ids.length > 0);
  const label = <><Play size={22} fill="currentColor" aria-hidden="true" /><span>{words.play}<small>{at ? words.sumFrom(ids.length, at + 1) : words.sum(ids.length, secs)}</small></span></>;
  // 「听这些」要从哪段开始，先把那段读好，点了马上出声。改条件的时候等他停下来；省流量的不读
  const first = quiz ? undefined : ids[at];
  useEffect(() => { if (!first || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return; const t = setTimeout(() => deck.warm(first), 250); return () => clearTimeout(t); }, [first]);
  return (
    <main className="page wide pc">
      <div className="pc-side">
        <header className="pc-head">
          <ScenePic scene={no} className="pic" />
          <Link className="pc-back" to="/" onGo={() => back('/')} aria-label={common.back} title={common.back}><ArrowLeft size={22} aria-hidden="true" /></Link>
          <Save places={[String(no)]} ids={list} />
          <Sign no={no} />
          <h1><Zh>{s.name}</Zh></h1>
          <p>{here.all ? words.total(here.all, here.heard) : null}</p>
        </header>
        <Offline no={no} />
        <div ref={goBtn}>{quiz ? null : dead ? (
          saved.length ? <Btn kind="primary" wide data-main className="pc-go" onClick={startSaved}><Play size={22} fill="currentColor" aria-hidden="true" /><span>{words.playSaved(saved.map((x) => words.signs[x]))}</span></Btn> : null
        ) : ids.length ? (
          <Btn kind="primary" wide data-main className="pc-go" onClick={start}>{label}<Kbd>↵</Kbd></Btn>
        ) : <None f={f} change={change} scene={no} />}</div>
        {dead ? null : <Now f={f} units={all ? [] : on} open={open} onClick={() => setOpen(!open)} />}
        <div className={cx('pc-pick', open && !dead && 'open')} id="pc-pick">
          <WayRow />
          <Filters value={f} onChange={change} places={no} />
          <button type="button" className="pc-add" onClick={() => { update((l) => setMix(l, f)); go('/find?pick=1'); }}><Plus size={18} aria-hidden="true" />{words.morePlaces}</button>
        </div>
        {away ? <div className="pc-foot"><Btn kind="primary" wide className="pc-go" onClick={start}>{label}</Btn></div> : null}
        {!all && on.some((h) => WORK.includes(h.id)) ? <p className="pc-note"><Info size={18} aria-hidden="true" /><span><Zh>{words.work}</Zh></span></p> : null}
      </div>
      <div className="pc-main">
        {quiz ? <Quiz heads={on} /> : <Tools heads={on} f={f} no={no} />}
        <Also scene={no} />
        {quiz || dead || !ids.length ? null : <List ids={ids} at={at} f={f} seed={seed} several={on.length > 1} />}
        <Sure no={no} />
      </div>
    </main>
  );
}

/** 这个东西滚出屏幕上面了没有。on 是假的时候不看 */
function useAway(on: boolean): [RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement>(null), [away, set] = useState(false);
  useEffect(() => {
    if (!on || !ref.current) { set(false); return; }
    const o = new IntersectionObserver(([x]) => set(!x.isIntersecting), { rootMargin: '-60px 0px 0px' }); o.observe(ref.current);
    return () => o.disconnect();
  }, [on]);
  return [ref, away];
}
/** 「基础、常见 · 一句一停」：只在点的两边换行 */
const Bits = ({ of }: { of: string[] }) => <>{of.map((x, i) => <Fragment key={x}>{i ? ' · ' : null}<i>{x}</i></Fragment>)}</>;
/** 现在怎么放。平常的连着听不出；别的写清楚，免得躺下才发现放一句就停，点一下换回来 */
function WayRow() {
  const { way } = useLearn().prefs, now = wayLine(way), t = words.way;
  return now ? <div className="pc-way"><p><b>{t.name}</b><Bits of={now.split(' · ')} /></p><Btn small onClick={() => setPrefs({ way: { ...WAYS.flow, rest: way.rest } })}>{t.flow}</Btn></div> : null;
}

/** 现在挑的是哪些，一行写完；点开才是全部条件。电脑上地方够，条件一直开着，这一行不出 */
function Now({ f, units, open, onClick }: { f: Filter; units: UnitHead[]; open: boolean; onClick(): void }) {
  const t = words.now, quiz = units.length > 0 && units.every((h) => !h.clips.length), tight = !quiz && narrow(f), name = f.levels.length ? t.levels(f.levels.map((w) => common.levels[w].name)) : t.allLevels;
  const what = units.length > 1 ? t.units(units.length) : units[0]?.name;
  const names = f.levels.map((w) => common.levels[w].name), wide = [f.levels.length || !f.fresh ? name : '', f.fresh ? t.fresh : ''].filter(Boolean).join('、');
  // 「轮着来」、连着听是平常的样子，不写；换过的才写
  const bits = [what, quiz ? '' : tight && !what ? t.only(names, f.fresh) : wide, quiz || f.order === 'mix' ? '' : words.filters.orders[f.order], quiz ? '' : wayLine(useLearn().prefs.way)].filter(Boolean).flatMap((x) => x!.split(' · ')), text = bits.join(' · ');
  return <button type="button" className={cx('pc-now', tight && 'tight')} aria-expanded={open} aria-controls="pc-pick" aria-label={t.open(text)} onClick={onClick}><SlidersHorizontal size={18} aria-hidden="true" /><span><Bits of={bits} /></span><ChevronDown size={20} aria-hidden="true" /></button>;
}

/** 画的右上角：存到手机。存好了变成「没网也能听」 */
function Save({ places, ids }: { places: string[]; ids: string[] }) {
  const s = useSaved(places), [open, setOpen] = useState(false), t = find.save, name = matchMedia('(pointer:coarse)').matches ? t.phone.name : t.pc.name;
  if (!canSave() || !sizeOf(places).clips) return null;
  return (
    <>
      <button type="button" className={cx('pc-save', s.at)} aria-haspopup="dialog" onClick={() => setOpen(true)}>{s.at === 'done' ? <Check size={18} strokeWidth={2.6} aria-hidden="true" /> : <Download size={18} aria-hidden="true" />}{s.at === 'done' ? t.done : s.at === 'busy' ? `${s.clips} / ${s.all}` : s.at === 'some' && s.clips ? t.part(s.clips) : name}</button>
      {open ? <Sheet title={name} onClose={() => setOpen(false)}><SaveOffline places={places} ids={ids} titled /></Sheet> : null}
    </>
  );
}
/** 没网，这里又没存：说清楚，给几个能听的地方 */
function Offline({ no }: { no: number }) {
  const on = useOnline(), here = useSaved([String(no)]), saved = useSavedScenes(), t = common.offline;
  if (on || here.at === 'look' || here.at === 'done') return null;
  return <p className="pc-note" role="status"><WifiOff size={18} aria-hidden="true" /><span>{here.clips ? t.part(here.clips) : t.here}{here.clips ? null : saved.length ? <><br />{t.can}{saved.map((x) => <Link key={x} to={`/scene/${x}`}>{words.signs[x]}</Link>)}</> : <><br />{t.none}</>}</span></p>;
}
/** 点过「会了」的：列表里没有，去听过的里找得到、放得回来 */
function Sure({ no }: { no: number }) {
  const n = sureClips(useLearn()).filter((id) => { const h = headOf(id); return h && 'units' in h ? (h as LongHead).units.some((u) => UNITS[u]?.scene === no) : sceneNoOf(id) === no; }).length;
  return n ? <Link className="pc-sure" to="/records?show=sure">{words.sure(n)}<ChevronRight size={18} aria-hidden="true" /></Link> : null;
}

/** 一段也没有：给一个点了真会有的 */
function None({ f, change, scene }: { f: Filter; change(f: Filter): void; scene: number }) {
  const learn = useLearn(), t = words.none;
  const ways: [string, Filter][] = [[t.fresh, { ...f, fresh: false }], [t.levels, { ...f, levels: [] }], [t.places, { ...f, places: [String(scene)] }], [t.levels, { ...f, fresh: false, levels: [] }]];
  const way = ways.find(([, n]) => countOf(learn, n).all);
  return <div className="pc-none" role="status"><p>{t.text}</p>{way ? <Btn small onClick={() => change(way[1])}>{way[0]}</Btn> : null}</div>;
}

/* ---------- 工具 ---------- */
const LOOK: Record<Exclude<Tool, 'talk'>, LucideIcon> = { phrases: MessageCircleQuestion, words: AudioLines, mine: MicVocal, quick: MessagesSquare, quiz: ListChecks };
/** 挑了几件就带着几件去。做题、找文桑聊一次只能一件，不止一件时先问是哪件 */
function Tools({ heads, f, no }: { heads: UnitHead[]; f: Filter; no: number }) {
  const learn = useLearn(), [ask, setAsk] = useState<Tool | null>(null), t = words.tools;
  // 「会听到的词」跟「对方会怎么说」是同一页：两样都有，合成一个
  const both = heads.some((h) => hasTool(h, 'phrases')), xs = TOOLS.map((k) => ({ k, us: heads.filter((h) => hasTool(h, k) || (k === 'phrases' && both && hasTool(h, 'words'))) })).filter((x) => x.us.length && !(both && x.k === 'words'));
  const now = xs.find((x) => x.k === ask), tap = (k: Tool, us: UnitHead[]) => { if (us.length > 1 && !TOGETHER.has(k)) setAsk(k); else go(toolPath(us, k, learn, f)); };
  return (
    <>
      <ul className="pc-tools" aria-label={t.title}>
        {xs.map(({ k, us }) => {
          const Icon = k === 'talk' ? null : LOOK[k];
          return <li key={k}><button type="button" aria-haspopup={us.length > 1 && !TOGETHER.has(k) ? 'dialog' : undefined} onClick={() => tap(k, us)}>{Icon ? <Icon size={22} strokeWidth={1.8} aria-hidden="true" /> : us.every((h) => grave(h.id)) ? <MessageCircle size={22} strokeWidth={1.8} aria-hidden="true" /> : <Head name="wen" size={26} />}<span>{t[k]}</span></button></li>;
        })}
        <li><button type="button" onClick={() => go(`/find?say=1&at=${no}`)}><Languages size={22} strokeWidth={1.8} aria-hidden="true" /><span>{t.say}</span></button></li>
      </ul>
      {now ? (
        <Sheet title={t.which(t[now.k])} onClose={() => setAsk(null)}>
          <ul className="pc-which">{now.us.map((h) => <li key={h.id}><Link to={toolPath([h], now.k, learn, f)}><UnitIcon head={h} /><strong><Zh>{h.name}</Zh></strong><ChevronRight size={20} aria-hidden="true" /></Link></li>)}</ul>
        </Sheet>
      ) : null}
    </>
  );
}

const quizOf = (learn: Learn, h: UnitHead): [number, number, number] => { const p = progress(learn, h), x = h.tests ? p.tests : p.bank; return [x.all, x.done, x.right]; };
/** 价格、片假名这些只有题 */
function Quiz({ heads }: { heads: UnitHead[] }) {
  const learn = useLearn(), one = heads.length === 1 ? heads[0] : null;
  return (
    <section className="pc-quiz">
      <p className="muted">{words.onlyQuiz}</p>
      {one ? <Btn kind="primary" wide data-main className="pc-go" onClick={() => go(`/unit/${one.id}/bank`)}><ListChecks size={22} aria-hidden="true" /><span>{common.names.quiz}<small>{words.quiz.count(...quizOf(learn, one))}</small></span></Btn> : <ul className="pc-which card">{heads.map((h) => <li key={h.id}><Link to={`/unit/${h.id}/bank`}><UnitIcon head={h} /><strong><Zh>{h.name}</Zh></strong><ChevronRight size={20} aria-hidden="true" /></Link></li>)}</ul>}
    </section>
  );
}

/* ---------- 挑出来的对话 ---------- */
/** 顺序固定，听过的留在原位；前面听过很多时从接着放的那段附近露起，免得每次都要往下翻 */
function List({ ids, at, f, seed, several }: { ids: string[]; at: number; f: Filter; seed: number; several: boolean }) {
  const learn = useLearn(), [n, setN] = useKept('pcRows', FEW), [all, setAll] = useKept('pcAll', false), from = all ? 0 : windowOf(at), rest = ids.slice(from), shown = rest.length <= n + 2 ? rest : rest.slice(0, n);
  return (
    <section aria-labelledby="pc-list">
      <h2 className="pc-h2" id="pc-list">{words.list}<small>{words.listAbout}</small></h2>
      <div className="card pc-rows">
        {from ? <button type="button" className="pc-up" onClick={() => setAll(true)}><ChevronUp size={18} aria-hidden="true" />{words.before(from)}</button> : null}
        <ol start={from + 1}>{shown.map((id, i) => <Row key={id} n={from + i + 1} c={headOf(id)!} st={learn.clips[id]} here={at > 0 && from + i === at} several={several} onGo={() => playFilter(f, { id, seed })} />)}</ol>
      </div>
      {shown.length < rest.length ? <button type="button" className="ca-more" onClick={() => setN(n + MORE)}>{words.moreRows(Math.min(MORE, rest.length - n))}<ChevronDown size={18} aria-hidden="true" /></button> : null}
    </section>
  );
}
/** 没听过的写场合，标题常常就是答案；听过的写标题，下面再写场合，两个名字对得上 */
function Row({ n, c, st, here, several, onGo }: { n: number; c: ClipHead; st?: ClipState; /** 「听这些」从这一段开始 */ here: boolean; several: boolean; onGo(): void }) {
  const long = isLong(c.id), unit = long ? '' : UNITS[unitOf(c.id)].name, heard = !!st?.heard, later = !!st?.later, name = c.s || unit;
  return (
    <li className={cx('ca-clip', here && 'here')}>
      <Link className="ca-grow pc-row" to={`/play/${c.id}`} onGo={onGo} aria-label={words.rowLabel(name)}>
        <i aria-hidden="true">{here ? <Play size={16} fill="currentColor" /> : n}</i>
        <span>
          <strong><Zh>{name}</Zh></strong>
          <small>
            {here ? <b className="go">{words.here}</b> : null}{st?.stop ? <b className="stop">{words.stopped(st.stop + 1)}</b> : null}{long ? <b>{common.levels.long.name}</b> : <LevelTag lv={c.lv} />}{c.sec ? <span>{common.length(c.sec)}</span> : null}
            {several && unit && unit !== name ? <span className="unit">{unit}</span> : null}{heard ? <span className="ok"><Check size={15} strokeWidth={2.6} aria-hidden="true" />{words.marks.heard}</span> : null}
          </small>
        </span>
      </Link>
      <IconBtn className={cx('ca-later', later && 'on')} label={words.laterFor(name)} aria-pressed={later} onClick={() => update((l) => toggleLater(l, c.id, Date.now()))}><Bookmark size={20} fill={later ? 'currentColor' : 'none'} /></IconBtn>
    </li>
  );
}

/** 走进居酒屋的人会来找「点酒」，它归在定食屋里 */
function Also({ scene }: { scene: number }) {
  return ALSO[scene] ? <ul className="pc-which pc-also card" aria-label={words.also.title}>{ALSO[scene].map((u) => <li key={u}><Link to={`/unit/${u}`}><UnitIcon head={UNITS[u]} /><span className="ca-grow"><strong><Zh>{UNITS[u].name}</Zh></strong><small>{words.also.at(words.signs[UNITS[u].scene], UNITS[u].clips.length)}</small></span><ChevronRight size={20} aria-hidden="true" /></Link></li>)}</ul> : null;
}
