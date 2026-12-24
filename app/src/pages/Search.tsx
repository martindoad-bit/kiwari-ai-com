/** 搜索 /search?q=…：日文、中文、听到的读音。对得上的问在最前，下面是句子，点了就响 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, History, Search as Glass, X } from 'lucide-react';
import type { About } from '../ai';
import { mineLike } from '../ai/mine';
import { WenFace } from '../ai/parts';
import { getAsks, getClip, getRefs, getSays, getWords, SCENES, UNITS, unitOf, type AskHead, type SearchRow } from '../content';
import { askName, common, find } from '../copy';
import { isLong } from '../engine';
import type { NewNote } from '../notes';
import { playClip } from '../play/open';
import { later } from '../quiet';
import { back, go, replace, usePath } from '../router';
import { getLearn, useLearn } from '../store';
import AskSheet from '../study/AskSheet';
import WordSheet from '../study/WordSheet';
import type { Clip, UnitHead } from '../types';
import { Btn, IconBtn, Ja, Link, Loading, toast, Zh } from '../ui';
import type { Spot } from '../ui/Tap';
import { nameOf, signOf, siteOf, whereOf } from '../world';
import { ClipRow, cx, Horn, KeepFound, rowSound, SayRow, UnitPic, unitName, useKeepScroll, useKept, useOne, warm, type One } from './ca-kit';
import { dictOf, findClips, findEntries, findLines, findNear, findUnits, getIndex, goesTo, heardIn, placeOf, show, soundOf, spotIn, spotZh, terms, tooShort, toSay, type Dict, type Entry, type Index, type Near, type Query, type Shown } from './ca-search';
import HowToSay from './HowToSay';
import { clearPast, keepPast, pastOf } from './search-past';
import './Search.css';

export default function Search() {
  const path = usePath(), inUrl = new URLSearchParams(path.split('?')[1] ?? '').get('q') ?? '';
  const [text, setText] = useState(inUrl), [q, setQ] = useState(inUrl); // q：正在找的词，输入法还没选好字时不更新
  const synced = useRef(inUrl), box = useRef<HTMLInputElement>(null);
  // 词写进地址，点进去再返回还在
  useEffect(() => { if (inUrl !== synced.current) { synced.current = inUrl; setText(inUrl); setQ(inUrl); } }, [inUrl]);
  useEffect(() => {
    const t = setTimeout(() => {
      const s = q.trim();
      if (s === synced.current) return;
      synced.current = s; replace(s ? `/search?q=${encodeURIComponent(s)}` : '/search');
    }, 350);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => { if (!inUrl) box.current?.focus({ preventScroll: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useKeepScroll();
  // 先读好，打字的时候已经好了
  useEffect(() => later(readAll), []);
  const type = (s: string) => { setText(s); setQ(s); };

  return (
    <main className="page sr">
      <h1 className="vh">{find.title}</h1>
      <form className="sr-top" role="search" onSubmit={(e) => { e.preventDefault(); keepPast(q.trim()); box.current?.blur(); }}>
        <IconBtn up label={common.back} onClick={() => back('/')}><ChevronLeft size={24} /></IconBtn>
        <div className="sr-box">
          <Glass size={20} aria-hidden="true" />
          <input ref={box} type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-label={find.title} value={text} onFocus={() => void readAll()}
            onChange={(e) => { setText(e.target.value); if (!(e.nativeEvent as InputEvent).isComposing) setQ(e.target.value); }}
            onCompositionEnd={(e) => setQ(e.currentTarget.value)} />
          {text ? <IconBtn label={find.clear} onClick={() => { type(''); box.current?.focus(); }}><X size={20} /></IconBtn> : null}
        </div>
      </form>
      {q.trim() ? <Results text={q.trim()} /> : <Past onPick={(s) => { type(s); keepPast(s); }} />}
    </main>
  );
}

/** 没打字的时候：最近搜过的 */
function Past({ onPick }: { onPick(q: string): void }) {
  const [xs, set] = useState(pastOf);
  if (!xs.length) return null;
  return (
    <section>
      <div className="sr-past"><h2>{find.past}</h2><Btn kind="text" onClick={() => { clearPast(); set([]); }}>{find.clear}</Btn></div>
      <div className="box">{xs.map((q) => <button key={q} type="button" className="li" onClick={() => onPick(q)}><History size={18} aria-hidden="true" /><span className="grow sr-q">{q}</span></button>)}</div>
    </section>
  );
}

