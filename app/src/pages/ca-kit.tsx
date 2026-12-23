/** 目录、小节、常用说法、收藏几页共用的零件。 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight, LoaderCircle, Square, Volume2 } from 'lucide-react';
import { playOne, rateOf, stopAll, usePlaying, whyFailed } from '../audio';
import { getUnit, unitOf } from '../content';
import { bankProgress, canSpeak, preview, progress } from '../engine';
import { back, cameFrom, go } from '../router';
import { chooseUnit, completeSaved, loadSession, saveSession } from '../store';
import { Kbd } from '../steps/practice';
import { LEVEL_NAME, type Learn, type Unit, type UnitHead } from '../types';
import { picking } from '../ui/pick';
import { levelWord } from '../ui/text';
import { Btn, Link, toast, UnitIcon, Zh } from '../ui';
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
interface Sound { recording: string; rate: number }
/** 已经读到的小节：放句子时要用里面的录音和快慢，以前收藏的句子也从这里补上读音 */
const ready = new Map<string, Unit>();
export async function warm(units: string[]) {
  for (const id of new Set(units)) try { const u = ready.get(id) ?? await getUnit(id); ready.set(id, u); completeSaved(u); } catch { return; }
}
/** 对话里某一句的录音。有 fallback 时不等内容，先用正常快慢放 */
export function lineSound(clip: string, line: number, speed: number, fallback?: string): Sound | Promise<Sound> {
  const id = unitOf(clip);
  const pick = (u: Unit): Sound => {
    const c = u.clips.find((x) => x.id === clip), l = c?.lines[line];
    if (!c || !l) throw new Error('line');
    return { recording: l.recording, rate: rateOf(c, l.isMe, speed) };
  };
  const u = ready.get(id);
  if (u) return pick(u);
  if (fallback) return { recording: fallback, rate: speed };
  return getUnit(id).then((x) => { ready.set(id, x); return pick(x); });
}

/** 搜索结果里的一句：对话里的、常用说法里的、自测的听力句（编号的写法见 content.ts 的 SearchRow） */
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
  return u ? pick(u) : getUnit(unit).then((x) => { ready.set(unit, x); return pick(x); });
}

export const NO_SOUND = '录音没放出来，看看网络再试';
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
    if (await run(key, get) === 'failed') toast(whyFailed() ?? NO_SOUND);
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
  <button type="button" className="ca-hornbtn" aria-label={`${one.playing === k ? '停' : '听'}：${ja}`} onClick={onClick}><Horn one={one} k={k} /></button>
);

/** 点了放录音的一行。用 div 不用 button：里面的台词要能选中复制 */
export const SayRow = ({ id, className, onSay, children }: { id: string; className?: string; onSay: () => void; children: ReactNode }) => (
  <div role="button" tabIndex={0} data-id={id} className={cx('ca-say', className)} onClick={(e) => { if (!picking(e)) onSay(); }}
    onKeyDown={(e: KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) onSay(); } }}>{children}</div>
);

/** 点了去别的页面的一行台词。手机上长按链接出来的是菜单，选不了字，所以也用 div；⌘、Ctrl、中键照样开新标签 */
export const GoRow = ({ to, className, children }: { to: string; className?: string; children: ReactNode }) => {
  const tab = () => { window.open(`#${to}`, '_blank'); };
  return (
    <div role="link" tabIndex={0} className={cx('ca-say', className)} onClick={(e) => { if (picking(e)) return; if (e.metaKey || e.ctrlKey) tab(); else go(to); }} onAuxClick={(e) => { if (e.button === 1) tab(); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (e.metaKey || e.ctrlKey) tab(); else go(to); } }}>{children}</div>
  );
};

