/** 手帐 /book?show=word|say|line&at=5|out&pack=…&q=…：记下来的词、说法、句子。能挑、能找、能盖住一边，挑完的送去播放页连着放；自己加、凑成一组、导出也在这里。?add=日文 直接打开「加一条」 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { Check, ChevronDown, Headphones, ListChecks, Paperclip, PencilLine, Plus, Search, Share, SlidersHorizontal, X } from 'lucide-react';
import { Say } from '../ai/parts';
import { hush, readyToSay, useCanSay } from '../audio';
import { book, common } from '../copy';
import { dayNo, dropNote } from '../engine';
import { byAi, dropPack, inOrder, notesIn, packOf, pagesOf, savePack, whereOf, type Page, type Where } from '../notes';
import { Seg } from '../play/FineSheet';
import { playMade } from '../play/open';
import { replace, usePath } from '../router';
import { bookMoved, closeMoved, setPrefs, update, useLearn } from '../store';
import type { Note, Pack, Prefs } from '../types';
import { Btn, IconBtn, Ja, toast, Zh } from '../ui';
import BookAdd from './BookAdd';
import BookEntry from './BookEntry';
import BookExport from './BookExport';
import { NameSheet, PickBar } from './BookPacks';
import { dayLabel, findNotes, hintOf, idsId, madeId, pickNotes, placesOf, readOf, signFor, soundsOf, sourceOf, undrop, type Kind } from './book-kit';
import { cx, HornBtn, useKeepScroll, useKept, useOne, type One } from './ca-kit';
import './Book.css';

const KINDS: Kind[] = ['all', 'word', 'say', 'line'], HIDES: Prefs['book']['hide'][] = ['none', 'ja', 'zh'], BYS: Prefs['book']['by'][] = ['new', 'place'];
const urlOf = (show: Kind, at: Where | undefined, q: string, pack = '') => { const x = new URLSearchParams({ ...(show === 'all' ? {} : { show }), ...(pack ? { pack } : at === undefined ? {} : { at: String(at) }), ...(q ? { q } : {}) }).toString(); return `/book${x ? `?${x}` : ''}`; };
const readAt = (s: string | null): Where | undefined => (s === 'out' || s === 'how' ? s : s === 'null' ? null : s && /^\d+$/.test(s) ? Number(s) : undefined);

/** 从一条里去听那段对话，回来接着翻：d 是手帐在返回记录里的第几层 */
let left: { d: number; id: string; ids: string[] } | null = null;
const depth = () => ((history.state ?? {}) as { d?: number }).d ?? 0;
/** 一次画几条 */
const STEP = 50;
/** 换「盖住哪边」以后，掀开过的从头算 */
const NONE: ReadonlySet<string> = new Set();

