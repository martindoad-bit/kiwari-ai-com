/** 原文怎么滚：点开、收起时手指下面那一句不动；放到哪跟到哪；人自己在滚、在看别处，就不抢 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ClipPlayer } from '../audio';

/** 手指、滚轮停下这么久，才算没在滚（毫秒） */
const REST = 700;
/** 展开的那一句下面，至少露出这么多，看得到下一句 */
const PEEK = 60;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollerOf = (el: HTMLElement | null): HTMLElement => { let p = el?.parentElement; while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement; return p ?? document.documentElement; };

export function useSteady(player: Pick<ClipPlayer, 'line' | 'playing'>, first: () => number) {
  const root = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), rows = useRef<(HTMLElement | null)[]>([]);
  const box = useRef<HTMLElement | null>(null);
  /** 往下看时，上面那条开关收起来，让给原文 */
  const [away, setAway] = useState(false);
  const hand = useRef(-1e4), last = useRef(0), mine = useRef(-1e4), poke = useRef(-1e4);
  /** 画面变之前，这一句在哪 */
  const pin = useRef<{ el: HTMLElement; top: number; old: (number | undefined)[]; show: boolean } | null>(null);

  const topOf = (b: HTMLElement) => (b === document.documentElement ? 0 : b.getBoundingClientRect().top);
  const edges = () => { const b = box.current!, top = topOf(b); return { top: top + (bar.current?.offsetHeight ?? 0) + 6, bottom: top + b.clientHeight }; };
  const inView = (i: number) => { const el = rows.current[i]; if (!el) return false; const r = el.getBoundingClientRect(), e = edges(); return r.bottom > e.top + 10 && r.top < e.bottom - 10; };
  const move = (by: number, now = false) => box.current!.scrollBy({ top: by, behavior: now || calm() ? 'instant' : 'smooth' });
  /** 把第 i 句放到偏上的地方；已经好好地在眼前就不动 */
  const bring = (i: number, now = false) => {
    const el = rows.current[i]; if (!el || !box.current) return;
    const r = el.getBoundingClientRect(), e = edges(), h = e.bottom - e.top;
    if (r.top >= e.top && r.bottom <= e.bottom - PEEK) return;
    move(r.top - e.top - Math.max(0, Math.min(h * 0.18, h - r.height)), now);
  };

  useLayoutEffect(() => {
    const b = (box.current = scrollerOf(root.current)), t: EventTarget = b === document.documentElement ? window : b;
    const i = first(), third = rows.current[Math.min(2, rows.current.length - 1)];
    // 刚打开：前三句看不全，就把上面的场合滚过去，那几行刚才看过了
    if (i > 0) bring(i, true); else if (third && third.getBoundingClientRect().bottom > edges().bottom) move(root.current!.getBoundingClientRect().top - topOf(b), true);
    last.current = b.scrollTop;
    let run = 0;
    const touch = () => { hand.current = performance.now(); };
    const scroll = () => {
      const y = b.scrollTop, d = y - last.current, now = performance.now(); last.current = y;
      // 手指离开以后还会滑一段，那也是人在滚
      if (now - hand.current < 160) hand.current = now;
      if (!root.current) return;
      // 它原来的位置还露着就不收，不然空出一块
      if (root.current.getBoundingClientRect().top >= topOf(b) - (bar.current?.offsetHeight ?? 0)) { run = 0; setAway(false); return; }
      run = Math.sign(d) === Math.sign(run) ? run + d : d;
      if (run > 24) setAway(true); else if (run < -24 && now - hand.current < REST) setAway(false);
    };
    // 在原文外面点的（播放、下一句、句子条、键盘）：人要听那一句，跟过去
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) poke.current = performance.now(); };
    b.addEventListener('touchmove', touch, { passive: true }); b.addEventListener('wheel', touch, { passive: true }); t.addEventListener('scroll', scroll, { passive: true });
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', outside, true);
    return () => { b.removeEventListener('touchmove', touch); b.removeEventListener('wheel', touch); t.removeEventListener('scroll', scroll); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', outside, true); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const before = useRef(player.line);
  useEffect(() => {
    const was = before.current, now = performance.now(); before.current = player.line;
    if (!player.playing || now - mine.current < 300) return;
    // 上一句还在眼前，就是跟着在看；不在眼前，是在看别处
    if (now - poke.current < 1200 || (now - hand.current > REST && inView(was))) bring(player.line);
  }, [player.line, player.playing]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const p = pin.current, b = box.current; if (!p || !b) return;
    pin.current = null;
    b.scrollTop += p.el.getBoundingClientRect().top - p.top;
    last.current = b.scrollTop;
    // 已经在最上面，没有地方可以补：让它滑过去，别一下子跳
    if (Math.abs(p.el.getBoundingClientRect().top - p.top) > 2 && !calm()) rows.current.forEach((el, i) => {
      const was = p.old[i], d = el && was !== undefined ? was - el.getBoundingClientRect().top : 0;
      if (el && Math.abs(d) > 2 && Math.abs(d) < 400) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
    });
    if (!p.show) return;
    const r = p.el.getBoundingClientRect(), e = edges(), over = r.bottom + PEEK - e.bottom;
    if (over > 0) move(Math.min(over, r.top - e.top)); else if (r.top < e.top) move(r.top - e.top);
  });

  const hold = (el: HTMLElement | null | undefined, show: boolean) => { if (el) pin.current = { el, top: el.getBoundingClientRect().top, old: rows.current.map((x) => x?.getBoundingClientRect().top), show }; };
  const refs = useRef<((el: HTMLElement | null) => void)[]>([]);
  return {
    root, bar, away,
    row: useCallback((i: number) => (refs.current[i] ??= (el) => { rows.current[i] = el; }), []),
    /** 点了第 i 句：它不动，展开以后整句看得见 */
    mine: (i: number) => { mine.current = performance.now(); hold(rows.current[i], true); },
    /** 在原文下面点的喇叭：别滚走 */
    still: () => { mine.current = performance.now(); },
    /** 全部句子一起变高变矮：眼前的那一句不动，先看展开着的 */
    hold: (open: number | null) => { const i = open !== null && inView(open) ? open : rows.current.findIndex((_, k) => inView(k)); hold(rows.current[i], i === open); },
  };
}