/* ---------- 找到的 ---------- */
/** 先列几个；句子一次再多列几句 */
const FIRST = { lines: 6, near: 5, clips: 3, units: 3 }, STEP = 20;
/** 停这么久不动，才算搜过 */
const REST = 2000;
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
  const one = useOne(), slow = useDeferredValue(text), ts = useMemo(() => terms(slow), [slow]), words = useOnce(getDict), asks = useOnce(getAsks);
  const [index, setIndex] = useState<Index | null>(null), [failed, setFailed] = useState(false), [again, setAgain] = useState(0);
  useEffect(() => {
    let on = true; setFailed(false);
    getIndex().then((x) => on && setIndex(x), () => on && setFailed(true));
    return () => { on = false; };
  }, [again]);

  // 是想说这句话：句子和文桑在前，对话、别的事不列
  const short = tooShort(ts), long = toSay(ts), skip = short || long, units = useMemo(() => (short ? [] : findUnits(ts, signOf)), [ts, short]), clips = useMemo(() => (skip ? [] : findClips(ts)), [ts, skip]);
  const hits = useMemo(() => (index ? findLines(index, ts, units, words ?? undefined) : []), [index, ts, units, words]);
  const near = useMemo(() => (index && !short && hits.length < 3 ? findNear(index, ts, hits) : NONE), [index, ts, hits, short]);
  // 边听边学，记录会变；眼前这张列表不跟着跳
  const [clipsHeard] = useState(() => getLearn().clips), at = useMemo(() => heardIn(clipsHeard), [clipsHeard]);
  const found = useMemo(() => show(hits, at), [hits, at]), alike = useMemo(() => show(near.hits, at).slice(0, FIRST.near), [near, at]);
  const nearQ = useMemo(() => (near.by === 'sound' ? ts : terms(near.by)), [near, ts]), sound = useMemo(() => (index ? soundOf(ts, index) : []), [ts, index]), entries = useMemo(() => (words && !short ? findEntries(ts, words, index ?? undefined) : []), [words, ts, index, short]);
  const gotos = useMemo(() => goesTo(ts, asks ?? [], units, hits, signOf), [ts, asks, units, hits]);
  // 别的只是说到了的事，放最后
  const others = useMemo(() => (skip ? [] : units).filter((u) => !u.clip && !gotos.some((g) => ('unit' in g ? g.unit === u.head.id : 'scene' in g && g.scene === u.head.scene))).slice(0, FIRST.units).map((u) => u.head), [units, gotos, skip]);

  // 先给对话里现成的、自己这边说的
  const mine = useMine(long ? slow : ''), lines = useMemo(() => { const own = new Set(mine.map((x) => x[2])); return [...mine.map((row): Shown => ({ row, at: null, more: 0 })), ...found.filter((x) => !own.has(x.row[2]))]; }, [mine, found]);

  const [more, setMore] = useKept('srMore', FIRST.lines), was = useRef(slow);
  useEffect(() => { if (was.current !== slow) { was.current = slow; setMore(FIRST.lines); one.stop(); } });
  const shown = lines.slice(0, more);
  // 先把前几句所在的内容读好，点了不用等
  useEffect(() => { const t = setTimeout(() => void warm([...lines.slice(0, more), ...alike].filter((x) => !isLong(x.row[0])).map((x) => unitOf(x.row[0]))), 500); return () => clearTimeout(t); }, [lines, alike, more]);

  const none = !!index && !lines.length && !alike.length && !entries.length && !clips.length && !units.length;
  // 停下来一会儿、找得到东西的，才算搜过
  useEffect(() => { if (!index || none || short) return; const t = setTimeout(() => keepPast(text), REST); return () => clearTimeout(t); }, [text, index, none, short]);

  // 刚打一两个字母先不说话；打了一串还是认不出来的，照样说没找到
  if (short) return [...text.trim()].length > 3 ? <p className="sr-none" role="status">{find.none}</p> : null;
  if (failed) return <section role="alert" className="sr-none"><p>{find.failed}</p><Btn onClick={() => setAgain((x) => x + 1)}>{common.retry}</Btn></section>;
  if (!index) return <Loading />;
  const top = gotos.length ? (
    <nav className="box" aria-label={find.asks}>{gotos.map((g) => 'ask' in g ? <AskRow key={g.ask.id} a={g.ask} /> : 'unit' in g ? <UnitRow key={g.unit} u={UNITS[g.unit]} />
      : <Link key={g.scene} className="li" to={`/scene/${g.scene}`}><UnitPic unit={SCENES.find((s) => s.no === g.scene)!.units[0]} /><b className="grow">{signOf(g.scene)}</b><ChevronRight size={20} aria-hidden="true" /></Link>)}</nav>
  ) : null;
  // 想说这句话，或者哪件事都对不上：先给文桑
  const zh = ts.lang === 'zh', first = long || (zh && !gotos.length && ts.whole.join('').length > 3);
  const wen = zh ? <HowToSay text={slow} /> : !lines.length ? <AskMean text={slow} /> : null;
  return (
    <div className="sr-found">
      <p className="vh" role="status">{none ? find.none : ''}</p>
      {none ? <p className="sr-none" aria-hidden="true">{find.none}</p> : null}
      {first ? wen : null}
      {long ? null : top}
      {shown.length ? <Lines q={ts} xs={shown} one={one} onMore={lines.length > more ? () => setMore(more + STEP) : undefined} /> : null}
      {alike.length ? <Lines q={nearQ} sound={near.by === 'sound' ? sound : undefined} xs={alike} one={one} head={near.by === 'sound' ? find.near : find.part(near.by)} /> : null}
      {first ? null : wen}
      {long ? top : null}
      {entries.length ? <Entries xs={entries} /> : null}
      {clips.length ? <section className="box" aria-label={find.clips}>{clips.slice(0, FIRST.clips).map((c) => <ClipRow key={c.id} c={c} onGo={() => playClip(c.id)} />)}</section> : null}
      {others.length ? <nav className="box" aria-label={find.units}>{others.map((u) => <UnitRow key={u.id} u={u} />)}</nav> : null}
    </div>
  );
}