export default function Book() {
  const path = usePath(), learn = useLearn(), one = useOne(), params = new URLSearchParams(path.split('?')[1] ?? '');
  const show = KINDS.find((x) => x === params.get('show')) ?? 'all', q = params.get('q') ?? '', pack = packOf(learn, params.get('pack') ?? ''), at = pack ? undefined : readAt(params.get('at'));
  const [here] = useState(depth), [open, setOpen] = useState<{ ids: string[]; id: string } | null>(() => (left?.d === depth() ? left : null));
  const [add, setAdd] = useState<{ ja?: string; note?: Note } | null>(() => (params.has('add') ? { ja: params.get('add')! } : null)), [taking, setTaking] = useState(false);
  const [finding, setFinding] = useState(!!q), [old, setOld] = useState(false), [moved] = useState(bookMoved);
  /** 这次打开以后拿掉的，留在原处，能放回来 */
  const [gone, setGone] = useState<Note[]>([]);
  const moving = useRef(!!open);
  const { hide, by } = learn.prefs.book, { kana, speed } = learn.prefs;
  /** 正在挑几条。pack：在改哪一组 */
  const [picking, setPicking] = useState<{ ids: ReadonlySet<string>; pack?: string } | null>(null), [naming, setNaming] = useState<'new' | 'rename' | null>(null);
  /** 刚拆掉的那组，能放回来 */
  const [split, setSplit] = useState<Pack | null>(null), speaks = useCanSay();
  /** 种类、顺序、盖住哪边，平时收着 */
  const [looking, setLooking] = useKept('bkLook', false), now = [show !== 'all' && book.tabs[show], by !== 'new' && book.sort[by], hide !== 'none' && book.hide[hide]].filter(Boolean).join(' · ');
  /** 盖着的时候掀开过哪几条 */
  const [seen, setSeen] = useState(NONE);
  const look = (x: Partial<Prefs['book']>) => { setPrefs({ book: { hide, by, ...x } }); if (x.hide) setSeen(NONE); };
  // 关掉弹层也算「返回」，浏览器会滚回打开时的地方。翻过几条以后就不对了，滚到哪自己管
  useLayoutEffect(() => { history.scrollRestoration = 'manual'; }, []);
  useKeepScroll();
  useEffect(() => { left = null; closeMoved(); if (params.has('add')) replace(urlOf(show, at, q, pack?.id)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const today = dayNo(Date.now()), all = learn.book, base = useMemo(() => (pack ? notesIn(learn, pack) : learn.book), [learn, pack]), places = useMemo(() => placesOf(all), [all]);
  const mine = useMemo(() => findNotes(pickNotes(base, show, at), q), [base, show, at, q]);
  const { pages, order, known } = useMemo(() => {
    const has = new Set(all.map((n) => n.id)), off = findNotes(pickNotes(gone.filter((n) => !has.has(n.id) && (!pack || pack.notes.includes(n.id))), show, at), q), xs = [...mine, ...off];
    // 自己凑的一组：放进来的都要看，记住了的也不收起来
    const pages = pagesOf(pack ? xs : xs.filter((n) => !n.known), by);
    return { pages, order: pages.flatMap((p) => p.parts.flatMap((x) => x.notes)), known: pack ? [] : xs.filter((n) => n.known).sort((a, b) => b.known! - a.known!) };
  }, [all, mine, gone, pack, show, at, q, by]);
  const ids = useMemo(() => order.map((n) => n.id), [order]);

  const goto = (s: Kind, a: Where | undefined, p?: string) => { setGone([]); setLimit(STEP); replace(urlOf(s, a, q, p)); };
  const find = (s: string) => replace(urlOf(show, at, s, pack?.id));
  const put = (n: Note) => update((l) => undrop(l, n, Date.now()));
  const shut = () => { one.stop(); if (open) document.getElementById(`bk-${open.id}`)?.scrollIntoView({ block: 'nearest' }); setOpen(null); setTimeout(() => dispatchEvent(new Event('scroll')), 150); };
  // 一行点一下：盖着就掀开，没盖着就点开
  const act = useRef<(n: Note, known: boolean) => void>(() => {});
  act.current = (n, old) => {
    if (picking) { const ids = new Set(picking.ids); if (!ids.delete(n.id)) ids.add(n.id); setPicking({ ...picking, ids }); return; }
    if (hide !== 'none' && !seen.has(n.id)) { setSeen(new Set([...seen, n.id])); return; }
    one.stop(); setOpen({ ids: old ? known.map((x) => x.id) : ids, id: n.id });
  };
  /** 来自哪儿。没听过的那段不写标题：标题常常就是答案 */
  const from = (n: Note) => {
    const w = whereOf(n), f = sourceOf(n.from), name = n.own ? n.where ?? '' : f.clip && !learn.clips[n.from.clip]?.heard ? f.unit : f.name;
    return [by === 'place' && w !== null ? '' : signFor(w), name].filter(Boolean).join(' · ');
  };
  const row = (n: Note, old = false) => <Row key={n.id} n={n} from={from(n)} one={one} speed={speed} kana={kana} mask={hide === 'none' || seen.has(n.id) ? undefined : hide} hint={hide === 'ja'} off={!all.includes(n)} picked={picking ? picking.ids.has(n.id) : undefined} speaks={speaks} onAct={() => act.current(n, old)} onBack={() => put(n)} />;

  // 记了一年的人有上千条：先画眼前的几十条，快滚到底再往下画。画到第几条记在返回记录里，回来时才滚得到原来的地方
  const [limit, setLimit] = useKept('bkMore', STEP), end = useRef<HTMLDivElement>(null);
  const part = useMemo(() => { let n = limit; return pages.flatMap((p) => { if (n <= 0) return []; const parts = p.parts.flatMap((x) => { const notes = x.notes.slice(0, Math.max(0, n)); n -= notes.length; return notes.length ? [{ ...x, notes }] : []; }); return [{ ...p, parts, n: p.parts.reduce((k, x) => k + x.notes.length, 0) }]; }); }, [pages, limit]);
  const rest = order.length > limit;
  useEffect(() => {
    if (!rest || !end.current) return;
    const io = new IntersectionObserver((xs) => { if (xs.some((x) => x.isIntersecting)) setLimit(limit + STEP * 2); }, { rootMargin: '1200px' });
    io.observe(end.current); return () => io.disconnect();
  }, [rest, limit, setLimit]);
  /** 弹层里翻到了还没画的那条，先画出来再滚过去 */
  useEffect(() => { if (!open || !moving.current) return; const i = ids.indexOf(open.id); if (i >= limit) { setLimit(i + STEP); return; } moving.current = false; document.getElementById(`bk-${open.id}`)?.scrollIntoView({ block: 'center' }); }, [open, ids, limit, setLimit]);
  const head = (p: Pick<Page, 'day' | 'where'>) => (by === 'new' ? (p.day ? dayLabel(p.day, today) : book.noDay) : signFor(p.where));
  // 翻弹层里的下一条时，后面几百行不用跟着重算
  const body = useMemo(() => (
    <>
      {part.map((p, i) => (
        <section key={p.key}>
          <div className="bk-day"><h2>{head(p)}{by === 'place' ? <small>{book.count(p.n)}</small> : null}</h2>{!i && seen.size && hide !== 'none' ? <button type="button" className="bk-again" onClick={() => setSeen(NONE)}>{book.hide.again}</button> : null}</div>
          <div className="card bk-part">{p.parts.flatMap((x) => x.notes.map((n) => row(n)))}</div>
        </section>
      ))}
      {rest ? <div ref={end} className="bk-end" /> : null}
      {known.length && !rest ? (
        <section className="bk-known">
          <button type="button" className="ca-more" aria-expanded={old || !!q} onClick={() => setOld(!old)}>{book.knownList(known.length)}<ChevronDown size={18} aria-hidden="true" /></button>
          {old || q ? <div className="card bk-part">{known.map((n) => row(n, true))}</div> : null}
        </section>
      ) : null}
    </>
  ), [part, rest, known, old, q, by, hide, seen, today, all, picking, speaks, learn.prefs, learn.clips, one.playing, one.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 送去放的：眼前还没记住的；全都记住了，就放记住的那些 */
  const fresh = pack ? mine : mine.filter((n) => !n.known), sound = soundsOf(fresh.length ? fresh : mine, speaks);
  /** 都要在点击里直接叫：手机要先在点击里念过，后面才肯自己开口 */
  const send = (id: string) => { one.stop(); hush(); readyToSay(); playMade(id, 'book'); };
  const listen = () => send(madeId(inOrder(fresh.length ? fresh : mine, by), { kind: show, at, pack: pack?.id, all: !q && by === 'new' && !!fresh.length }));
  const chosen = picking ? inOrder(all.filter((n) => picking.ids.has(n.id)), by) : [], editing = picking?.pack ? packOf(learn, picking.pack) : undefined;
  const store = (p: Pack) => { update((l) => savePack(l, p)); setPicking(null); setNaming(null); toast(book.packs.saved); goto('all', undefined, p.id); };
  /** 都在一个地方的，先写上名牌；不是就写今天的日子 */
  const nameNow = () => { const w = new Set(chosen.map((n) => signFor(whereOf(n)))), d = new Date(); return w.size === 1 ? [...w][0] : common.day.date(d.getMonth() + 1, d.getDate()); };
  /** 按住一条，也能开始挑 */
  const press = useRef<{ t: number; x: number; y: number; done: boolean }>({ t: 0, x: 0, y: 0, done: false });
  const hold = {
    onPointerDown: (e: PointerEvent) => {
      clearTimeout(press.current.t); press.current.done = false;
      const el = (e.target as Element).closest('.bk-open')?.closest('.bk-row'); if (picking || !el || e.button) return;
      press.current = { x: e.clientX, y: e.clientY, done: false, t: window.setTimeout(() => { press.current.done = true; navigator.vibrate?.(10); one.stop(); setPicking({ ids: new Set([el.id.slice(3)]) }); }, 480) };
    },
    onPointerMove: (e: PointerEvent) => { if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) clearTimeout(press.current.t); },
    onPointerUp: () => clearTimeout(press.current.t), onPointerCancel: () => clearTimeout(press.current.t),
    // 松手那一下不算点
    onClickCapture: (e: MouseEvent) => { if (press.current.done) { press.current.done = false; e.stopPropagation(); e.preventDefault(); } },
    onContextMenu: (e: MouseEvent) => { if (press.current.done) e.preventDefault(); },
  };
  const bare = !all.length && !gone.length, none = !pages.length && !known.length;
  /** 眼前没有，整本里有几条 */
  const more = q && none && (show !== 'all' || at !== undefined || pack) ? findNotes(all, q).length : 0;
  /** 按钮下面一行：找到几条，几条放不了 */
  const said = [q && book.found(mine.length), !sound.lines ? book.allMute : !sound.mute ? '' : speaks ? book.spoken(sound.mute, sound.lines) : book.mute(sound.mute)].filter(Boolean).join('，');

  if (bare) return (
    <main className="page bk">
      <header className="bk-head"><h1 className="h1">{book.title}</h1></header>
      <div className="ca-empty"><p><Zh>{book.empty.all}</Zh></p><Btn kind="primary" onClick={() => setAdd({})}><Plus size={20} aria-hidden="true" />{book.add.title}</Btn></div>
      {add ? <BookAdd {...add} onClose={() => setAdd(null)} onOpen={() => {}} /> : null}
    </main>
  );
  return (
    <main className="page bk">
      <header className="bk-head">
        <h1 className={finding ? 'vh' : 'h1'}>{book.title}</h1>
        {finding ? <Finder q={q} onFind={find} onEnd={() => { setFinding(false); if (q) find(''); }} /> : (
          <>
            <p className="bk-count" role="status">{book.count(mine.length)}</p>
            <div className="bk-tools">
              <IconBtn label={book.search.label} onClick={() => { flushSync(() => setFinding(true)); document.querySelector<HTMLInputElement>('.bk-find input')?.focus(); }}><Search size={22} /></IconBtn>
              <IconBtn label={book.packs.pick} aria-pressed={!!picking} onClick={() => { one.stop(); setPicking(picking ? null : { ids: new Set() }); }}><ListChecks size={22} /></IconBtn>
              <IconBtn label={book.export.title} onClick={() => setTaking(true)}><Share size={21} /></IconBtn>
              <button type="button" className="bk-add" onClick={() => setAdd({})}><Plus size={19} aria-hidden="true" />{book.add.title}</button>
            </div>
          </>
        )}
      </header>
      {moved ? <p className="bk-moved" role="status">{book.moved}</p> : null}
      {places.length > 1 || at !== undefined || learn.packs.length ? <Places places={places} at={at} packs={learn.packs.map((p) => ({ p, n: notesIn(learn, p).length }))} pack={pack?.id} onPick={(a, p) => goto(show, a, p)} /> : null}
      {split ? <p className="bk-split" role="status"><span>{book.packs.dropped(split.name)}</span><Btn kind="text" onClick={() => { update((l) => savePack(l, split)); setSplit(null); }}>{book.putBack}</Btn></p> : null}

      <div className="bk-do">
        {none ? null : <Btn kind="primary" className="bk-listen" disabled={!sound.lines} onClick={listen}><Headphones size={20} aria-hidden="true" />{book.listen}{sound.lines ? <small>{book.lines(sound.lines)}</small> : null}</Btn>}
        <button type="button" className={cx('bk-now', !!now && 'on')} aria-expanded={looking} aria-controls="bk-look" aria-label={book.look.open(now)} onClick={() => setLooking(!looking)}><SlidersHorizontal size={18} aria-hidden="true" /><span>{now || book.look.name}</span><ChevronDown size={18} aria-hidden="true" /></button>
        {said && !none ? <p className="bk-mute" role={q ? 'status' : undefined}>{said}</p> : null}
      </div>
      {looking ? (
        <div className="bk-look" id="bk-look">
          <span id="bk-lk">{book.look.kind}</span><Seg by="bk-lk" on={show} items={KINDS.map((key) => ({ key, name: book.tabs[key] }))} onPick={(s) => goto(s, at, pack?.id)} />
          <span id="bk-ls">{book.look.sort}</span><Seg by="bk-ls" on={by} items={BYS.map((key) => ({ key, name: book.sort[key] }))} onPick={(by) => look({ by })} />
          <span id="bk-lh">{book.hide.label}</span><Seg by="bk-lh" on={hide} items={HIDES.map((key) => ({ key, name: book.hide[key] }))} onPick={(hide) => look({ hide })} />
          <button type="button" className="bk-kana" aria-pressed={kana} onClick={() => setPrefs({ kana: !kana })}><i aria-hidden="true">{kana ? <Check size={14} strokeWidth={3} /> : null}</i>{common.kana}</button>
        </div>
      ) : null}
      {none ? (
        <div className="bk-none">
          {q ? <><p role="status"><Zh>{book.search.none(q)}</Zh></p>{more ? <Btn onClick={() => goto('all', undefined)}>{book.search.more(more)}</Btn> : null}<Btn onClick={() => setAdd({ ja: q })}><Plus size={19} aria-hidden="true" />{book.search.add(q)}</Btn></>
            : <p><Zh>{pack ? book.packs.empty : at === 'out' ? book.empty.out : at === 'how' ? book.empty.all : at !== undefined ? (show === 'all' ? book.empty.at(signFor(at)) : book.empty.atKind(signFor(at), book.tabs[show])) : book.empty[show]}</Zh></p>}
        </div>
      ) : null}
      {pack && !picking ? (
        <div className="bk-pack">
          <Btn kind="text" onClick={() => { one.stop(); setPicking({ ids: new Set(notesIn(learn, pack).map((n) => n.id)), pack: pack.id }); }}>{book.packs.edit}</Btn>
          <Btn kind="text" onClick={() => setNaming('rename')}>{book.packs.rename}</Btn>
          <Btn kind="text" onClick={() => { setSplit(pack); update((l) => dropPack(l, pack.id)); goto(show, undefined); }}>{book.packs.drop}</Btn>
        </div>
      ) : null}
      {!pages.length && known.length && !q ? <p className="bk-none">{book.allKnown}</p> : null}
      <div className={cx('bk-list', picking && 'picking')} {...hold}>{body}</div>

      {picking ? (
        <PickBar n={chosen.length} pack={editing} all={!!ids.length && ids.every((id) => picking.ids.has(id))} canPlay={soundsOf(chosen, speaks).lines > 0} onStop={() => setPicking(null)}
          onAll={() => { const all = ids.every((id) => picking.ids.has(id)), next = new Set(picking.ids); for (const id of ids) if (all) next.delete(id); else next.add(id); setPicking({ ...picking, ids: next }); }}
          onPlay={() => send(idsId(chosen))} onSave={() => { if (editing) store({ ...editing, notes: chosen.map((n) => n.id) }); else setNaming('new'); }} />
      ) : null}
      {naming === 'new' && picking ? <NameSheet title={book.packs.save} name={nameNow()} into={learn.packs} ok={book.packs.named} onClose={() => setNaming(null)} onInto={(p) => store({ ...p, notes: [...new Set([...p.notes, ...picking.ids])] })} onSave={(name) => store({ id: `p:${Date.now()}`, name, notes: chosen.map((n) => n.id), at: Date.now() })} /> : null}
      {naming === 'rename' && pack ? <NameSheet title={book.packs.rename} name={pack.name} ok={book.packs.named} onClose={() => setNaming(null)} onSave={(name) => { update((l) => savePack(l, { ...pack, name })); setNaming(null); }} /> : null}

      {taking ? <BookExport now={picking && chosen.length ? chosen : mine} all={all} by={by} onClose={() => setTaking(false)} /> : null}
      {open ? (
        <BookEntry {...open} one={one} gone={gone} onBack={put} onLeave={() => { left = { ...open, d: here }; }} onPlay={send} onClose={shut} onEdit={(note) => setAdd({ note })}
          onMove={(id) => { moving.current = true; setOpen({ ...open, id }); }}
          onDrop={(n) => { setGone([...gone.filter((x) => x.id !== n.id), n]); update((l) => dropNote(l, n.id, Date.now())); }} />
      ) : null}
      {add ? <BookAdd {...add} place={typeof at === 'number' ? at : undefined} onClose={() => setAdd(null)} onOpen={(id) => { setAdd(null); setOpen({ ids: [id], id }); }} /> : null}
    </main>
  );
}

interface RowProps { n: Note; from: string; one: One; speed: number; kana: boolean; /** 盖着哪一边 */ mask?: 'ja' | 'zh'; /** 盖日文的时候：中文下面写一句说明。掀开了也留着，行不会一跳 */ hint: boolean; off: boolean; /** 正在挑：挑上了没有 */ picked?: boolean; /** 手机有日语声音 */ speaks: boolean; onAct(): void; onBack(): void }
const at = ({ one, n }: RowProps) => (one.playing === `bk:${n.id}` ? 2 : one.loading === `bk:${n.id}` ? 1 : 0);
/** 几百行一起画，只有自己变了才重画 */
const Row = memo(function Row({ n, from, one, speed, kana, mask, hint, off, picked, speaks, onAct, onBack }: RowProps) {
  const read = kana && n.kind !== 'line' && !n.ruby ? readOf(n) : undefined, k = `bk:${n.id}`, tip = hint ? hintOf(n) : '';
  if (off) return <div id={`bk-${n.id}`} className="bk-row off"><span className="bk-ja ca-grow" lang="ja">{n.ja}</span><Btn kind="text" aria-label={`${book.putBack}：${n.ja}`} onClick={onBack}>{book.putBack}</Btn></div>;
  return (
    <div id={`bk-${n.id}`} className={cx('bk-row', n.kind, mask && 'mask', picked && 'picked')}>
      <button type="button" className="bk-open ca-grow" aria-pressed={picked} aria-haspopup={mask || picked !== undefined ? undefined : 'dialog'} aria-label={mask === 'ja' ? [n.zh, tip, book.hide.open.ja].filter(Boolean).join('，') : mask === 'zh' ? `${n.ja}，${book.hide.open.zh}` : undefined} onClick={onAct}>
        {picked === undefined ? null : <i className="bk-tick" aria-hidden="true">{picked ? <Check size={16} strokeWidth={3} /> : null}</i>}
        {mask === 'ja' ? <Cloth len={n.ja.length} big /> : <span className="bk-ja"><Ja p={{ ja: n.ja, ruby: n.ruby, kana: n.kind === 'line' ? n.read : undefined }} kana={kana} />{n.base ? <span className="bk-read" lang="ja">{n.base}</span> : null}{read ? <span className="bk-read" lang="ja">{read}</span> : null}</span>}
        {mask === 'zh' ? <Cloth len={n.zh.length} /> : n.zh ? <span className="bk-zh"><Zh>{n.zh}</Zh></span> : null}
        {tip ? <span className="bk-tip"><Zh>{tip}</Zh></span> : null}
        {/* 备注里常常写着答案，盖着的时候一起收起来 */}
        {n.mine && !mask ? <span className="bk-mine"><PencilLine size={14} aria-hidden="true" /><span>{n.mine}</span></span> : null}
        <span className="bk-small">{from ? <span>{from}</span> : null}{n.again ? <b>{book.metAgain(n.again)}</b> : null}{byAi(n) ? <i className="bk-ai">{book.byAi}</i> : null}</span>
      </button>
      {n.from.recording ? <HornBtn one={one} k={k} ja={mask === 'ja' ? book.hide.hear : n.from.ja} onClick={() => void one.tap(k, () => ({ recording: n.from.recording, rate: speed }))} /> : speaks ? <Say j={{ ja: n.ja, read: n.read }} className="bk-say" /> : null}
    </div>
  );
}, (a, b) => a.n === b.n && a.from === b.from && a.speed === b.speed && a.kana === b.kana && a.mask === b.mask && a.hint === b.hint && a.off === b.off && a.picked === b.picked && a.speaks === b.speaks && at(a) === at(b));
/** 盖着的那一行：长短跟底下的字差不多 */
const Cloth = ({ len, big }: { len: number; big?: boolean }) => <span className={cx('bk-cloth', big && 'big')} style={{ width: `min(100%,${Math.max(3, len) + .5}em)` }} aria-hidden="true" />;

/* ---------- 按地方看 ---------- */
function Places({ places, at, packs, pack, onPick }: { places: { where: Where; n: number }[]; at: Where | undefined; /** 自己凑的几组，排在地方前面 */ packs: { p: Pack; n: number }[]; pack?: string; onPick(at: Where | undefined, pack?: string): void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [at, pack]);
  return (
    <div className="bk-places" role="group" aria-label={book.places.label} ref={box}>
      <button type="button" aria-pressed={at === undefined && !pack} onClick={() => onPick(undefined)}>{book.places.all}</button>
      {packs.map(({ p, n }) => <button key={p.id} type="button" className="bk-chip" aria-label={book.packs.label(book.packs.one(p.name, n))} aria-pressed={pack === p.id} onClick={() => onPick(undefined, pack === p.id ? undefined : p.id)}><Paperclip size={15} aria-hidden="true" />{book.packs.one(p.name, n)}</button>)}
      {places.map(({ where, n }) => <button key={String(where)} type="button" aria-pressed={at === where} onClick={() => onPick(at === where ? undefined : where)}>{book.places.one(signFor(where), n)}</button>)}
      {at !== undefined && !places.some((p) => p.where === at) ? <button type="button" aria-pressed onClick={() => onPick(undefined)}>{signFor(at)}</button> : null}
    </div>
  );
}

/* ---------- 找 ---------- */
function Finder({ q, onFind, onEnd }: { q: string; onFind(q: string): void; onEnd(): void }) {
  const [text, setText] = useState(q), [word, setWord] = useState(q), synced = useRef(q), find = useRef(onFind); find.current = onFind;
  useEffect(() => { const t = setTimeout(() => { const s = word.trim(); if (s !== synced.current) { synced.current = s; find.current(s); } }, 200); return () => clearTimeout(t); }, [word]);
  return (
    <form className="bk-finder" role="search" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}>
      <label htmlFor="bk-q">{book.search.about}</label>
      <div className="bk-find">
        <Search size={20} aria-hidden="true" />
        {/* 输入法还没选好字时不找 */}
        <input id="bk-q" type="search" enterKeyHint="search" autoComplete="off" value={text} onKeyDown={(e) => { if (e.key === 'Escape') onEnd(); }}
          onChange={(e) => { setText(e.target.value); if (!(e.nativeEvent as InputEvent).isComposing) setWord(e.target.value); }} onCompositionEnd={(e) => setWord(e.currentTarget.value)} />
        <IconBtn label={book.search.clear} onClick={onEnd}><X size={20} /></IconBtn>
      </div>
    </form>
  );
}
