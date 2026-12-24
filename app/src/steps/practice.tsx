/** 听、复述、答题共用的小零件：倍速、句子条、场合。 */
import { Fragment, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { common, play } from '../copy';
import type { Clip, Level, Line } from '../types';
import { setPrefs } from '../store';
import { Btn, LevelTag, Sheet, who } from '../ui';
import './practice.css';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

const SPEEDS = [0.8, 0.9, 1, 1.1, 1.25];
/** 顶栏右边的倍速按钮 */
export function SpeedBtn({ speed }: { speed: number }) {
  const [open, set] = useState(false);
  return (
    <>
      <button type="button" className="pr-speed" aria-label={common.speedNow(speed)} aria-haspopup="dialog" onClick={() => set(true)}>{speed}×</button>
      {open ? (
        <Sheet title={common.speed} onClose={() => set(false)}>
          <div className="pr-speeds" role="group" aria-label={common.speed}>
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
    <div className="pr-bars" role="group" aria-label={play.strip}>
      {lines.map((l, i) => <button key={i} type="button" style={grow(l)} aria-label={play.now.line(who(l), i + 1, lines.length)} aria-current={i === now ? 'true' : undefined} onClick={() => onPick(i)}>{bar(l, i)}</button>)}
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

/** 录音放不出来时的一句话。练习不能因为这个卡住 */
export const Broken = ({ text = common.sound.failed, retry, children }: { text?: string; retry: () => void; children?: ReactNode }) => (
  <div className="pr-broken" role="alert"><p>{text}</p><div className="row"><Btn small onClick={retry}>{common.retry}</Btn>{children}</div></div>
);
