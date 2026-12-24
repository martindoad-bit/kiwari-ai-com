/**
 * 找 /find?q=…：搜句子、词、事、对话、问法；没在搜的时候，按条件挑对话，和全部的事。
 * ?say=1 直接打开「日语怎么说」，&at=5 是从诊所来的；?pick=1 直接到「挑对话」。
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { BookmarkCheck, BookmarkPlus, Check, ChevronDown, ChevronRight, ChevronUp, Headphones, MessageCircleQuestion, Play, Search, Square, WifiOff, X } from 'lucide-react';
import type { About } from '../ai';
import { Badge } from '../ai/parts';
import { whyFailed } from '../audio';
import { getAsks, getClip, getRefs, getSays, getWords, SCENES, UNIT_ORDER, UNITS, unitOf, type AskHead } from '../content';
import { askName, common, find, phrases, place as placeWords } from '../copy';
import { countOf, dayNo, dropGroup, headOf, isLong, poolOf, saveGroup, sceneNoOf, setMix, startOf } from '../engine';
import type { NewNote } from '../notes';
import { Filters } from '../play/Filters';
import { useSaved, useSavedClips } from '../offline';
import { listFor, playAll, playFilter, playList, ready } from '../play/open';
import { SaveOffline } from '../play/SaveOffline';
import { later } from '../quiet';
import { replace, usePath } from '../router';
import { getLearn, update, useLearn } from '../store';
import AskSheet from '../study/AskSheet';
import WordSheet from '../study/WordSheet';
import type { Clip, ClipHead, Filter, Learn } from '../types';
import { Btn, IconBtn, Ja, Link, Loading, toast, UnitIcon, Zh } from '../ui';
import type { Spot } from '../ui/Tap';
import { ScenePic, signOf } from '../world';
import { useOnline, useStored } from '../world/saved';
import { dayLabel } from './book-kit';
import { ClipRow, countText, cx, GoRow, HornBtn, KeepFound, rowSound, UnitRow, useKeepScroll, useKept, useOne, warm, type One } from './ca-kit';
import { dictOf, findAsks, findClips, findEntries, findLines, findNear, findUnits, getIndex, heardIn, isSentence, placeOf, show, soundOf, spotIn, spotZh, terms, tooShort, type Dict, type Entry, type Index, type Near, type Query, type Shown } from './ca-search';
import { groupName, sameFilter } from './find-kit';
import HowToSay, { wroteToday } from './HowToSay';
import { ALSO, windowOf } from './place-kit';
import './Find.css';

export default function Find() {
  const path = usePath(), asked = new URLSearchParams(path.split('?')[1] ?? ''), inUrl = asked.get('q') ?? '', at = asked.get('at') ?? '', from = UNITS[at] || SCENES.some((s) => String(s.no) === at) ? at : undefined;
  const [text, setText] = useState(inUrl);
  /** 正在找的词。输入法还没选好字时不更新 */
  const [q, setQ] = useState(inUrl);
  const synced = useRef(inUrl), box = useRef<HTMLInputElement>(null);
  // 词写进地址，点进去再返回还在；再点一下「找」回到空的
  useEffect(() => { if (inUrl !== synced.current) { synced.current = inUrl; setText(inUrl); setQ(inUrl); } }, [inUrl]);
  useEffect(() => {
    const t = setTimeout(() => {
      const s = q.trim();
      if (s === synced.current) return;
      synced.current = s; replace(s ? `/find?q=${encodeURIComponent(s)}` : '/find');
    }, 350);
    return () => clearTimeout(t);
  }, [q]);
  useKeepScroll();
  // 先读好，打字的时候已经好了；网慢时等第一段录音出了声再读，点到搜索框就马上读
  useEffect(() => later(readAll), []);
  const type = (s: string) => { setText(s); setQ(s); };

  return (
    <main className="page fd">
      <h1 className="h1">{find.title}</h1>
      <p className="fd-hint" id="fd-hint">{find.hint}</p>
      <form className="fd-box" role="search" onSubmit={(e) => { e.preventDefault(); box.current?.blur(); }}>
        <Search size={20} aria-hidden="true" />
        <input ref={box} type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label={find.title} aria-describedby="fd-hint" value={text} onFocus={() => void readAll()}
          onChange={(e) => { setText(e.target.value); if (!(e.nativeEvent as InputEvent).isComposing) setQ(e.target.value); }}
          onCompositionEnd={(e) => setQ(e.currentTarget.value)} />
        {text ? <IconBtn label={find.clear} onClick={() => { type(''); box.current?.focus(); }}><X size={20} /></IconBtn> : null}
      </form>
      {q.trim() ? <Results text={q.trim()} /> : <Browse key={path} say={asked.has('say')} at={from} pick={asked.has('pick')} />}
    </main>
  );
}