/** 对话里意思相近、又是自己这边说的几句 */
function useMine(zh: string): SearchRow[] {
  const [st, set] = useState<{ zh: string; rows: SearchRow[] }>({ zh: '', rows: [] });
  useEffect(() => {
    if (!zh) return;
    let on = true; const t = setTimeout(() => { mineLike(zh).then((rows) => { if (on) set({ zh, rows }); }, () => {}); }, 300);
    return () => { on = false; clearTimeout(t); };
  }, [zh]);
  return useMemo(() => (st.zh === zh ? st.rows : []), [st, zh]);
}

/** 一件事 */
const UnitRow = ({ u }: { u: UnitHead }) => (
  <Link className="li" to={`/unit/${u.id}`}><UnitPic unit={u.id} /><span className="grow"><b><Zh>{unitName(u.id)}</Zh></b>{siteOf(u.id) !== unitName(u.id) ? <small>{siteOf(u.id)}</small> : null}</span><ChevronRight size={20} aria-hidden="true" /></Link>
);
/** 对方会怎么说：要不要袋子 */
const AskRow = ({ a }: { a: AskHead }) => (
  <Link className="li" to={`/ask/${a.id}`}><UnitPic unit={a.unit} /><span className="grow"><b><Zh>{askName(a.intent)}</Zh></b><small>{nameOf(a.unit)}</small></span><ChevronRight size={20} aria-hidden="true" /></Link>
);

/** 打的日文这里没有：问文桑是什么意思 */
function AskMean({ text }: { text: string }) {
  const [on, set] = useState(false);
  return <>
    <button type="button" className="box li sr-wen" onClick={() => set(true)}><WenFace /><b className="grow">{find.mean}</b><ChevronRight size={20} aria-hidden="true" /></button>
    {on ? <AskSheet about={{ text }} preset="mean" onClose={() => set(false)} /> : null}
  </>;
}

/** 一块句子。点一句就响，下面出来收藏、去那段对话 */
function Lines({ xs, q, sound, one, head, onMore }: { xs: Shown[]; q: Query; /** 按读音找到的：打的那几个音 */ sound?: string[]; one: One; head?: string; onMore?: () => void }) {
  const [open, setOpen] = useKept('srOpen', '');
  return (
    <section aria-label={head ?? find.lines}>
      {head ? <h2 className="ca-h2">{head}</h2> : null}
      <div className="box">
        {xs.map((x, i) => { const k = keyOf(x), where = whereOf(x.row[0]); return <LineRow key={k} k={k} x={x} where={i && where === whereOf(xs[i - 1].row[0]) ? '' : where} q={q} sound={sound} one={one} open={open === k} onOpen={() => setOpen(k)} />; })}
        {onMore ? <button type="button" className="ca-more sr-more" onClick={onMore}>{common.showMore}</button> : null}
      </div>
    </section>
  );
}
const keyOf = ({ row: [id, i] }: Shown) => `sr:${id}:${i}`;

