/** 播放列表：接下来放什么，全写在这里。能跳、能去掉、能换挑的、能换顺序。最长一千七百段，只画看得见的几行 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AudioLines, Bookmark, ChevronDown, Play, X } from 'lucide-react';
import { SCENES, UNITS } from '../content';
import { askName, common, place, play } from '../copy';
import { headOf, isLong, levelCounts, sceneNoOf, startOf } from '../engine';
import { cx } from '../steps/practice';
import { getLearn, useLearn } from '../store';
import { WANTS, type Filter, type Order, type Want } from '../types';
import { Btn, IconBtn, Ja, LevelTag, Sheet } from '../ui';
import { deck, nowId, type DeckView } from './deck';
import { Filters } from './Filters';
import { Seg } from './FineSheet';
import { severalPlaces } from './now';
import { listFor, playFilter, reorderNow } from './open';
import { isMade } from './virtual';
import './ListSheet.css';

const t = play.list, ORDERS: Order[] = ['mix', 'seq', 'rand', 'met'];
/** 一行多高；上下各多画几行，滑快了也不露白 */
const ROW = 66, MORE = 6;

/** 只画看得见的几行。外面那一层就是滚动的 */
function Rows({ n, children }: { n: number; children(i: number): ReactNode }) {
  const list = useRef<HTMLUListElement>(null), [seen, set] = useState<[number, number]>([0, 0]);
  useLayoutEffect(() => {
    const b = list.current!.parentElement!, look = () => {
      const top = b.scrollTop - (list.current?.offsetTop ?? 0), from = Math.max(0, Math.floor(top / ROW) - MORE), to = Math.min(n, Math.ceil((top + b.clientHeight) / ROW) + MORE);
      set((old) => (old[0] === from && old[1] === to ? old : [from, to]));
    };
    look(); b.addEventListener('scroll', look, { passive: true });
    const size = new ResizeObserver(look); size.observe(b); if (list.current?.previousElementSibling) size.observe(list.current.previousElementSibling);
    return () => { b.removeEventListener('scroll', look); size.disconnect(); };
  }, [n]);
  return <ul ref={list} className="pq-rows" style={{ height: n * ROW }}>{Array.from({ length: Math.max(0, seen[1] - seen[0]) }, (_, k) => children(seen[0] + k))}</ul>;
}

interface RowProps { id: string; i: number; now: boolean; heard: boolean; later: boolean; /** 上次停在第几句 */ stop?: number; sign: string; onGo(i: number): void; /** 只剩这一段、还没换过去的，去不掉 */ onDrop?: (i: number) => void }
/** 写短名，听过前后都叫这个 */
const ClipRow = memo(function ClipRow({ id, i, now, heard, later, stop, sign, onGo, onDrop }: RowProps) {
  const head = headOf(id), name = head?.s ?? t.unread(i + 1);
  return (
    <li className={cx('pq-row', now && 'now')} style={{ top: i * ROW }}>
      <button type="button" aria-current={now ? 'true' : undefined} onClick={() => { if (!now) onGo(i); }}>
        <strong>{now ? <AudioLines size={18} role="img" aria-label={t.now} /> : null}<span>{name}</span>{later ? <Bookmark size={15} fill="currentColor" role="img" aria-label={common.names.later} /> : null}</strong>
        <small>{head ? isLong(id) ? <span>{common.levels.long.name}</span> : <LevelTag lv={head.lv} /> : null}{sign ? <span>{sign}</span> : null}{stop && !now ? <b>{t.stopped(stop + 1)}</b> : heard ? <span>{t.heard}</span> : head?.sec ? <span>{t.sec(head.sec)}</span> : null}</small>
      </button>
      {onDrop ? <IconBtn label={t.dropOf(name)} title={t.drop} onClick={() => onDrop(i)}><X size={19} /></IconBtn> : null}
    </li>
  );
});
/** 刚去掉的那一段，能放回来 */
let undone: { id: string; i: number } | null = null, tellUndo = () => {};
const drop = (i: number) => { undone = { id: deck.view.ids[i], i }; deck.remove(i); tellUndo(); };
const putBack = () => {
  if (!undone) return;
  const { ids, at } = deck.view, { id, i } = undone, k = Math.min(i, ids.length);
  undone = null; deck.relist([...ids.slice(0, k), id, ...ids.slice(k)], k <= at ? at + 1 : at); tellUndo();
};
const go = (i: number) => deck.jump(i);

