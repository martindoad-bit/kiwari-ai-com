/** 每个词都能点的一句日文。值得学的说法画虚线 */
import { type CSSProperties, type KeyboardEvent, type MouseEvent, useRef } from 'react';
import type { Line } from '../types';
import { picking } from './pick';
import { segsOf, type Marked, type Seg } from './text';
import { BREAK } from './text';
import './Tap.css';

/** 点到了哪里：第 s 到第 e 个字，写着什么；对得上的词、说法。两个都没有的，是编辑挑的一截（marks） */
export interface Spot { s: number; e: number; ja: string; w?: string; g?: string }
interface Props {
  line: Pick<Line, 'ja' | 'ruby' | 'w' | 'g'>;
  kana?: boolean;
  onPick(spot: Spot): void;
  /** 正在看哪一截，点亮 */
  on?: Pick<Spot, 's' | 'e'> | null;
  /** 学习本里已经有的（w:書く、g:teoku），淡淡标出来 */
  kept?: (id: string) => boolean;
  /** 不能点，只画（藏着的时候、列表里） */
  still?: boolean;
  /** 编辑挑出来的几截：虚线深一点，也能点。[起, 止, 记在学习本里的编号] */
  marks?: [number, number, string?][];
  /** 每个词垫一块底色：看得出一句话怎么断，哪里能点 */
  lit?: boolean;
  /** 键盘能停在每个词上 */
  keys?: boolean;
}
const Ruby = ({ m, kana }: { m: Marked; kana?: boolean }) => kana === false ? <>{m.base}</> : (
  <ruby className={[m.start && 'ls', m.end && 'le', m.n > 12 && 'long'].filter(Boolean).join(' ') || undefined} style={{ '--n': m.n, '--w': m.w } as CSSProperties}>{m.base}<rt aria-hidden="true">{m.read}</rt></ruby>
);
/** 点词的时候，说法的整段位置、词的整段位置从台词的 w、g 里取，不用被换行切开的那一截 */
export function spotOf(line: Props['line'], seg: Seg): Spot | null {
  const w = seg.w && line.w?.find(([a, b, id]) => id === seg.w && a < seg.e && seg.s < b), g = seg.g && line.g?.find(([a, b, id]) => id === seg.g && a < seg.e && seg.s < b);
  const r = w || g; if (!r) return null;
  const real = g && !seg.g!.startsWith(MARK);
  return { s: r[0], e: r[1], ja: line.ja.slice(r[0], r[1]), ...(w ? { w: seg.w } : {}), ...(real ? { g: seg.g } : {}) };
}
/** marks 混在说法里一起切，编号前面加这个，跟真的说法分开 */
const MARK = '~';
/** 手指点在两个字中间、一个字的助词上：离得最近的词算点中。再远就不算，交给外面 */
const NEAR = 14, ROW = 9;
function nearest(box: Element, x: number, y: number): HTMLElement | null {
  let best: HTMLElement | null = null, least = Infinity;
  for (const el of box.querySelectorAll<HTMLElement>('.tw')) for (const r of el.getClientRects()) {
    const dx = Math.max(r.left - x, x - r.right, 0), dy = Math.max(r.top - y, y - r.bottom, 0);
    if (dx <= NEAR && dy <= ROW && dx + dy < least) { least = dx + dy; best = el; }
  }
  return best;
}
export function Tap({ line, kana = true, onPick, on, kept, still, marks, lit, keys }: Props) {
  const all = marks?.length ? { ...line, g: [...marks.map(([s, e, id], i): [number, number, string] => [s, e, `${MARK}${id ?? i}`]), ...(line.g ?? [])] } : line;
  const marked = kana && !!line.ruby?.includes('{'), spots = useRef<Spot[]>([]); spots.current = [];
  const pick = (e: MouseEvent | KeyboardEvent, el: Element | null) => { const s = el && spots.current[Number((el as HTMLElement).dataset.k)]; if (!s) return false; e.stopPropagation(); onPick(s); return true; };
  return (
    <span className={`ja tap${marked ? ' rb' : ''}${lit ? ' lit' : ''}`} lang="ja" onClick={still ? undefined : (e) => { if (!picking(e)) pick(e, (e.target as Element).closest('.tw') ?? nearest(e.currentTarget, e.clientX, e.clientY)); }}
      onKeyDown={keys ? (e) => { if ((e.key === 'Enter' || e.key === ' ') && pick(e, (e.target as Element).closest('.tw'))) e.preventDefault(); } : undefined}>
      {segsOf(all).map((chunk, i) => (
        <span key={i}>{i ? BREAK : null}<span className="wd">{chunk.map((x) => {
          const body = x.parts.map((p, k) => (typeof p === 'string' ? p : <Ruby key={k} m={p} kana={kana} />)), spot = still ? null : spotOf(all, x);
          const picked = !!x.g?.startsWith(MARK), mark = x.g && (picked ? x.g.slice(MARK.length) : `g:${x.g}`);
          const cls = [spot && 'tw', x.g && !x.quiet && 'say', picked && 'top', on && on.s < x.e && x.s < on.e && 'on', kept && ((x.w && kept(`w:${x.w}`)) || (mark && kept(mark))) && 'kept'].filter(Boolean).join(' ');
          return spot ? <span key={x.s} role="button" tabIndex={keys ? 0 : -1} data-k={spots.current.push(spot) - 1} className={cls}>{body}</span> : <span key={x.s} className={cls || undefined}>{body}</span>;
        })}</span></span>
      ))}
    </span>
  );
}