function LineRow({ x: { row }, k, where, q, sound, one, open, onOpen }: { x: Shown; k: string; /** 跟上面一句在一处的不再写 */ where: string; q: Query; sound?: string[]; one: One; open: boolean; onOpen(): void }) {
  const [id, i, ja, zh, read] = row, { kana } = useLearn().prefs, { kind, to } = placeOf([id, i]);
  const spot = useMemo(() => spotIn(row, q, sound), [row, q, sound]), mean = useMemo(() => (sound ? null : spotZh(zh, q)), [zh, q, sound]);
  const words = (ruby: string) => (ruby ? <Ja p={{ ja: ruby, ruby }} kana={kana} /> : null);
  return (
    <div className={cx('sr-line', open && 'open')}>
      <SayRow id={k} className="sr-say" onSay={() => { onOpen(); void one.tap(k, () => rowSound(id, i)); }}>
        <Horn one={one} k={k} />
        <div className="ca-grow">
          <p className="sr-ja">{spot ? <>{words(spot[0])}<wbr /><mark>{words(spot[1])}</mark><wbr />{words(spot[2])}</> : <Ja p={{ ja, ruby: read.includes('{') ? read : undefined }} kana={kana} />}</p>
          <p className="sr-zh cn">{mean ? <>{mean[0] ? <Zh>{mean[0]}</Zh> : null}<mark>{mean[1]}</mark>{mean[2] ? <Zh>{mean[2]}</Zh> : null}</> : <Zh>{zh}</Zh>}</p>
          {where ? <small><Zh>{where}</Zh></small> : null}
        </div>
      </SayRow>
      {open ? <div className="sr-tools"><KeepFound id={id} i={i} /><button type="button" className="ca-tool" onClick={() => { if (kind === 'clip') playClip(id, i); else go(to); }}>{kind === 'clip' ? find.toClip : kind === 'say' ? common.names.mine : common.names.other}</button></div> : null}
    </div>
  );
}

/** 正好是一个词、一个说法：读音和意思写在这里，点开是词卡 */
function Entries({ xs }: { xs: Entry[] }) {
  const [open, setOpen] = useState<{ clip: Clip; line: number; spot: Spot } | null>(null), [ask, setAsk] = useState<{ about: About; note?: NewNote } | null>(null);
  const look = async (x: Entry) => {
    const key = x.key.slice(2), heard = heardIn(getLearn().clips), refs = [...x.refs].sort((a, b) => Number(heard(b.split('/')[0]) !== null) - Number(heard(a.split('/')[0]) !== null)).slice(0, 6);
    try {
      for (const r of refs) {
        const [id, n] = r.split('/'), clip = await getClip(id), l = clip?.lines[Number(n)], hit = l && (x.kind === 'word' ? l.w?.find((w) => w[2] === key) : l.g?.find((g) => g[2] === key));
        if (clip && l && hit) { setOpen({ clip, line: Number(n), spot: { s: hit[0], e: hit[1], ja: l.ja.slice(hit[0], hit[1]), [x.kind === 'word' ? 'w' : 'g']: key } }); return; }
      }
    } catch { /* 下面说一声 */ }
    toast(find.failed);
  };
  const body = (x: Entry) => <span className="grow"><b lang="ja">{x.ja}</b>{x.read && x.read !== x.ja ? <span className="sr-read" lang="ja">{x.read}</span> : null}<small><Zh>{x.zh}</Zh></small></span>;
  return <>
    <section className="box" aria-label={find.words}>
      {xs.map((x) => (x.refs.length ? <button key={x.key} type="button" className="li" aria-label={find.openWord(x.ja, x.zh)} onClick={() => void look(x)}>{body(x)}<ChevronRight size={20} aria-hidden="true" /></button> : <div key={x.key} className="li">{body(x)}</div>))}
    </section>
    {open ? <WordSheet {...open} onClose={() => setOpen(null)} onAsk={(w) => { setOpen(null); setAsk(w); }} /> : null}
    {ask ? <AskSheet {...ask} onClose={() => setAsk(null)} /> : null}
  </>;
}