/* ---------- 找到的 ---------- */
type Tab = 'all' | 'lines' | 'units' | 'clips' | 'asks';
/** 「全部」里每一块先列几个；只看一块时一次多列几个 */
const FIRST = { lines: 8, units: 3, clips: 3, asks: 3 }, STEP = 30;
const NONE: Near = { hits: [], by: 'sound' };
function useOnce<T>(get: () => Promise<T>): T | null {
  const [x, set] = useState<T | null>(null);
  useEffect(() => { let on = true; get().then((v) => on && set(v), () => {}); return () => { on = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return x;
}
/** 搜索用的几个大文件 */
const readAll = () => getIndex().then(getDict).catch(() => {});
let dict: Promise<Dict> | null = null;
const getDict = () => { dict ??= Promise.all([getWords(), getSays(), getRefs()]).then((x) => dictOf(...x)); dict.catch(() => { dict = null; }); return dict; };

function Results({ text }: { text: string }) {
  const learn = useLearn(), one = useOne(), slow = useDeferredValue(text), ts = useMemo(() => terms(slow), [slow]), words = useOnce(getDict), asks = useOnce(getAsks);
  const [index, setIndex] = useState<Index | null>(null), [failed, setFailed] = useState(false), [again, setAgain] = useState(0);
  useEffect(() => {
    let on = true; setFailed(false);
    getIndex().then((x) => on && setIndex(x), () => on && setFailed(true));
    return () => { on = false; };
  }, [again]);

  const short = tooShort(ts), units = useMemo(() => (short ? [] : findUnits(ts, signOf)), [ts, short]), clips = useMemo(() => (short ? [] : findClips(ts)), [ts, short]);
  const hits = useMemo(() => (index ? findLines(index, ts, units, words ?? undefined) : []), [index, ts, units, words]);
  const near = useMemo(() => (index && !short && hits.length < 3 ? findNear(index, ts, hits) : NONE), [index, ts, hits, short]);
  // 边听边学，记录会变；眼前这张列表不跟着跳
  const [clipsHeard] = useState(() => getLearn().clips), at = useMemo(() => heardIn(clipsHeard), [clipsHeard]);
  const lines = useMemo(() => show(hits, at), [hits, at]), alike = useMemo(() => show(near.hits, at), [near, at]), every = useMemo(() => [...lines, ...alike], [lines, alike]);
  const nearQ = useMemo(() => (near.by === 'sound' ? ts : terms(near.by)), [near, ts]), sound = useMemo(() => (index ? soundOf(ts, index) : []), [ts, index]), entries = useMemo(() => (words && !short ? findEntries(ts, words, index ?? undefined) : []), [words, ts, index, short]);
  const places = useMemo(() => units.filter((u) => !u.clip).map((u) => u.head), [units]), asked = useMemo(() => (asks && !short ? findAsks(asks, ts, hits) : []), [asks, ts, hits, short]);

  const [tab, setTab] = useKept<Tab>('fdTab', 'all'), [more, setMore] = useKept('fdMore', STEP), was = useRef(slow);
  useEffect(() => { if (was.current !== slow) { was.current = slow; setTab('all'); setMore(STEP); one.stop(); } });
  // 先把前几句所在的内容读好，点喇叭时不用等
  useEffect(() => { const t = setTimeout(() => void warm(every.slice(0, 8).filter((x) => !isLong(x.row[0])).map((x) => unitOf(x.row[0]))), 700); return () => clearTimeout(t); }, [every]);

  if (short) return <p className="fd-note" role="status">{find.oneMore}</p>;
  const counts: Record<Exclude<Tab, 'all'>, number> = { lines: lines.length, units: places.length, clips: clips.length, asks: asked.length }, kinds = (Object.keys(counts) as Exclude<Tab, 'all'>[]).filter((k) => counts[k]);
  const now = tab !== 'all' && !counts[tab] ? 'all' : tab, on = (k: Tab) => now === 'all' || now === k, top = <T,>(k: Exclude<Tab, 'all'>, xs: T[]) => xs.slice(0, now === 'all' ? FIRST[k] : more);
  // 一句都没有，别的块里有：不写「没找到」
  const sentence = isSentence(ts), empty = !!index && !lines.length, nothing = empty && !kinds.length && !entries.length, rest = (k: Exclude<Tab, 'all'>) => { const n = counts[k] - top(k, Array(counts[k])).length; return n > 0 ? <Btn kind="text" wide onClick={() => { if (now === k) setMore(more + STEP); else { setTab(k); setMore(STEP); scrollTo(0, 0); } }}>{find.more[k](now === k ? Math.min(n, STEP) : n)}</Btn> : null; };
  const head = (k: Exclude<Tab, 'all'>) => <h2 className="ca-h2">{find.tabs[k]}<small>{counts[k]}</small></h2>;
  const list = clips.map((c) => c.id);
  /** 别的几块 */
  const others = <>
      {places.length && on('units') ? <section>{head('units')}<div className="ca-list">{top('units', places).map((u) => <UnitRow key={u.id} head={u} sub={`${signOf(u.scene)} · ${u.canDo}`} status={countText(learn, u)} />)}</div>{rest('units')}</section> : null}
      {clips.length && on('clips') ? <section>{head('clips')}<div className="ca-list">{top('clips', clips).map((c: ClipHead) => <ClipRow key={c.id} c={c} ids={list} by={{ by: 'search' }} named place={signOf(sceneNoOf(c.id))} />)}</div>{rest('clips')}</section> : null}
      {asked.length && on('asks') ? <section>{head('asks')}<div className="ca-list">{top('asks', asked).map((a) => <AskRow key={a.id} a={a} />)}</div>{rest('asks')}</section> : null}
  </>;
  const close = <>
      {alike.length && on('lines') && (nothing || near.by === 'sound') ? <Lines q={nearQ} sound={near.by === 'sound' ? sound : undefined} xs={alike} all={every} one={one} head={lines.length ? find.nearToo : near.by === 'sound' ? (nothing ? find.near(slow) : find.nearOnly) : find.part(slow, near.by)} plain /> : null}
      {nothing && !alike.length ? <p className="fd-none" lang={ts.lang === 'ja' ? 'ja' : undefined}>{find.none(slow)}</p> : null}
      {empty && !sentence ? <Ways text={slow} lang={ts.lang} /> : null}
  </>;
  return (
    <div className="fd-found">
      <p className="vh" role="status">{index ? (nothing ? find.none(slow) : find.found(lines.length)) : ''}</p>
      {sentence ? <Ways text={slow} lang="zh" /> : null}
      {entries.length ? <Words xs={entries} /> : null}
      {kinds.length > 1 ? (
        <div className="fd-tabs" role="group" aria-label={find.tabs.label}>
          {(['all', ...kinds] as Tab[]).map((k) => <button key={k} type="button" aria-pressed={now === k} onClick={() => { setTab(k); setMore(STEP); }}>{find.tabs[k]}{k === 'all' ? null : <> <small>{counts[k]}</small></>}</button>)}
        </div>
      ) : null}
      {failed ? <section role="alert" className="fd-note"><p>{find.failed}</p><Btn small onClick={() => setAgain((x) => x + 1)}>{common.retry}</Btn></section> : !index ? <Loading /> : null}
      {lines.length && on('lines') ? <Lines q={ts} xs={top('lines', lines)} all={every} one={one} head={find.tabs.lines} n={lines.length}>{rest('lines')}</Lines> : null}
      {/* 句子里没有，别的块里有的，先给有的；听着像的往后放 */}
      {empty && !nothing ? <>{others}{close}</> : <>{close}{others}</>}
      {!empty && !sentence && ts.lang === 'zh' && index && now === 'all' ? <ToSay text={slow} /> : null}
    </div>
  );
}

/** 这里没有的，问文桑：打的中文，给几种日语说法；打的日文，问是什么意思 */
function Ways({ text, lang }: { text: string; lang: 'ja' | 'zh' }) {
  const [ask, setAsk] = useState<About | null>(null);
  if (lang === 'zh') return <section className="fd-say"><HowToSay text={text} /></section>;
  return (
    <div className="fd-ask">
      <Btn onClick={() => setAsk({ text })}><MessageCircleQuestion size={20} aria-hidden="true" />{common.askAi}</Btn>
      {ask ? <AskSheet about={ask} onClose={() => setAsk(null)} /> : null}
    </div>
  );
}

/** 「日语怎么说」的入口，点了在原地打开 */
function ToSay({ text, at, say = false }: { text: string; at?: string; say?: boolean }) {
  const [open, setOpen] = useKept('fdSay', say || (!text && wroteToday(at)));
  return open ? <section className="fd-say"><HowToSay text={text} at={at} /></section> : (
    <button type="button" className="card fd-tosay" aria-expanded={false} onClick={() => setOpen(true)}><span className="ca-grow"><strong>{common.names.howToSay} <Badge /></strong><small>{find.sayAbout}</small></span><ChevronDown size={20} aria-hidden="true" /></button>
  );
}

/** 一块句子：能一句一句往下念 */
function Lines({ xs, all, q, sound, one, head, n, plain, children }: { xs: Shown[]; q: Query; /** 按读音找到的：打的那几个音 */ sound?: string[]; all: Shown[]; one: One; head: string; n?: number; /** 标题是一句话，不是块的名字 */ plain?: boolean; children?: ReactNode }) {
  const { speed, kana } = useLearn().prefs, [auto, setAuto] = useState(false), turn = useRef(0), box = useRef<HTMLDivElement>(null);
  const ids = useMemo(() => [...new Set(all.map((x) => x.row[0]).filter((id) => placeOf([id, 0]).kind === 'clip'))].slice(0, 200), [all]);
  useEffect(() => () => { turn.current++; }, []);
  useEffect(() => { turn.current++; setAuto(false); }, [all]);
  const run = async () => {
    const me = ++turn.current;
    if (auto) { setAuto(false); one.stop(); return; }
    setAuto(true);
    for (const { row: [id, i] } of xs) {
      const k = keyOf(id, i);
      box.current?.querySelector(`[data-k="${k}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const out = await one.run(k, () => rowSound(id, i, speed));
      if (turn.current !== me) return;
      if (out === 'cut') break;
      if (out === 'failed') { toast(whyFailed() ?? common.sound.failed); break; }
      await new Promise((ok) => setTimeout(ok, 700));
      if (turn.current !== me) return;
    }
    setAuto(false);
  };
  return (
    <section>
      <div className="fd-head">
        <h2 className={cx('ca-h2', plain && 'fd-near')}>{plain ? <Zh>{head}</Zh> : head}{n ? <small>{n}</small> : null}</h2>
        {xs.length > 1 ? <Btn kind="text" aria-pressed={auto} onClick={() => void run()}>{auto ? <Square size={15} fill="currentColor" aria-hidden="true" /> : <Headphones size={18} aria-hidden="true" />}{auto ? find.stopLines : find.playLines}</Btn> : null}
      </div>
      <div className="ca-list" ref={box}>{xs.map((x) => <LineRow key={keyOf(x.row[0], x.row[1])} x={x} q={q} sound={sound} one={one} speed={speed} kana={kana} ids={ids} />)}</div>
      {children}
    </section>
  );
}
const keyOf = (id: string, i: number) => `fd:${id}:${i}`;

const partOf = (id: string) => (/-T\d+$/.test(id) ? find.at.test : id.endsWith('-say') ? find.at.say : id.endsWith('/r') ? find.at.reply : /-Q\d+$/.test(id) ? find.at.ask : null);
/** 一句。喇叭放这一句；点字，对话里的从这句往下放，别的去它在的那一页 */
function LineRow({ x: { row, at, more }, q, sound, one, speed, kana, ids }: { x: Shown; q: Query; sound?: string[]; one: One; speed: number; kana: boolean; ids: string[] }) {
  const [id, i, ja, zh, read] = row, k = keyOf(id, i), { kind, to } = placeOf([id, i]), clip = kind === 'clip', unit = UNITS[unitOf(id)];
  const day = at === null ? null : find.heard(at ? dayLabel(dayNo(at), dayNo(Date.now())) : null);
  const spot = useMemo(() => spotIn(row, q, sound), [row, q, sound]), mean = useMemo(() => (sound ? null : spotZh(zh, q)), [zh, q, sound]);
  const words = (ruby: string) => (ruby ? <Ja p={{ ja: ruby, ruby }} kana={kana} /> : null);
  return (
    <div className={cx('fd-line', one.playing === k && 'on')} data-k={k}>
      <HornBtn one={one} k={k} ja={ja} onClick={() => void one.tap(k, () => rowSound(id, i, speed))} />
      <GoRow className="ca-grow" to={to} onGo={clip ? () => playList({ by: 'search' }, ids, id, i) : undefined}>
        <small><Zh>{`${signOf(unit.scene)} · ${partOf(id) ?? unit.name}`}</Zh>{day ? <span className="fd-heard"><Check size={14} strokeWidth={2.6} aria-hidden="true" />{day}</span> : null}</small>
        <strong>{spot ? <>{words(spot[0])}<wbr /><mark>{words(spot[1])}</mark><wbr />{words(spot[2])}</> : <Ja p={{ ja, ruby: read.includes('{') ? read : undefined }} kana={kana} />}</strong>
        <span className="zh cn">{mean ? <>{mean[0] ? <Zh>{mean[0]}</Zh> : null}<mark>{mean[1]}</mark>{mean[2] ? <Zh>{mean[2]}</Zh> : null}</> : <Zh>{zh}</Zh>}</span>
        <small className="fd-go"><b>{clip ? find.hear : find.see}<ChevronRight size={16} aria-hidden="true" /></b>{more ? <span>{find.also(more)}</span> : null}</small>
      </GoRow>
      <KeepFound id={id} i={i} ja={ja} />
    </div>
  );
}

const AskRow = ({ a }: { a: AskHead }) => (
  <Link className="ca-unitrow fd-askrow" to={`/unit/${a.unit}/phrases?ask=${a.id}`}>
    <span className="ca-grow"><strong><Zh>{askName(a.intent)}</Zh></strong><small><Zh>{`${signOf(UNITS[a.unit].scene)} · ${UNITS[a.unit].name}`}</Zh></small></span>
    <em>{phrases.ways(a.n, a.intent)}</em><ChevronRight size={20} aria-hidden="true" />
  </Link>
);

/** 正好是一个词、一个说法：读音和意思写在这里，点开是词卡 */
function Words({ xs }: { xs: Entry[] }) {
  const [open, setOpen] = useState<{ clip: Clip; line: number; spot: Spot } | null>(null), [ask, setAsk] = useState<{ about: About; note?: NewNote } | null>(null);
  const look = async (x: Entry) => {
    const key = x.key.slice(2), heard = heardIn(getLearn().clips), refs = [...x.refs].sort((a, b) => Number(heard(b.split('/')[0]) !== null) - Number(heard(a.split('/')[0]) !== null)).slice(0, 6);
    try {
      for (const r of refs) {
        const [id, n] = r.split('/'), clip = await getClip(id), l = clip?.lines[Number(n)], hit = l && (x.kind === 'word' ? l.w?.find((w) => w[2] === key) : l.g?.find((g) => g[2] === key));
        if (clip && l && hit) { setOpen({ clip, line: Number(n), spot: { s: hit[0], e: hit[1], ja: l.ja.slice(hit[0], hit[1]), [x.kind === 'word' ? 'w' : 'g']: key } }); return; }
      }
      toast(find.wordFailed);
    } catch { toast(find.wordFailed); }
  };
  const body = (x: Entry) => <span className="ca-grow"><b lang="ja">{x.ja}</b>{x.read && x.read !== x.ja ? <span className="fd-read" lang="ja">{x.read}</span> : null}<span className="fd-mean"><Zh>{x.zh}</Zh></span></span>;
  return <>
    <section className="ca-list fd-words" aria-label={find.words}>
      {xs.map((x) => (x.refs.length ? <button key={x.key} type="button" aria-label={find.openWord(x.ja, x.zh)} onClick={() => void look(x)}>{body(x)}<ChevronRight size={18} aria-hidden="true" /></button> : <div key={x.key}>{body(x)}</div>))}
    </section>
    {/* 弹层放在列表外面：放里面会当成一行，悬在半空 */}
    {open ? <WordSheet {...open} onClose={() => setOpen(null)} onAsk={(w) => { setOpen(null); setAsk(w); }} /> : null}
    {ask ? <AskSheet {...ask} onClose={() => setAsk(null)} /> : null}
  </>;
}

/* ---------- 没在搜的时候 ---------- */
function Browse({ say, at, pick: toPick }: { say: boolean; /** 从哪儿来的：大场景的号，或者一件事的编号 */ at?: string; pick: boolean }) {
  const learn = useLearn(), f = learn.mix, [seed, setSeed] = useKept('fdSeed', 0), box = useRef<HTMLElement>(null), [open, setOpen] = useKept<number[]>('fdOpen', []);
  // 在这里挑的自己记着，下次来还在；跟地方页的各管各的
  const pick = (x: Filter) => { if (x.order === 'rand' && f.order !== 'rand') setSeed(Math.floor(Math.random() * 1e6)); update((l) => setMix(l, x)); };
  // 「记过的先」要先读一份索引，读到了再排一次：眼前的跟放的是同一张
  const [has, setHas] = useState(false);
  useEffect(() => ready(f.order, () => setHas(true)), [f.order]);
  const list = useMemo(() => listFor(f, seed), [f, seed, learn, has]), ids = useStored(list), start = startOf(learn, ids), secs = useMemo(() => ids.reduce((n, id) => n + (headOf(id)?.sec ?? 0), 0), [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const [foot, stuck] = useStuck();
  // 从地方页「再加几处」来的，直接到这一块；返回时照旧停在原来的地方
  useEffect(() => { if (toPick && !(history.state as { caY?: number } | null)?.caY) box.current?.scrollIntoView(); }, [toPick]);
  return (
    <>
      <Offline />
      <ToSay text="" at={at} say={say} />
      <section className="fd-pick" ref={box}>
        <h2 className="ca-h2">{find.pick}</h2>
        <Groups />
        <Filters value={f} onChange={pick} places="all" />
        {/* 挑到哪都看得见，段数当场变；翻到它原来的位置就停在那儿 */}
        <div className={cx('fd-foot', stuck && 'stuck')}>{ids.length ? <Btn kind="primary" wide onClick={() => playFilter(f, { seed, id: ids[start], mix: true })}><Play size={22} fill="currentColor" aria-hidden="true" /><span>{find.play}<small>{start ? placeWords.sumFrom(ids.length, start + 1) : find.picked(ids.length, secs)}</small></span></Btn>
          : <div className="fd-empty"><p>{find.none1}</p>{f.fresh && countOf(learn, { ...f, fresh: false }).all ? <Btn small onClick={() => pick({ ...f, fresh: false })}>{find.heardToo}</Btn> : f.levels.length ? <Btn small onClick={() => pick({ ...f, levels: [] })}>{find.allLevels}</Btn> : null}</div>}</div>
        <i ref={foot} aria-hidden="true" />
        {ids.length ? <Names ids={ids} start={start} long={f.levels.length === 1 && f.levels[0] === 'long'} onGo={(id) => playFilter(f, { seed, id, mix: true })}><SaveGroup f={f} /></Names> : null}
        <SaveOffline places={f.places} ids={list} />
      </section>
      <section>
        <h2 className="ca-h2">{find.all(UNIT_ORDER.length)}</h2>
        <div className="ca-list fd-all">
          {SCENES.map((s) => {
            const on = open.includes(s.no), us = [...s.units, ...ALSO[s.no] ?? []];
            return (
              <div key={s.no}>
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? open.filter((x) => x !== s.no) : [...open, s.no])}>
                  <ScenePic scene={s.no} className="fd-pic" lazy /><span className="ca-grow"><strong>{signOf(s.no)}</strong><small>{s.name}</small></span><em>{find.units(us.length)}</em><ChevronDown size={20} aria-hidden="true" />
                </button>
                {on ? <div className="fd-units">{us.map((u) => <Link key={u} to={`/unit/${u}`}><UnitIcon head={UNITS[u]} /><span className="ca-grow"><strong><Zh>{UNITS[u].name}</Zh></strong><small>{countText(learn, UNITS[u])}</small></span><ChevronRight size={18} aria-hidden="true" /></Link>)}</div> : null}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

/** 「听这些」是不是正贴在屏幕底下：它后面那个点还没翻到。只管加不加底色 */
function useStuck(): [RefObject<HTMLElement | null>, boolean] {
  const ref = useRef<HTMLElement>(null), [stuck, set] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([x]) => set(!x.isIntersecting && x.boundingClientRect.top > 0), { rootMargin: '0px 0px -60px' }); o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  return [ref, stuck];
}

/** 没网：能听的是哪几处，点了就去。单独挑着存的几段，点了就放 */
function Offline() {
  const on = useOnline(), saved = useSaved(), have = useSavedClips(), t = common.offline;
  const some = useMemo(() => { const whole = new Set(poolOf({ clips: {} } as Learn, { places: saved, levels: [], fresh: false }).map((c) => c.id)); return [...have].filter((id) => !saved.length || !whole.has(id)); }, [saved, have]);
  if (on) return null;
  return <p className="fd-off" role="status"><WifiOff size={18} aria-hidden="true" /><span>{t.off}{have.size ? t.can : t.none}</span>{saved.map((p) => <Link key={p} to={UNITS[p] ? `/unit/${p}` : `/scene/${p}`}>{UNITS[p]?.name ?? signOf(Number(p))}</Link>)}{some.length ? <button type="button" onClick={() => playAll({ by: 'search' }, some)}>{find.picked1(some.length)}</button> : null}</p>;
}

/** 存下的几组，点了就放 */
function Groups() {
  const learn = useLearn(), t = find.group, [gone, setGone] = useState<Learn['groups']>([]);
  const all = [...learn.groups, ...gone.filter((g) => !learn.groups.some((x) => x.name === g.name))];
  if (!all.length) return null;
  return (
    <div className="fd-groups">
      <h3>{t.title}</h3>
      <ul className="ca-list">{all.map((g) => {
        const n = countOf(learn, g.filter);
        return learn.groups.includes(g) ? (
          <li key={g.name}>
            <button type="button" className="ca-grow" disabled={!n.all} aria-label={t.play(g.name)} onClick={() => playFilter(g.filter, { mix: true })}><Play size={18} fill="currentColor" aria-hidden="true" /><span><strong><Zh>{g.name}</Zh></strong><small>{n.all ? find.picked(n.all, n.secs) : t.none}</small></span></button>
            <IconBtn label={t.drop(g.name)} onClick={() => { setGone([...gone.filter((x) => x.name !== g.name), g]); update((l) => dropGroup(l, g.name)); }}><X size={19} /></IconBtn>
          </li>
        ) : <li key={g.name} className="off"><span className="ca-grow"><Zh>{g.name}</Zh></span><Btn kind="text" onClick={() => update((l) => saveGroup(l, g.name, g.filter))}>{common.putBack}</Btn></li>;
      })}</ul>
    </div>
  );
}
function SaveGroup({ f }: { f: Filter }) {
  const had = useLearn().groups.some((g) => sameFilter(g.filter, f)), t = find.group;
  return <Btn kind="text" aria-pressed={had} disabled={had} onClick={() => update((l) => saveGroup(l, groupName(f), f))}>{had ? <BookmarkCheck size={18} aria-hidden="true" /> : <BookmarkPlus size={18} aria-hidden="true" />}{had ? t.saved : t.save}</Btn>;
}

/** 挑出来的是哪几段：平常收着；只挑长对话的，多半是想看看有哪些，直接摊开 */
const ROWS = 12;
function Names({ ids, start, long, onGo, children }: { ids: string[]; start: number; long: boolean; onGo(id: string): void; /** 跟「看看是哪几段」并排的 */ children: ReactNode }) {
  const [set, setOpen] = useKept<boolean | null>('fdNames', null), [n, setN] = useKept('fdRows', ROWS), [all, setAll] = useKept('fdAllRows', false);
  const open = set ?? long, from = all ? 0 : windowOf(start), xs = ids.slice(from), shown = xs.length <= n + 2 ? xs : xs.slice(0, n);
  return (
    <div className="fd-names">
      <div className="fd-two"><Btn kind="text" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? find.rowsShut : find.rows(ids.length)}{open ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}</Btn>{children}</div>
      {open ? (
        <div className="ca-list">
          {from ? <button type="button" className="ca-more" onClick={() => setAll(true)}><ChevronUp size={18} aria-hidden="true" />{placeWords.before(from)}</button> : null}
          {shown.map((id) => { const c = headOf(id); return c ? <ClipRow key={id} c={c} place={signOf(sceneNoOf(id))} onGo={() => onGo(id)} /> : null; })}
          {shown.length < xs.length ? <button type="button" className="ca-more" onClick={() => setN(n + STEP)}>{common.moreClips(Math.min(STEP, xs.length - n))}<ChevronDown size={18} aria-hidden="true" /></button> : null}
        </div>
      ) : null}
    </div>
  );
}
