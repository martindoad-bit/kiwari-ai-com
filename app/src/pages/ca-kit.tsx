/** 搜索、听过的、下载、设置几页共用的零件，别的页面也拿去用：回来还在原处、放一句、喇叭、收藏、一行对话 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Bookmark, ChevronLeft, LoaderCircle, Play, Square, Volume2 } from 'lucide-react';
import { playOne, rateNow, stopAll, usePlaying, whyFailed } from '../audio';
import { getClip, getUnit, unitOf } from '../content';
import { common } from '../copy';
import { isLong } from '../engine';
import { lineNote, toggleNote, useKept as useInBook, type NewNote } from '../notes';
import { homeOf } from '../play/list';
import { back } from '../router';
import { getLearn } from '../store';
import type { Clip, ClipHead, Note, Phrase, Unit } from '../types';
import { picking } from '../ui/pick';
import { IconBtn, Link, Pix, toast, Zh } from '../ui';
import { whereOf } from '../world';
import { thing } from '../world/things';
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
/** 对话里某一句的录音 */
function lineSound(clip: string, line: number): Sound | Promise<Sound> {
  const pick = (c: Clip | null | undefined): Sound => {
    const l = c?.lines[line];
    if (!c || !l) throw new Error('line');
    return { recording: l.recording, rate: rateNow(c, l.isMe) };
  };
  const id = unitOf(clip), u = ready.get(id), find = (x: Unit) => pick(x.clips.find((c) => c.id === clip));
  if (u) return find(u);
  return isLong(clip) ? getClip(clip).then(pick) : load(id).then(find);
}
/** 搜索结果里的一句：对话里的、常用句里的（编号的写法见 content.ts 的 SearchRow） */
export function rowSound(id: string, i: number): Sound | Promise<Sound> {
  const unit = unitOf(id), [part, reply] = id.slice(unit.length + 1).split('/');
  if (/^\d/.test(part)) return lineSound(id, i);
  const pick = (u: Unit): Sound => {
    const ask = u.asks.find((a) => a.id === `${unit}-${part}`);
    const p = part === 'say' ? u.say[i] : ask ? (reply ? ask.replies : ask.variants)[i] : undefined;
    if (!p?.recording) throw new Error('line');
    return { recording: p.recording, rate: rateNow() };
  };
  const u = ready.get(unit);
  return u ? pick(u) : load(unit).then(pick);
}

/** 搜到的一句，收藏的样子 */
export async function noteAt(id: string, i: number): Promise<NewNote> {
  const unit = unitOf(id), [part, reply] = id.slice(unit.length + 1).split('/');
  if (/^\d/.test(part) || isLong(id)) { const l = (await getClip(id))?.lines[i]; if (!l) throw new Error('line'); return lineNote(id, i, l); }
  const u = await load(unit), ask = u.asks.find((a) => a.id === `${unit}-${part}`), p = part === 'say' ? u.say[i] : ask ? (reply ? ask.replies : ask.variants)[i] : undefined;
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

/* ---------- 收藏 ---------- */
/** 常用句里的一句。它们不属于某段对话，from.clip 写的是它自己的编号（「1.1-Q1」「1.1-say」），点了去哪用 ca-search 的 placeOf */
export const phraseNote = (from: string, i: number, p: Phrase): NewNote => {
  // 有的 ruby 只切了换行、没标读音，留着的话汉字上就没有读音了
  const ruby = p.ruby?.includes('{') ? { ruby: p.ruby } : {};
  return { id: `l:${from}/${i}`, kind: 'line', ja: p.ja, ...ruby, read: p.kana, zh: p.zh, from: { clip: from, line: i, ja: p.ja, zh: p.zh, ...ruby, recording: p.recording ?? '' } };
};
/** 刚拿掉的：再点一下，备注、文桑的回答都原样回来 */
const gone = new Map<string, Note>();
/** 收藏，再点一下拿掉 */
function keepOrDrop(note: NewNote) {
  const had = getLearn().book.find((n) => n.id === note.id);
  if (had) gone.set(note.id, had);
  toggleNote(had ?? gone.get(note.id) ?? note);
}
const Mark = ({ on }: { on: boolean }) => <Bookmark size={20} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />;
/** [收着没有, 点一下] */
function useKeepNote(note: NewNote): [boolean, () => void] { return [useInBook()(note.id), () => keepOrDrop(note)]; }
/** 只有图标的 */
export function KeepIcon({ note }: { note: NewNote }) {
  const [on, press] = useKeepNote(note);
  return <IconBtn className={cx('ca-keep', on && 'on')} label={`${on ? common.names.kept : common.names.keep}：${note.ja}`} aria-pressed={on} onClick={press}><Mark on={on} /></IconBtn>;
}
/** 写着「收藏」的 */
const Tool = ({ on, onClick }: { on: boolean; onClick(): void }) => <button type="button" className={cx('ca-tool', on && 'on')} aria-pressed={on} onClick={onClick}><Mark on={on} />{on ? common.names.kept : common.names.keep}</button>;
export function KeepTool({ note }: { note: NewNote }) { const [on, press] = useKeepNote(note); return <Tool on={on} onClick={press} />; }
/** 搜到的一句：手里只有字，录音在哪要点的时候现读 */
export function KeepFound({ id, i }: { id: string; i: number }) {
  const key = `l:${id}/${i}`, on = useInBook()(key);
  return <Tool on={on} onClick={() => { const had = getLearn().book.find((n) => n.id === key); if (had) keepOrDrop(had); else noteAt(id, i).then(keepOrDrop, () => toast(common.failed)); }} />;
}

/* ---------- 一件事、一行对话 ---------- */
export const unitName = (unit: string) => thing(unit).name;
/** 这件事的像素小图 */
export const UnitPic = ({ unit }: { unit: string }) => <Pix name={thing(unit).icon} size={40} />;
/** 标题常常就是答案，写的是短名 */
export const ClipRow = ({ c, lost, onGo }: { c: ClipHead; /** 里面有一句没听懂 */ lost?: boolean; /** 点了就放 */ onGo(): void }) => (
  <button type="button" className="li ca-clip" onClick={onGo}><UnitPic unit={homeOf(c.id)} /><span className="grow"><b><Zh>{c.s || c.title}</Zh></b><small><Zh>{whereOf(c.id)}</Zh>{lost ? <i className="ca-lost">{common.names.lost}</i> : null}</small></span><Play size={18} fill="currentColor" aria-hidden="true" /></button>
);

/* ---------- 小件 ---------- */
/** 里面几页的顶上：返回、名字 */
export const Top = ({ title, to }: { title: string; /** 直接打开的，返回到哪 */ to: string }) => (
  <header className="ca-top"><IconBtn up label={common.back} onClick={() => back(to)}><ChevronLeft size={24} /></IconBtn><h1>{title}</h1></header>
);
/** 空着的时候：一句话，一个按钮。到处一个样子、一个位置 */
export const Empty = ({ children, to, label, onGo, title }: { children: string; to: string; label: string; onGo?: () => void; /** 这一页没有别的标题，这句话就是 */ title?: boolean }) => (
  <div className="ca-empty">{title ? <h1><Zh>{children}</Zh></h1> : <p><Zh>{children}</Zh></p>}<Link className="btn primary" to={to} onGo={onGo}>{label}</Link></div>
);
export const Missing = ({ what = common.noPage, to = '/', label = common.toHome }: { what?: string; to?: string; label?: string }) => <main className="page"><Empty to={to} label={label} title>{what}</Empty></main>;
