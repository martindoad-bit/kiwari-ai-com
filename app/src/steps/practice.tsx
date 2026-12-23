/** 练习页面共用的小零件：倍速、句子条、原文、段落列表。 */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Bookmark, Check, ChevronRight, Volume2 } from 'lucide-react';
import type { Clip, Learn, Level, Line, SavedLine, ZhPlace } from '../types';
import { headOf } from '../engine/levels';
import { getLearn, isSaved, setPrefs, toggleSaved, useLearn } from '../store';
import { Btn, IconBtn, LevelTag, Link, Sheet, toast, who, Words, Zh } from '../ui';
import { picking } from '../ui/pick';
import './practice.css';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/** 这一节差不多了，平实地说一句 */
export const enough = (type: string) => (type === '只听' ? '这一节听得差不多了，可以换一节' : type === '题库' ? '这一节的题差不多都会了，可以换一节' : '这一节听和说都差不多了，可以换一节');

const SPEEDS = [0.8, 0.9, 1, 1.1, 1.25];
/** 顶栏右边的倍速按钮 */
export function SpeedBtn({ speed }: { speed: number }) {
  const [open, set] = useState(false);
  return (
    <>
      <button type="button" className="pr-speed" aria-label={`倍速，现在 ${speed} 倍`} aria-haspopup="dialog" onClick={() => set(true)}>{speed}×</button>
      {open ? (
        <Sheet title="倍速" onClose={() => set(false)}>
          <div className="pr-speeds" role="group" aria-label="倍速">
            {SPEEDS.map((s) => (
              <button key={s} type="button" aria-pressed={s === speed} onClick={() => { setPrefs({ speed: s }); set(false); }}>{s}×</button>
            ))}
          </div>
        </Sheet>
      ) : null}
    </>
  );
}

/** 一条对话有几句、放到第几句。对方的句子在上面一行，你的在下面一行 */
export function Bars({ lines, now, played, marks, onPick }: { lines: Line[]; now: number | null; played: number; marks?: Record<number, boolean>; onPick?: (i: number) => void }) {
  const bar = (l: Line, i: number) => {
    const mark = marks?.[i];
    return <i className={cx(l.isMe && 'me', i === now && 'now', i < played && 'past', mark === true && 'ok', mark === false && 'bad')} />;
  };
  const grow = (l: Line) => ({ flexGrow: Math.min(24, Math.max(10, l.ja.length)) });
  if (!onPick) return <div className="pr-bars" aria-hidden="true">{lines.map((l, i) => <span key={i} style={grow(l)}>{bar(l, i)}</span>)}</div>;
  return (
    <div className="pr-bars" role="group" aria-label="选一句开始放">
      {lines.map((l, i) => <button key={i} type="button" style={grow(l)} aria-label={`从第 ${i + 1} 句开始放，${who(l)}`} aria-current={i === now ? 'true' : undefined} onClick={() => onPick(i)}>{bar(l, i)}</button>)}
    </div>
  );
}

/** 离开这一步时做一次（点叉、按返回键都算）。等一下再做：开发时 React 会假装离开一次，一恢复就被当成走了 */
export function useLeave(f: () => void) {
  const last = useRef(f); last.current = f;
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; queueMicrotask(() => { if (!here.current) last.current(); }); }; }, []);
}

