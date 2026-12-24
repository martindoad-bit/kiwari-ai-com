/** 学习本 /book?show=word|say|line|later&q=…：记下来的词、说法、句子，和标了「回头再听」的对话。像本子一样一天一页，点开一条能接着往下翻 */
import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { ChevronDown, ChevronRight, Copy, Headphones, PencilLine, Search, X } from 'lucide-react';
import { book } from '../copy';
import { dayNo, dropNote, headOf, laterClips } from '../engine';
import { openFrom } from '../queue';
import { replace, usePath } from '../router';
import { getLearn, update, useLearn } from '../store';
import type { Note } from '../types';
import { Btn, IconBtn, Ja, Link, Sheet, toast, Zh } from '../ui';
import BookEntry from './BookEntry';
import { dayLabel, findLater, findNotes, pagesOf, readOf, scenesOf, sourceOf, textOf, undrop, type Later, type Part } from './book-kit';
import { ClipRow, cx, Empty, HornBtn, Toggles, useKeepScroll, useOne, type One } from './ca-kit';
import './Book.css';

type Show = 'all' | 'word' | 'say' | 'line' | 'later';
const SHOWS: Show[] = ['all', 'word', 'say', 'line', 'later'];
const urlOf = (show: Show, q: string) => { const x = new URLSearchParams({ ...(show === 'all' ? {} : { show }), ...(q ? { q } : {}) }).toString(); return `/book${x ? `?${x}` : ''}`; };
/** 这么多条以后才出放大镜 */
const MANY = 12;

/** 从一条里去听那段对话，回来接着翻：d 是学习本在返回记录里的第几层 */
let left: { d: number; id: string; ids: string[] } | null = null;
const mark = () => (history.state ?? {}) as { d?: number; caY?: number };
const depth = () => mark().d ?? 0;

/** 上一版收藏过句子的人，第一次打开时说一声都在这里 */
function justMoved(book: Note[]): boolean {
  try {
    if (localStorage.getItem('kiwari.book.moved') || !book.some((n) => n.kind === 'line') || !(localStorage.getItem('kiwari.14') ?? localStorage.getItem('kiwari.11.personal.1'))) return false;
    localStorage.setItem('kiwari.book.moved', '1'); return true;
  } catch { return false; }
}

