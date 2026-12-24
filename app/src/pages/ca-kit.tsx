/** 场景、常用句、做题、学习本几页共用的零件。 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, BookmarkPlus, Check, ChevronRight, LoaderCircle, Square, Volume2 } from 'lucide-react';
import { playOne, rateOf, stopAll, usePlaying, whyFailed } from '../audio';
import { getClip, getUnit, unitOf } from '../content';
import { common, scenes, unit as words } from '../copy';
import { countOf, fitWant, isLong, progress, setRange, toggleLater } from '../engine';
import { toggleNote, useKept as useInBook, type NewNote } from '../notes';
import { openFrom } from '../queue';
import { back, cameFrom, go } from '../router';
import { getLearn, setPrefs, update, useLearn } from '../store';
import { Kbd } from '../steps/practice';
import type { Clip, ClipHead, Learn, Phrase, Unit, UnitHead } from '../types';
import { useKeys } from '../ui/keys';
import { picking } from '../ui/pick';
import { Btn, IconBtn, Link, toast, UnitIcon, Zh } from '../ui';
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
/** 列表里只有图标的「记下来」，再点一下拿出来 */
export const KeepIcon = ({ note }: { note: NewNote }) => {
  const kept = useInBook()(note.id);
  return (
    <IconBtn className={cx('ca-keep', kept && 'on')} label={common.keepLine(note.ja)} aria-pressed={kept} onClick={() => { const first = !getLearn().book.length; if (toggleNote(note) && first) toast(common.keptFirst); }}>
      {kept ? <BookmarkCheck size={20} /> : <BookmarkPlus size={20} />}
    </IconBtn>
  );
};

/* ---------- 开始听 ---------- */
/** 把范围换成这里，马上开始听。难度原样用他选的；这里没有那个难度，写清楚先放哪个。回车就是它 */
export function ListenHere({ scene, unit, label }: { scene: number; unit: string | null; label: string }) {
  const learn = useLearn(), want = learn.range?.want ?? 2, fit = fitWant({ scene, unit, want }), { all, heard } = countOf(learn, fit), name = common.levels[fit.want].name;
  const start = () => { update((l) => setRange(l, { scene, unit, want })); go('/listen'); };
  useKeys({ Enter: start });
  return (
    <div className="ca-start">
      <Btn kind="primary" wide data-main onClick={start}>{label}<Kbd>↵</Kbd></Btn>
      <p><Zh>{fit.want === want ? scenes.level(name, all, heard) : scenes.noLevel(common.levels[want].name, name)}</Zh></p>
    </div>
  );
}

/* ---------- 列表里的一行 ---------- */
/** 一段对话：标题、多长、听过没有，右边是「回头再听」的开关。ids：这一行所在的列表，「下一段」照它走 */
export function ClipRow({ c, ids }: { c: ClipHead; ids: string[] }) {
  const s = useLearn().clips[c.id], later = !!s?.later;
  return (
    <div className="ca-clip">
      <Link className="ca-grow" to={`/play/${c.id}`} onGo={() => openFrom(ids, c.id)}>
        <strong><Zh>{c.title}</Zh></strong>
        <small>{c.sec ? <span>{common.length(c.sec)}</span> : null}{s?.heard ? <span className="ok"><Check size={15} strokeWidth={2.6} aria-hidden="true" />{words.marks.heard}</span> : null}{s?.said ? <span className="ok"><Check size={15} strokeWidth={2.6} aria-hidden="true" />{words.marks.said}</span> : null}</small>
      </Link>
      <IconBtn className={cx('ca-later', later && 'on')} label={words.laterFor(c.title)} aria-pressed={later} onClick={() => update((l) => toggleLater(l, c.id, Date.now()))}><Bookmark size={20} fill={later ? 'currentColor' : 'none'} /></IconBtn>
    </div>
  );
}
/** 这里有几段、听过几段；只有题的，写有几题、做过几题 */
export function countText(learn: Learn, head: UnitHead): string {
  const p = progress(learn, head);
  return p.total ? scenes.count(p.total, p.heard) : words.quiz.count(p.bank.all, p.bank.done, p.bank.right);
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
/** 列表上面的两个开关：标读音、中文。点了就记住 */
export function Toggles({ onZh }: { onZh?: () => void }) {
  const { kana, zh } = useLearn().prefs;
  const one = (on: boolean, name: string, set: () => void) => <button type="button" aria-pressed={on} onClick={set}><i aria-hidden="true">{on ? <Check size={14} strokeWidth={3} /> : null}</i>{name}</button>;
  return <div className="ca-toggles" role="group" aria-label={common.textOptions}>{one(kana, common.kana, () => setPrefs({ kana: !kana }))}{one(zh, common.zh, () => { setPrefs({ zh: !zh }); onZh?.(); })}</div>;
}
/** 左上角的返回。to、children：上面一层是哪、叫什么。从别处（搜索、练习记录）来的，回到来的地方，只写「返回」 */
export const BackLink = ({ children, to }: { children: ReactNode; to: string }) => {
  const [other] = useState(() => { const x = cameFrom(); return x !== null && x.split('?')[0] !== to; });
  return <Link className="ca-back" to={to} onGo={() => back(to)}><ArrowLeft size={20} aria-hidden="true" />{other ? common.back : children}</Link>;
};
/** 空着的时候：一句话，一个按钮。到处一个样子、一个位置 */
export const Empty = ({ children, to, label, onGo, title }: { children: string; to: string; label: string; onGo?: () => void; /** 这一页没有别的标题，这句话就是 */ title?: boolean }) => (
  <div className="ca-empty">{title ? <h1><Zh>{children}</Zh></h1> : <p><Zh>{children}</Zh></p>}<Link className="btn primary" to={to} onGo={onGo}>{label}</Link></div>
);
export const Missing = ({ what = common.noPage, to = '/scenes', label = common.toScenes }: { what?: string; to?: string; label?: string }) => <main className="page"><Empty to={to} label={label} title>{what}</Empty></main>;