export default function ListSheet({ v, intents, onClose }: { v: DeckView; intents: Record<string, string>; onClose(): void }) {
  const id = nowId(v), made = !!id && isMade(id);
  return <Sheet title={play.list.title} onClose={onClose}>{made ? <Sentences v={v} intents={intents} /> : <Clips v={v} onClose={onClose} />}</Sheet>;
}

/** 打开时，正在放的那一行在看得见的地方，上面留一行 */
const useHere = (box: RefObject<HTMLDivElement | null>, at: number) => useLayoutEffect(() => { box.current!.scrollTop = Math.max(0, (at - 1) * ROW); }, []); // eslint-disable-line react-hooks/exhaustive-deps
const same = (a: Filter, b: Filter) => a.fresh === b.fresh && a.places.length === b.places.length && a.levels.length === b.levels.length && a.places.every((x) => b.places.includes(x)) && a.levels.every((x) => b.levels.includes(x));

/** 换一批：先挑好、看着列表，点「从头放」才换；没点就关掉，等于没改。顺序不一样，换了就换了 */
function Clips({ v, onClose }: { v: DeckView; onClose(): void }) {
  const learn = useLearn(), { ids: live, at, src } = v, box = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), [, tell] = useState(0);
  // 从一个地方点进来的，就从那个地方开始挑；别处来的，从上次挑的开始
  const [from] = useState<Filter>(() => (src?.by === 'filter' ? src.filter : src?.by === 'unit' ? { places: [src.unit], levels: [], fresh: false, order: 'seq' } : getLearn().mix));
  const [draft, setDraft] = useState<{ f: Filter; seed: number } | null>(null), [order, setOrder] = useState<Order | null>(null);
  const base = src?.by === 'filter' ? src.filter : from, f = draft?.f ?? base, ids = useMemo(() => (draft ? listFor(draft.f, draft.seed) : live), [draft, live]);
  const secs = useMemo(() => ids.reduce((n, x) => n + (headOf(x)?.sec ?? 0), 0), [ids]), start = useMemo(() => (draft && ids.length ? startOf(getLearn(), ids) : 0), [draft, ids]);
  useHere(box, at);
  useEffect(() => { undone = null; tellUndo = () => tell((x) => x + 1); return () => { tellUndo = () => {}; }; }, []);
  const top = () => { if (box.current) box.current.scrollTop = 0; };
  /** 正在放的那一段在哪儿，就滚到哪儿 */
  const here = () => { if (box.current) box.current.scrollTop = Math.max(0, (deck.view.at - 1) * ROW); };
  const change = (n: Filter) => {
    undone = null;
    if (same(n, f) && !draft) { reorderNow(n.order); setOrder(n.order); return; }
    if (src?.by === 'filter' && same(n, src.filter)) { setDraft(null); requestAnimationFrame(here); return; }
    setDraft({ f: n, seed: n.order === 'rand' ? Math.floor(Math.random() * 1e6) : 0 }); if (!open) top();
  };
  const begin = (id?: string) => { if (draft && playFilter(draft.f, { id, seed: draft.seed, mix: true })) onClose(); };
  const several = draft ? new Set(ids.map(sceneNoOf)).size > 1 : severalPlaces(v), orders = ORDERS.filter((o) => o !== 'met' || f.order === 'met' || learn.book.some((n) => !n.known && n.kind !== 'line'));
  const jump = useRef(begin); jump.current = begin;
  const pick = useMemo(() => (draft ? (i: number) => jump.current(ids[i]) : go), [draft, ids]);
  return (
    <div className="pq">
      <div className="pq-head">
        <p className="pq-count">{t.count(ids.length, secs)}</p>
        <Btn small aria-expanded={open} onClick={() => { setOpen(!open); if (open && !draft) requestAnimationFrame(here); else top(); }}>{open ? t.picked : t.pick}<ChevronDown size={18} className={open ? 'up' : undefined} /></Btn>
      </div>
      {open ? null : <Quick f={f} onChange={change} />}
      {open || ids.length < 3 ? null : <div className="pq-tools">
        <Seg label={t.order} on={draft ? f.order : order ?? (src?.by === 'filter' ? src.filter.order : null)} items={orders.map((o) => ({ key: o, name: t.orders[o] }))} onPick={(o) => { if (draft) { change({ ...f, order: o }); return; } reorderNow(o); setOrder(o); undone = null; here(); }} />
      </div>}
      <div className="pq-box" ref={box}>
        <div className="pq-top">
          {open ? <Filters value={f} onChange={change} places="all" /> : null}
          {ids.length ? null : <p className="pq-none" role="status">{t.none}</p>}
        </div>
        <Rows n={ids.length}>{(i) => { const x = ids[i], c = learn.clips[x], on = !draft && i === at; return x ? <ClipRow key={x} id={x} i={i} now={on} heard={!!c?.heard || (on && v.told)} later={!!c?.later} stop={c?.stop} sign={several ? place.signs[sceneNoOf(x)] ?? '' : ''} onGo={pick} onDrop={draft || ids.length < 2 ? undefined : drop} /> : null; }}</Rows>
      </div>
      {draft && ids.length ? <div className="pq-foot"><Btn kind="primary" wide onClick={() => begin()}><Play size={20} fill="currentColor" aria-hidden="true" />{t.start(ids.length, start)}</Btn></div> : null}
      {undone ? <p className="pq-undo" role="status"><span>{t.dropped}</span><Btn kind="text" onClick={putBack}>{t.undo}</Btn></p> : null}
    </div>
  );
}