/** 主按钮。at 变了就把键盘焦点移过来，用键盘的人不用从头找 */
export function Main({ at, kind = 'primary', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { at?: string | number; kind?: 'primary' | 'soft' }) {
  const ref = useRef<HTMLButtonElement>(null);
  // 刷新回来、还没碰过屏幕时不移，免得按钮上凭空多一圈
  useEffect(() => { if (at !== undefined && navigator.userActivation?.hasBeenActive !== false) ref.current?.focus({ preventScroll: true }); }, [at]);
  return <button type="button" data-main {...p} ref={ref} className={cx('btn', kind, className)} />;
}

/** 为什么是这一段，和它的档。太长时在冒号后面换行 */
export const Why = ({ text, lv, keep }: { text: string; lv: Level; /** 没有字也留着这一行，下面的不往上跳 */ keep?: boolean }) => {
  if (!text && !keep) return null; // 档位改放到场合前面，不单独占一行
  const at = text.indexOf('：') + 1;
  return <div className="pr-why"><p>{at ? <><span>{text.slice(0, at)}</span><span>{text.slice(at)}</span></> : text || ' '}</p><LevelTag lv={lv} /></div>;
};

/** 几段对话，点了去单独听 */
export const ClipRows = ({ rows }: { rows: { id: string; sub?: string }[] }) => (
  <ul className="card pr-clips">{rows.map(({ id, sub }) => (
    <li key={id}><Link to={`/play/${id}`}><span><strong><Zh>{headOf(id)?.title ?? ''}</Zh></strong>{sub ? <small>{sub}</small> : null}</span><ChevronRight size={20} aria-hidden="true" /></Link></li>
  ))}</ul>
);

/** 快捷键提示，只在有鼠标的设备上显示 */
export const Kbd = ({ children }: { children: ReactNode }) => <kbd aria-hidden="true">{children}</kbd>;
/** 正在说话的小波纹 */
export const Wave = ({ on = true }: { on?: boolean }) => <span className={cx('pr-wave', !on && 'off')} aria-hidden="true"><i /><i /><i /><i /></span>;

/** 大字的场合：尽量在标点后面换行；一行放不下，只在提前切好的地方断（clip.seg 里的「|」），不把词拆开。「早上，」这样很短的跟后面连着 */
export const Clauses = ({ seg }: { seg: string }) => {
  const list: string[] = [];
  for (const x of seg.match(/[^，。；：！？]+[，。；：！？」|]*/g) ?? [seg]) { const last = list.at(-1); if (last !== undefined && last.replaceAll('|', '').length < 5) list[list.length - 1] = last + x; else list.push(x); }
  return <>{list.map((x, i) => <span key={i} className={seg.includes('|') ? 'keep' : undefined}>{x.split('|').map((w, k) => <Fragment key={k}>{k ? <wbr /> : null}{w}</Fragment>)}</span>)}</>;
};
/** 场合，小字。任何时候都看得到。换行只在切好的地方；上面没有「为什么」那一行时，档位写在它右边，一直在右上角 */
export const Where = ({ clip, lv, small }: { clip: Pick<Clip, 'scene' | 'seg'>; lv?: Level; /** 下面摆着原文，收小一点 */ small?: boolean }) => (
  <div className={cx('pr-where', small && 'small')}><p>{(clip.seg ?? clip.scene).split('|').map((w, i) => <Fragment key={i}>{i ? <wbr /> : null}{w}</Fragment>)}</p>{lv ? <LevelTag lv={lv} /> : null}</div>
);

/** 「假名」「中文」两个开关，点了就记住：假名到处一样，中文只记这个地方的 */
export function Toggles({ at, onZh }: { at: ZhPlace; onZh?: () => void }) {
  const { kana, zh } = useLearn().prefs;
  const box = (name: string, on: boolean, flip: () => void) => <button type="button" aria-pressed={on} onClick={flip}><i>{on ? <Check size={14} strokeWidth={3} /> : null}</i>{name}</button>;
  return (
    <div className="pr-toggles" role="group" aria-label="日文带不带">
      {box('假名', kana, () => setPrefs({ kana: !kana }))}
      {box('中文', zh[at], () => { setPrefs({ zh: { ...zh, [at]: !zh[at] } }); onZh?.(); })}
    </div>
  );
}
/** 点开过的句子：读音和中文都给，留着不收；点「中文」时一起收 */
export function useOpened<T>(init: T[] = []) {
  const [list, set] = useState<T[]>(init);
  return { has: (x: T) => list.includes(x), add: (x: T) => set((l) => (l.includes(x) ? l : [...l, x])), clear: () => set([]) };
}

/**
 * 句子右边的「没听清」。
 * new：点了收进收藏；was：原文里，上次就没听清的，写着「上次没听清」，点了变成「这次听清了」；list：单独列出来的，只等他点「这次听清了」。
 */
function Missed({ clip, i, line, on, kind }: { clip: string; i: number; line: Line; on: boolean; kind: 'new' | 'was' | 'list' }) {
  const flip = () => {
    // 第一次标，说一声放到哪了
    if (kind === 'new' && !on && !getLearn().saved.some((s) => s.why === 'missed')) toast('放进收藏了');
    toggleSaved(clip, i, line, 'missed');
  };
  const heard = kind !== 'new' && !on, text = kind === 'new' ? '没听清' : kind === 'was' && on ? '上次没听清' : '这次听清了';
  return (
    <button type="button" className={cx('miss', on && kind !== 'list' && 'on', heard && 'got')} aria-pressed={kind === 'was' ? undefined : kind === 'new' ? on : heard} aria-label={`第 ${i + 1} 句${text}`} onClick={flip}>
      <span>{heard || (kind === 'new' && on) ? <Check size={14} strokeWidth={3} /> : null}{text}</span>
    </button>
  );
}

interface ScriptProps {
  clip: string; lines: Line[]; learn: Learn;
  /** 中文按哪个地方的开关 */
  at: ZhPlace; hint: string;
  /** 右边是收藏，还是「没听清」 */
  mark: SavedLine['why'];
  /** 上次没听清的是哪几句 */
  missed: number[];
  now: number | null; onPlay: (i: number) => void;
  /** 从搜索点进来的是哪一句：标出来，点播放就从这句放。放过以后就不标了 */
  from?: number;
}
/** 一行台词：点一下放这一句。用 div 不用 button，里面的字要能选中复制；选了字就不放 */
const Say = ({ label, onPlay, children }: { label: string; onPlay: () => void; children: ReactNode }) => (
  <div role="button" tabIndex={0} className="say line" aria-label={label} onClick={(e) => { if (!picking(e)) onPlay(); }} onKeyDown={(e) => {
    // 用鼠标点过以后，空格还是整段的播放键；用 Tab 停在这一行上，才是放这一句
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ') || e.metaKey || e.ctrlKey || e.altKey || !e.currentTarget.matches(':focus-visible')) return;
    e.preventDefault(); if (!e.repeat) onPlay();
  }}>{children}</div>
);
/** 整篇原文。点句子会放那一句，读音和中文也一起出来 */
export function Script({ clip, lines, learn, at, hint, mark, missed, now, onPlay, from }: ScriptProps) {
  const opened = useOpened<number>(from === undefined ? [] : [from]), { kana, zh } = learn.prefs;
  const list = useRef<HTMLOListElement>(null);
  // 刚打开：前三句看不全，就从原文第一行摆起；从搜索点进来的，把那一句摆到看得见的地方
  useLayoutEffect(() => {
    const ol = list.current, card = ol?.parentElement, box = ol?.closest('.taskbody');
    if (!ol || !card || !box) return;
    const b = box.getBoundingClientRect(), row = from === undefined ? undefined : ol.children[from]?.getBoundingClientRect();
    if (row) { if (row.top < b.top || row.bottom > b.bottom - 12) box.scrollBy(0, row.top - b.top - Math.max(12, (b.height - row.height) / 3)); return; }
    const third = ol.children[Math.min(2, lines.length - 1)].getBoundingClientRect();
    if (third.bottom > b.bottom - 4) box.scrollBy(0, card.getBoundingClientRect().top - b.top - 8);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (now === null) return;
    const el = list.current?.children[now] as HTMLElement | undefined;
    const box = el?.closest('.taskbody');
    if (!el || !box) return;
    const a = el.getBoundingClientRect(); const b = box.getBoundingClientRect();
    if (a.top < b.top || a.bottom > b.bottom - 8) box.scrollBy({ top: a.top < b.top ? a.top - b.top - 8 : a.bottom - b.bottom + 24, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [now]);
  return (
    <section className="card pr-text" aria-label="原文">
      <header><p>{hint}</p><Toggles at={at} onZh={opened.clear} /></header>
      <ol className="pr-script" ref={list}>
        {lines.map((l, i) => {
          const was = missed.includes(i), on = isSaved(learn, clip, i, was ? 'missed' : mark);
          return (
            <li key={i} className={cx(l.isMe && 'me', i === now && 'now', i === from && 'from')}>
              <Say label={`放这一句：${l.ja}`} onPlay={() => { opened.add(i); onPlay(i); }}>
                <span className="tx"><span className={cx('who', l.isMe && 'me')}>{who(l)}{i === now ? <em>正在放</em> : i === from ? <em>从这句放</em> : null}</span>
                  <Words p={l} kana={kana || opened.has(i)} zh={zh[at] || opened.has(i)} /></span>
              </Say>
              {was || mark === 'missed' ? <Missed clip={clip} i={i} line={l} on={on} kind={was ? 'was' : 'new'} />
                : <IconBtn label={on ? '取消收藏这一句' : '收藏这一句'} aria-pressed={on} className={cx('keep', on && 'on')} onClick={() => toggleSaved(clip, i, l, 'saved')}><Bookmark size={22} fill={on ? 'currentColor' : 'none'} /></IconBtn>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** 全懂了以后，把上次没听清的几句单独列出来：先只写谁、第几句，放完了才出字 */
export function MissedLines({ clip, lines, learn, missed, now, onPlay }: Pick<ScriptProps, 'clip' | 'lines' | 'learn' | 'missed' | 'now' | 'onPlay'>) {
  const opened = useOpened<number>();
  const asked = useRef<number | null>(null), was = useRef<number | null>(null);
  useEffect(() => {
    if (now === null && was.current !== null && was.current === asked.current) opened.add(asked.current);
    was.current = now;
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ol className="card pr-script">
      {missed.map((i) => {
        const l = lines[i], shown = opened.has(i);
        return (
          <li key={i} className={cx(l.isMe && 'me', i === now && 'now')}>
            <Say label={shown ? `放这一句：${l.ja}` : `放第 ${i + 1} 句，${who(l)}`} onPlay={() => { asked.current = i; onPlay(i); }}>
              <span className="tx"><span className={cx('who', l.isMe && 'me')}>{who(l)}，第 {i + 1} 句{i === now ? <em>正在放</em> : null}</span>
                {shown ? <Words p={l} kana zh /> : <span className="blind">{i === now ? '先听，放完出字' : <><Volume2 size={16} aria-hidden="true" />点一下听</>}</span>}</span>
            </Say>
            <Missed clip={clip} i={i} line={l} on={isSaved(learn, clip, i, 'missed')} kind="list" />
          </li>
        );
      })}
    </ol>
  );
}

/** 录音放不出来时的一句话。练习不能因为这个卡住 */
export const Broken = ({ text = '录音没放出来，看看网络再试', retry, children }: { text?: string; retry: () => void; children?: ReactNode }) => (
  <div className="pr-broken" role="alert"><p>{text}</p><div className="row"><Btn small onClick={retry}>再试一次</Btn>{children}</div></div>
);