/* ---------- 开始练 ---------- */
/** 换到这一节，马上开始。别的小节没练完的那一组不留 */
export function startUnit(id: string) {
  const s = loadSession();
  if (s && s.unit !== id) saveSession(null);
  chooseUnit(id);
  go('/go');
}
/** 这一节有没有练到一半的一组 */
export const halfway = (id: string) => { const s = loadSession(); return !!s && s.unit === id && (s.done.length > 0 || !!s.pending); };
/** 首页、小节页的绿色按钮，和下面那行小字。回车就是它；焦点在别的按钮、输入框上，或开着弹层时不抢 */
export function Start({ head, learn, now }: { head: UnitHead; learn: Learn; now: number }) {
  const btn = useRef<HTMLDivElement>(null), half = halfway(head.id);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || document.querySelector('[role=dialog]')) return;
      if (document.activeElement?.matches('button,[role=button],a,input,select,textarea,[contenteditable]')) return;
      e.preventDefault();
      btn.current?.querySelector('button')?.click();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  return (
    <div className="ca-start" ref={btn}>
      <Btn kind="primary" wide onClick={() => startUnit(head.id)}>{half ? '接着练' : progress(learn, head).started ? '继续练习' : '开始练习'}<Kbd>↵</Kbd></Btn>
      <p><Zh>{half ? '上次这一组还没练完' : preview(learn, head, now)}</Zh></p>
    </div>
  );
}

/* ---------- 小件 ---------- */
/** 左上角的返回。to、children：上面一层是哪、叫什么。从别处（搜索、练习记录）来的，回到来的地方，只写「返回」 */
export const BackLink = ({ children, to }: { children: ReactNode; to: string }) => {
  const [other] = useState(() => { const x = cameFrom(); return x !== null && x.split('?')[0] !== to; });
  return <Link className="ca-back" to={to} onGo={() => back(to)}><ArrowLeft size={20} aria-hidden="true" />{other ? '返回' : children}</Link>;
};
/** 空着的时候：一句话，一个按钮。到处一个样子、一个位置 */
export const Empty = ({ children, to, label, onGo, title }: { children: string; to: string; label: string; onGo?: () => void; /** 这一页没有别的标题，这句话就是 */ title?: boolean }) => (
  <div className="ca-empty">{title ? <h1><Zh>{children}</Zh></h1> : <p><Zh>{children}</Zh></p>}<Link className="btn primary" to={to} onGo={onGo}>{label}</Link></div>
);
export const Missing = ({ what, to = '/scenes', label = '看全部场景' }: { what: string; to?: string; label?: string }) => <main className="page"><Empty to={to} label={label} title>{what}</Empty></main>;

/** 题库的成绩：「做过 10 题，对 7 题」 */
export const bankText = ({ done, right }: { done: number; right: number }) => `做过 ${done} 题，对 ${right} 题`;
/** 「听：常见　说：基础」这一行 */
export function unitStatus(learn: Learn, head: UnitHead): string {
  const p = progress(learn, head), out: string[] = [];
  if (p.done) return '练得差不多了';
  if (!p.started) return '还没开始';
  if (p.listen) out.push(`听：${LEVEL_NAME[p.listen]}`);
  if (p.listen && canSpeak(head)) out.push(`说：${levelWord(p.speak, p.tried)}`);
  if (head.bank) { const n = bankProgress(learn, head).done; if (n) out.push(`做过 ${n} 题`); }
  return out.join('　') || `听过 ${p.heard} 段`;
}
/** 小节的一行：小图标、名字、说明、进度 */
export const UnitRow = ({ head, sub, status }: { head: UnitHead; sub: string; status?: string }) => (
  <Link className="ca-unitrow" to={`/unit/${head.id}`}>
    <UnitIcon head={head} />
    <span className="ca-grow"><strong><Zh>{head.name}</Zh></strong><small><Zh>{sub}</Zh></small>{status ? <em className={status === '还没开始' ? 'none' : undefined}>{status}</em> : null}</span>
    <ChevronRight size={20} aria-hidden="true" />
  </Link>
);
