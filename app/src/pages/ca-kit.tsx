/** 找、一个地方、对方会怎么说、做题、手帐几页共用的零件。 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, BookmarkPlus, Check, ChevronRight, LoaderCircle, Square, Volume2 } from 'lucide-react';
import { playOne, rateOf, stopAll, usePlaying, whyFailed } from '../audio';
import { getClip, getUnit, UNITS, unitOf } from '../content';
import { common, find, place as words, records } from '../copy';
import { dayNo, isLong, progress, toggleLater } from '../engine';
import { lineNote, toggleNote, useKept as useInBook, type NewNote } from '../notes';
import type { Source } from '../play/deck';
import { playList } from '../play/open';
import { back, cameFrom, go } from '../router';
import { getLearn, update, useLearn } from '../store';
import type { Clip, ClipHead, Learn, Phrase, Unit, UnitHead } from '../types';
import { picking } from '../ui/pick';
import { IconBtn, Link, toast, UnitIcon, Zh } from '../ui';
import { dayLabel } from './day';
import './ca-kit.css';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/* ---------- 返回时回到原来的样子 ----------
   展开了哪些、滚到哪里，记在这一条浏览记录里；从别的入口新打开的页面不受影响。 */
const peek = () => (history.state && typeof history.state === 'object' ? history.state : {}) as Record<string, unknown>;
const keep = (k: string, v: unknown) => history.replaceState({ ...peek(), [k]: v }, '');

export function useKept<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => (key in peek() ? (peek()[key] as T) : init));
  return [v, useCallback((x: T) => { set(x); keep(key, x); }, [key])];
}
export function useKeepScroll() {
  useEffect(() => {
    const y = Number(peek().caY) || 0;
    let raf = 0, t = 0, n = 0;
    const again = () => { scrollTo(0, y); if (Math.abs(scrollY - y) > 2 && ++n < 20) raf = requestAnimationFrame(again); };
    if (y) raf = requestAnimationFrame(again);
    const save = () => { clearTimeout(t); t = window.setTimeout(() => keep('caY', Math.round(scrollY)), 150); };
    addEventListener('scroll', save, { passive: true });
    return () => { removeEventListener('scroll', save); cancelAnimationFrame(raf); clearTimeout(t); };
  }, []);
}

/* ---------- 放一句 ---------- */
export interface Sound { recording: string; rate: number }
/** 已经读到的内容：放句子时要用里面的录音和快慢 */
const ready = new Map<string, Unit>();
export async function warm(units: string[]) {
  for (const id of new Set(units)) try { ready.set(id, ready.get(id) ?? await getUnit(id)); } catch { return; }
}
const load = (id: string) => getUnit(id).then((u) => { ready.set(id, u); return u; });
/** 对话里某一句的录音。有 fallback 时不等内容，先用正常快慢放 */
export function lineSound(clip: string, line: number, speed: number, fallback?: string): Sound | Promise<Sound> {
  const pick = (c: Clip | null | undefined): Sound => {
    const l = c?.lines[line];
    if (!c || !l) throw new Error('line');
    return { recording: l.recording, rate: rateOf(c, l.isMe, speed) };
  };
  const id = unitOf(clip), u = ready.get(id), find = (x: Unit) => pick(x.clips.find((c) => c.id === clip));
  if (u) return find(u);
  if (fallback) return { recording: fallback, rate: speed };
  return isLong(clip) ? getClip(clip).then(pick) : load(id).then(find);
}
/** 搜索结果里的一句：对话里的、常用句里的、题里的（编号的写法见 content.ts 的 SearchRow） */
export function rowSound(id: string, i: number, speed: number): Sound | Promise<Sound> {
  const unit = unitOf(id), [part, reply] = id.slice(unit.length + 1).split('/');
  if (/^\d/.test(part)) return lineSound(id, i, speed);
  const pick = (u: Unit): Sound => {
    const ask = u.asks.find((a) => a.id === `${unit}-${part}`);
    const p = part === 'say' ? u.say[i] : ask ? (reply ? ask.replies : ask.variants)[i] : u.tests.find((t) => t.id === id)?.listen;
    if (!p?.recording) throw new Error('line');
    return { recording: p.recording, rate: speed };
  };
  const u = ready.get(unit);
  return u ? pick(u) : load(unit).then(pick);
}

/** 搜到的一句，记下来的样子 */
async function noteAt(id: string, i: number): Promise<NewNote> {
  const unit = unitOf(id), [part, reply] = id.slice(unit.length + 1).split('/');
  if (/^\d/.test(part) || isLong(id)) { const l = (await getClip(id))?.lines[i]; if (!l) throw new Error('line'); return lineNote(id, i, l); }
  const u = await load(unit), ask = u.asks.find((a) => a.id === `${unit}-${part}`), p = part === 'say' ? u.say[i] : ask ? (reply ? ask.replies : ask.variants)[i] : u.tests.find((t) => t.id === id)?.listen;
  if (!p) throw new Error('line');
  return phraseNote(id, i, p);
}