/** 一打开就能换的两样：地方（横着滑，挑中的在前）、难度。要细挑里面哪几件事，点「挑对话」 */
function Quick({ f, onChange }: { f: Filter; onChange(f: Filter): void }) {
  const learn = useLearn(), levels = useMemo(() => levelCounts(learn, f), [learn, f]), sceneIn = (p: string) => (p.includes('.') ? UNITS[p]?.scene : Number(p));
  const on = new Set(f.places.map(sceneIn)), [first] = useState(on), scenes = useMemo(() => [...SCENES].sort((a, b) => Number(first.has(b.no)) - Number(first.has(a.no))), [first]);
  const place1 = (no: number) => onChange({ ...f, places: on.has(no) ? f.places.filter((p) => sceneIn(p) !== no) : [...f.places, String(no)] });
  const level = (w: Want) => onChange({ ...f, levels: f.levels.includes(w) ? f.levels.filter((x) => x !== w) : WANTS.filter((x) => x === w || f.levels.includes(x)) });
  return (
    <div className="pq-quick">
      <div className="slide" role="group" aria-label={place.filters.places}>
        <button type="button" className="fl-chip" aria-pressed={!on.size} onClick={() => onChange({ ...f, places: [] })}>{t.everywhere}</button>
        {scenes.map((s) => <button key={s.no} type="button" className="fl-chip" aria-pressed={on.has(s.no)} onClick={() => place1(s.no)}>{place.signs[s.no]}</button>)}
      </div>
      <div className="levels" role="group" aria-label={place.filters.levels}>
        {WANTS.map((w) => { const n = levels.get(w) ?? 0, y = f.levels.includes(w); return <button key={w} type="button" className="fl-chip" aria-pressed={y} disabled={!n && !y} aria-label={place.filters.count(common.levels[w].name, n)} onClick={() => level(w)}>{common.levels[w].name}</button>; })}
      </div>
    </div>
  );
}

/** 手帐里的句子、一件事的各种问法：只有一条，列表就写里面的句子 */
function Sentences({ v, intents }: { v: DeckView; intents: Record<string, string> }) {
  const box = useRef<HTMLDivElement>(null), lines = v.clip?.lines ?? [], book = nowId(v)?.startsWith('book');
  useHere(box, v.line);
  return (
    <div className="pq">
      <p className="pq-count">{(book ? t.notes : t.lines)(lines.length)}</p>
      <div className="pq-box" ref={box}>
        <Rows n={lines.length}>{(i) => { const l = lines[i], q = typeof l?.q === 'string' && nowId(v)?.startsWith('asks') ? intents[l.q] : undefined; return l ? (
          <li key={i} className={cx('pq-row', i === v.line && 'now')} style={{ top: i * ROW }}>
            <button type="button" aria-current={i === v.line ? 'true' : undefined} onClick={() => deck.playFrom(i)}>
              <strong>{i === v.line ? <AudioLines size={18} role="img" aria-label={t.now} /> : null}<span><Ja p={l} /></span></strong>
              <small><span>{q ? askName(q) : l.zh}</span></small>
            </button>
          </li>
        ) : null; }}</Rows>
      </div>
    </div>
  );
}