export default function Book() {
  const path = usePath(), learn = useLearn(), one = useOne();
  const params = new URLSearchParams(path.split('?')[1] ?? ''), show = SHOWS.find((x) => x === params.get('show')) ?? 'all', q = params.get('q') ?? '';
  const [here] = useState(depth), [open, setOpen] = useState<{ ids: string[]; id: string } | null>(() => (left?.d === depth() ? left : null));
  const [copying, setCopying] = useState(false), [finding, setFinding] = useState(!!q), [old, setOld] = useState(false), [moved, setMoved] = useState(false);
  /** 这次打开以后删掉的，留在原处，能放回来 */
  const [gone, setGone] = useState<Note[]>([]);
  /** 打开时标着「回头再听」的，取消了也先留着 */
  const [marked] = useState<Later[]>(() => laterClips(learn).map((id) => ({ id, at: learn.clips[id].later! })));
  // 关掉弹层也算「返回」，浏览器会滚回打开时的地方。翻过几条以后就不对了，滚到哪自己管
  useLayoutEffect(() => { history.scrollRestoration = 'manual'; }, []);
  useKeepScroll();
  useEffect(() => { left = null; if (justMoved(getLearn().book)) setMoved(true); }, []);

  const today = dayNo(Date.now()), { kana, zh } = learn.prefs;
  const later = useMemo(() => [...marked, ...laterClips(learn).filter((id) => !marked.some((x) => x.id === id)).map((id) => ({ id, at: learn.clips[id].later! }))], [learn, marked]);
  const mine = useMemo(() => (show === 'later' ? [] : learn.book.filter((n) => show === 'all' || n.kind === show)), [learn.book, show]);
  const { pages, order, known } = useMemo(() => {
    const has = new Set(learn.book.map((n) => n.id)), off = gone.filter((n) => !has.has(n.id) && (show === 'all' || n.kind === show));
    const xs = findNotes([...mine, ...off], q), pages = pagesOf(xs.filter((n) => !n.known), show === 'all' || show === 'later' ? findLater(later, q) : []);
    return { pages, order: pages.flatMap((p) => p.parts.flatMap((x) => x.notes.map((n) => n.id))), known: xs.filter((n) => n.known).sort((a, b) => b.known! - a.known!) };
  }, [mine, learn.book, gone, later, show, q]);
  const clips = useMemo(() => [...new Set(pages.flatMap((p) => p.parts.flatMap((x) => (headOf(x.key) ? [x.key] : []))))], [pages]);

  const goto = (s: Show) => { if (s === show) return; setGone([]); replace(urlOf(s, q)); };
  const look = (s: string) => replace(urlOf(show, s));
  const put = (n: Note) => update((l) => undrop(l, n, Date.now()));
  const list = useRef(order); list.current = order;
  const row = (n: Note, ids: () => string[]) => <Row key={n.id} n={n} one={one} speed={learn.prefs.speed} kana={kana} zh={zh} off={!learn.book.includes(n)} onOpen={() => { one.stop(); setOpen({ ids: ids(), id: n.id }); }} onBack={() => put(n)} />;

  /** 关掉以后，列表停在刚才翻到的那条。开着的时候滚动记在弹层那一条返回记录上，关了再记一次 */
  const shut = () => { one.stop(); if (open) document.getElementById(`bk-${open.id}`)?.scrollIntoView({ block: 'nearest' }); setOpen(null); setTimeout(() => dispatchEvent(new Event('scroll')), 150); };

  // 记了一年的人有上千条：先画最近的几十条，剩下的趁空画。返回时要滚到原来的地方，一次画完
  const what = `${show} ${q}`, drawn = useDeferredValue(what, mark().caY ? what : ''), part = useMemo(() => { if (drawn === what) return pages; let n = 0; return pages.filter((p) => { const ok = n < 40; n += p.parts.reduce((s, x) => s + x.notes.length + 1, 0); return ok; }); }, [pages, drawn, what]);
  // 翻弹层里的下一条时，后面几百行不用跟着重算
  const body = useMemo(() => (
    <>
      {part.map((p, i) => (
        <section key={p.day}>
          <div className="bk-day"><h2>{p.day ? dayLabel(p.day, today) : book.noDay}</h2>{!i && show !== 'later' && order.length ? <Toggles /> : null}</div>
          {p.parts.map((x) => <Group key={x.key} part={x} clips={clips}>{x.notes.map((n) => row(n, () => list.current))}</Group>)}
        </section>
      ))}
      {known.length && part === pages ? (
        <section className="bk-known">
          <button type="button" className="ca-more" aria-expanded={old || !!q} onClick={() => setOld(!old)}>{book.knownList(known.length)}<ChevronDown size={18} aria-hidden="true" /></button>
          {old || q ? <div className="card bk-part">{known.map((n) => row(n, () => known.map((x) => x.id)))}</div> : null}
        </section>
      ) : null}
    </>
  ), [part, known, clips, old, q, show, today, learn.book, learn.prefs, one.playing, one.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const bare = !learn.book.length && !later.length && !gone.length, none = !pages.length && !known.length, much = learn.book.length + later.length >= MANY;
  const play = show === 'later' ? later.some((x) => learn.clips[x.id]?.later) : mine.some((n) => !n.known);
  return (
    <main className={cx('page bk', play && !finding && 'has-play')}>
      <header className="bk-head">
        <h1 className={finding ? 'vh' : 'h1'}>{book.title}</h1>
        {finding ? <Finder q={q} onFind={look} onEnd={() => { setFinding(false); if (q) look(''); }} /> : (
          <div className="bk-tools">
            {much ? <IconBtn label={book.search.label} onClick={() => { flushSync(() => setFinding(true)); document.querySelector<HTMLInputElement>('.bk-find input')?.focus(); }}><Search size={22} /></IconBtn> : null}
            {mine.length ? <IconBtn label={book.copyAll} onClick={() => setCopying(true)}><Copy size={21} /></IconBtn> : null}
          </div>
        )}
      </header>
      {bare ? null : <div className="bk-tabs" role="group" aria-label={book.tabsLabel}>{SHOWS.map((s) => <button key={s} type="button" aria-pressed={s === show} onClick={() => goto(s)}>{book.tabs[s]}</button>)}</div>}
      {moved ? <p className="bk-moved" role="status">{book.moved}</p> : null}
      {finding && !q ? <Places notes={mine} onPick={look} /> : null}

      {none ? (q ? <p className="bk-none" role="status"><Zh>{book.search.none(q)}</Zh></p> : <Empty to={learn.range ? '/listen' : '/'} label={book.toListen}>{book.empty[show]}</Empty>) : null}
      {!pages.length && known.length && !q ? <p className="bk-none">{book.allKnown}</p> : null}
      {body}
      {play && !finding ? <div className="bk-play"><Link className="btn primary" to={`/stream?from=${show === 'later' ? 'later' : 'notes'}${show === 'all' || show === 'later' ? '' : `&show=${show}`}`}><Headphones size={20} aria-hidden="true" />{book.listenAll}</Link></div> : null}
      {copying ? <CopySheet notes={findNotes(mine, q)} today={today} onClose={() => setCopying(false)} /> : null}
      {open ? (
        <BookEntry {...open} one={one} gone={gone} onBack={put} onLeave={() => { left = { ...open, d: here }; }} onClose={shut}
          onMove={(id) => { setOpen({ ...open, id }); document.getElementById(`bk-${id}`)?.scrollIntoView({ block: 'center' }); }}
          onDrop={(n) => { setGone([...gone.filter((x) => x.id !== n.id), n]); update((l) => dropNote(l, n.id, Date.now())); }} />
      ) : null}
    </main>
  );
}

/** 从同一段对话里记的几条，上面写着是哪段。只标了「回头再听」的，就是对话那一行 */
function Group({ part, clips, children }: { part: Part; clips: string[]; children: ReactNode }) {
  const head = part.later ? headOf(part.later) : undefined, f = part.from && sourceOf(part.from);
  return (
    <div className="card bk-part">
      {head ? <ClipRow c={head} ids={clips} /> : f?.clip ? (
        <button type="button" className="bk-src" aria-label={`${book.detail.openClip}：${f.name}`} onClick={() => openFrom(clips, part.key)}><span><Zh>{f.name}</Zh></span><ChevronRight size={16} aria-hidden="true" /></button>
      ) : f?.name ? <p className="bk-src"><span><Zh>{f.name}</Zh></span></p> : null}
      {children}
    </div>
  );
}

interface RowProps { n: Note; one: One; speed: number; kana: boolean; zh: boolean; off: boolean; onOpen(): void; onBack(): void }
const at = ({ one, n }: RowProps) => (one.playing === `bk:${n.id}` ? 2 : one.loading === `bk:${n.id}` ? 1 : 0);
/** 几百行一起画，只有自己变了才重画 */
const Row = memo(function Row({ n, one, speed, kana, zh, off, onOpen, onBack }: RowProps) {
  const read = kana && n.kind !== 'line' && !n.ruby ? readOf(n) : undefined, k = `bk:${n.id}`;
  if (off) return <div id={`bk-${n.id}`} className="bk-row off"><span className="bk-ja ca-grow" lang="ja">{n.ja}</span><Btn kind="text" aria-label={`${book.putBack}：${n.ja}`} onClick={onBack}>{book.putBack}</Btn></div>;
  return (
    <div id={`bk-${n.id}`} className={cx('bk-row', n.kind)}>
      <button type="button" className="bk-open ca-grow" aria-haspopup="dialog" onClick={onOpen}>
        <span className="bk-ja"><Ja p={{ ja: n.ja, ruby: n.ruby, kana: n.kind === 'line' ? n.read : undefined }} kana={kana} />{n.base ? <span className="bk-read" lang="ja">{n.base}</span> : null}{read ? <span className="bk-read" lang="ja">{read}</span> : null}</span>
        {zh ? <span className="bk-zh"><Zh>{n.zh}</Zh></span> : null}
        {n.mine ? <span className="bk-mine"><PencilLine size={14} aria-hidden="true" /><span>{n.mine}</span></span> : null}
        {n.again ? <span className="bk-again">{book.metAgain(n.again)}</span> : null}
      </button>
      {n.from.recording ? <HornBtn one={one} k={k} ja={n.from.ja} onClick={() => void one.tap(k, () => ({ recording: n.from.recording, rate: speed }))} /> : null}
    </div>
  );
}, (a, b) => a.n === b.n && a.speed === b.speed && a.kana === b.kana && a.zh === b.zh && a.off === b.off && at(a) === at(b));

/* ---------- 找 ---------- */
function Finder({ q, onFind, onEnd }: { q: string; onFind(q: string): void; onEnd(): void }) {
  const [text, setText] = useState(q), [word, setWord] = useState(q), synced = useRef(q), find = useRef(onFind); find.current = onFind;
  // 从外面换的（点了场景）
  useEffect(() => { if (q !== synced.current) { synced.current = q; setText(q); setWord(q); } }, [q]);
  useEffect(() => { const t = setTimeout(() => { const s = word.trim(); if (s !== synced.current) { synced.current = s; find.current(s); } }, 250); return () => clearTimeout(t); }, [word]);
  return (
    <form className="bk-find" role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
      <Search size={20} aria-hidden="true" />
      {/* 输入法还没选好字时不找 */}
      <input type="search" enterKeyHint="search" autoComplete="off" aria-label={book.search.label} placeholder={book.search.placeholder} value={text}
        onChange={(e) => { setText(e.target.value); if (!(e.nativeEvent as InputEvent).isComposing) setWord(e.target.value); }} onCompositionEnd={(e) => setWord(e.currentTarget.value)} />
      <IconBtn label={book.search.clear} onClick={onEnd}><X size={20} /></IconBtn>
    </form>
  );
}
function Places({ notes, onPick }: { notes: Note[]; onPick(q: string): void }) {
  const xs = scenesOf(notes);
  return xs.length > 1 ? <div className="bk-places" role="group" aria-label={book.search.scenes}>{xs.map((x) => <button key={x.name} type="button" onClick={() => onPick(x.name)}>{book.search.scene(x.name, x.n)}</button>)}</div> : null;
}

/* ---------- 复制成文字 ---------- */
type Span = 'today' | 'week' | 'all';
function CopySheet({ notes, today, onClose }: { notes: Note[]; today: number; onClose: () => void }) {
  const days = { today: 1, week: 7, all: Infinity }, of = (s: Span) => notes.filter((n) => today - dayNo(n.at) < days[s]);
  // 空的不列，跟后面一样多的也不列
  const spans = (['today', 'week', 'all'] as const).filter((s, i, all) => of(s).length && (!all[i + 1] || of(s).length < of(all[i + 1]).length));
  const [span, set] = useState<Span>(spans.includes('week') ? 'week' : 'all'), box = useRef<HTMLPreElement>(null);
  const xs = pagesOf(of(span)).flatMap((p) => p.parts.flatMap((x) => x.notes)), text = textOf(xs);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      // 老浏览器：选中下面那块，用老办法复制；还不行就留着选中的样子，自己长按
      const r = document.createRange(), s = getSelection(); r.selectNodeContents(box.current!); s?.removeAllRanges(); s?.addRange(r);
      if (!document.execCommand('copy')) { toast(book.copyFailed); return; }
    }
    toast(book.copied(xs.length)); onClose();
  };
  return (
    <Sheet title={book.copyAll} onClose={onClose}>
      <div className="bk-copy">
        {spans.length > 1 ? <div className="bk-spans" role="group" aria-label={book.copySheet.label}>{spans.map((s) => <button key={s} type="button" aria-pressed={s === span} onClick={() => set(s)}>{book.copySheet.ranges[s]}</button>)}</div> : null}
        <pre ref={box} lang="ja">{text.split('\n').map((x, i) => <div key={i}>{x}</div>)}</pre>
        <Btn kind="primary" wide onClick={() => void copy()}>{book.copySheet.ok(xs.length)}</Btn>
      </div>
    </Sheet>
  );
}