export type Outcome = 'done' | 'cut' | 'failed';
export function useOne() {
  const playing = usePlaying();
  const [loading, setLoading] = useState<string | null>(null);
  const turn = useRef(0);
  useEffect(() => () => { turn.current++; }, []);
  const stop = useCallback(() => { turn.current++; setLoading(null); stopAll(); }, []);
  /** 放一条，说得出是放完了、被打断了，还是放不出来 */
  const run = useCallback(async (key: string, get: () => Sound | Promise<Sound>): Promise<Outcome> => {
    const me = ++turn.current;
    const mine = () => turn.current === me;
    setLoading(null);
    try {
      let s = get();
      if (s instanceof Promise) { stopAll(); setLoading(key); s = await s; if (!mine()) return 'cut'; setLoading(null); }
      if (await playOne(s.recording, { rate: s.rate, key })) return 'done';
      return mine() ? 'failed' : 'cut';
    } catch {
      if (!mine()) return 'cut';
      setLoading(null);
      return 'failed';
    }
  }, []);
  const busy = playing ?? loading;
  /** 点一下放，再点一下停 */
  const tap = async (key: string, get: () => Sound | Promise<Sound>) => {
    if (busy === key) { stop(); return; }
    if (await run(key, get) === 'failed') toast(whyFailed() ?? common.sound.failed);
  };
  return { playing, loading, run, tap, stop };
}
export type One = ReturnType<typeof useOne>;

/** 圆形喇叭图标：没放 / 正在读 / 正在放 */
export const Horn = ({ one, k, big }: { one: One; k: string; big?: boolean }) => {
  const n = big ? 34 : 20;
  return (
    <span className={cx('ca-horn', big && 'big', one.playing === k && 'on')} aria-hidden="true">
      {one.playing === k ? <Square size={big ? 28 : 16} fill="currentColor" /> : one.loading === k ? <LoaderCircle size={n} className="ca-spin" /> : <Volume2 size={n} />}
    </span>
  );
};
export const HornBtn = ({ one, k, ja, onClick }: { one: One; k: string; ja: string; onClick: () => void }) => (
  <button type="button" className="ca-hornbtn" aria-label={(one.playing === k ? common.stopHear : common.hear)(ja)} onClick={onClick}><Horn one={one} k={k} /></button>
);

/** 点了放录音的一行。用 div 不用 button：里面的句子要能选中复制 */
export const SayRow = ({ id, className, onSay, children }: { id: string; className?: string; onSay: () => void; children: ReactNode }) => (
  <div role="button" tabIndex={0} data-id={id} className={cx('ca-say', className)} onClick={(e) => { if (!picking(e)) onSay(); }}
    onKeyDown={(e: KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) onSay(); } }}>{children}</div>
);

/** 点了去别的页面的一行句子。手机上长按链接出来的是菜单，选不了字，所以也用 div；⌘、Ctrl、中键照样开新标签。onGo：普通点击时改做别的 */
export const GoRow = ({ to, onGo, className, children }: { to: string; onGo?: () => void; className?: string; children: ReactNode }) => {
  const tab = () => { window.open(`#${to}`, '_blank'); }, open = () => (onGo ? onGo() : go(to));
  return (
    <div role="link" tabIndex={0} className={cx('ca-say', className)} onClick={(e) => { if (picking(e)) return; if (e.metaKey || e.ctrlKey) tab(); else open(); }} onAuxClick={(e) => { if (e.button === 1) tab(); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (e.metaKey || e.ctrlKey) tab(); else open(); } }}>{children}</div>
  );
};

/* ---------- 记下来 ---------- */
/** 常用句、题里的一句。它们不属于某段对话，from.clip 写的是它自己的编号（「1.1-Q1」「1.1-T3」「0.3-001」），点了去哪用 ca-search 的 placeOf */
export const phraseNote = (from: string, i: number, p: Phrase): NewNote => {
  // 有的 ruby 只切了换行、没标读音，留着的话汉字上就没有读音了
  const ruby = p.ruby?.includes('{') ? { ruby: p.ruby } : {};
  return { id: `l:${from}/${i}`, kind: 'line', ja: p.ja, ...ruby, read: p.kana, zh: p.zh, from: { clip: from, line: i, ja: p.ja, zh: p.zh, ...ruby, recording: p.recording ?? '' } };
};
/** 记下来，再点一下拿出来。写过备注、存着文桑回答的不在这里删：一下就没了，找不回来 */
function keepOrDrop(note: NewNote) {
  const { book } = getLearn(), had = book.find((n) => n.id === note.id);
  if (had && (had.mine || had.again || (had.why ?? '').includes('\n\n'))) { toast(common.keptStay); return; }
  if (toggleNote(note) && !book.length) toast(common.keptFirst);
}
const KeepBtn = ({ id, ja, onClick }: { id: string; ja: string; onClick: () => void }) => {
  const kept = useInBook()(id);
  return <IconBtn className={cx('ca-keep', kept && 'on')} label={common.keepLine(ja)} aria-pressed={kept} onClick={onClick}>{kept ? <BookmarkCheck size={20} /> : <BookmarkPlus size={20} />}</IconBtn>;
};
/** 列表里只有图标的「记下来」 */
export const KeepIcon = ({ note }: { note: NewNote }) => <KeepBtn id={note.id} ja={note.ja} onClick={() => keepOrDrop(note)} />;
/** 搜到的一句：手里只有字，录音在哪要点的时候现读 */
export const KeepFound = ({ id, i, ja }: { id: string; i: number; ja: string }) => (
  <KeepBtn id={`l:${id}/${i}`} ja={ja} onClick={() => {
    const had = getLearn().book.find((n) => n.id === `l:${id}/${i}`);
    if (had) keepOrDrop(had); else noteAt(id, i).then(keepOrDrop, () => toast(common.failed));
  }} />
);

/* ---------- 列表里的一行 ---------- */
interface ClipRowProps {
  c: ClipHead;
  /** 点了怎么放。没有 onGo 时：放 ids 这张列表，从这一段开始；by 是这张列表从哪来的 */
  ids?: string[]; by?: Exclude<Source, { by: 'filter' }>; onGo?: () => void;
  /** 几个地方混在一起时，写在哪儿 */
  place?: string;
  /** 写不写什么时候听过。已经按日子分好的不用写 */
  seen?: boolean;
  /** 下面再写一行标题：搜的就是标题里的字 */
  named?: boolean;
  /** 停在第几句（从 0 起） */
  stop?: number;
  /** 右边换成别的，不放「回头再听」 */
  right?: ReactNode;
}
/** 一段对话。写短名：标题常常就是答案，短名不会，听过前后也都叫这个。右边是「回头再听」的开关 */
export function ClipRow({ c, ids = [c.id], by = { by: 'link' }, onGo, place, seen = true, named, stop, right }: ClipRowProps) {
  const s = useLearn().clips[c.id], later = !!s?.later, name = c.s || UNITS[unitOf(c.id)]?.name || c.title;
  return (
    <div className="ca-clip">
      <Link className="ca-grow" to={`/play/${c.id}`} onGo={onGo ?? (() => playList(by, ids, c.id, stop))}>
        <strong><Zh>{name}</Zh></strong>
        {named && c.title !== name ? <em><Zh>{c.title}</Zh></em> : null}
        <small>{stop !== undefined ? <b>{records.stopped(stop + 1)}</b> : null}{place ? <span>{place}</span> : null}{c.sec ? <span>{common.length(c.sec)}</span> : null}{seen && s?.heard ? <span className="ok"><Check size={15} strokeWidth={2.6} aria-hidden="true" />{find.heard(s.at ? dayLabel(dayNo(s.at), dayNo(Date.now())) : null)}</span> : null}{s?.said ? <span className="ok"><Check size={15} strokeWidth={2.6} aria-hidden="true" />{words.marks.said}</span> : null}</small>
      </Link>
      {right ?? <IconBtn className={cx('ca-later', later && 'on')} label={words.laterFor(name)} aria-pressed={later} onClick={() => update((l) => toggleLater(l, c.id, Date.now()))}><Bookmark size={20} fill={later ? 'currentColor' : 'none'} /></IconBtn>}
    </div>
  );
}
/** 这里有几段、听过几段；只有题的，写有几题、做过几题 */
export function countText(learn: Learn, head: UnitHead): string {
  const p = progress(learn, head);
  return p.total ? find.count(p.total, p.heard) : words.quiz.count(p.bank.all, p.bank.done, p.bank.right);
}
/** 小场景的一行：小图标、名字、说明、有几段 */
export const UnitRow = ({ head, sub, status }: { head: UnitHead; sub: string; status?: string }) => (
  <Link className="ca-unitrow" to={`/unit/${head.id}`}>
    <UnitIcon head={head} />
    <span className="ca-grow"><strong><Zh>{head.name}</Zh></strong><small><Zh>{sub}</Zh></small>{status ? <em>{status}</em> : null}</span>
    <ChevronRight size={20} aria-hidden="true" />
  </Link>
);

/* ---------- 小件 ---------- */
/** 左上角的返回。to、children：上面一层是哪、叫什么。从别处（搜索、练习记录）来的，回到来的地方，只写「返回」 */
export const BackLink = ({ children, to }: { children: ReactNode; to: string }) => {
  const [other] = useState(() => { const x = cameFrom(); return x !== null && x.split('?')[0] !== to; });
  return <Link className="ca-back" to={to} onGo={() => back(to)}><ArrowLeft size={20} aria-hidden="true" />{other ? common.back : children}</Link>;
};
/** 空着的时候：一句话，一个按钮。到处一个样子、一个位置 */
export const Empty = ({ children, to, label, onGo, title }: { children: string; to: string; label: string; onGo?: () => void; /** 这一页没有别的标题，这句话就是 */ title?: boolean }) => (
  <div className="ca-empty">{title ? <h1><Zh>{children}</Zh></h1> : <p><Zh>{children}</Zh></p>}<Link className="btn primary" to={to} onGo={onGo}>{label}</Link></div>
);
export const Missing = ({ what = common.noPage, to = '/find', label = common.toScenes }: { what?: string; to?: string; label?: string }) => <main className="page"><Empty to={to} label={label} title>{what}</Empty></main>;
