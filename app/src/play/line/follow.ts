/** 对话怎么滚：点开、收起时手指下面那一句不动；放到哪跟到哪；人自己在滚、在看别处，就不抢；键盘上来时，那一句和输入框都露着 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { DeckView } from '../deck';

/** 手指、滚轮停下这么久，才算没在滚（毫秒） */
const REST = 900;
/** 展开的那一句下面，至少露出这么多 */
const PEEK = 14;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollerOf = (el: HTMLElement | null): HTMLElement => { let p = el?.parentElement; while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement; return p ?? document.documentElement; };

/** open 展开着哪一句；look 变了，全部句子一起变高变矮（字给到哪、标不标读音、字的大小） */
export function useFollow(v: Pick<DeckView, 'line' | 'playing' | 'phase' | 'ended'>, open: number | null, look: string) {
  const root = useRef<HTMLDivElement>(null), rows = useRef<(HTMLElement | null)[]>([]), box = useRef<HTMLElement | null>(null);
  /** 手在滚；点了哪一句；在对话外面点了（播放、下一句、键盘） */
  const hand = useRef(-1e4), mine = useRef(-1e4), poke = useRef(-1e4);
  /** 画面变之前，这一句在哪 */
  const pin = useRef<{ el: HTMLElement; top: number; old: (number | undefined)[] } | null>(null), anchor = useRef<{ i: number; top: number } | null>(null);
  const now = useRef(v); now.current = v;
  /** 他自己把正在放的那句翻到了眼前以外：在看别处，不跟。只有手滚的才算，程序跳过去的、画面自己变高的都不算 */
  const away = useRef(false);
  const opened = useRef(open); opened.current = open;
  /** 从最后那一块点着听：画面不动，直到他点了别处 */
  const put = useRef(false);

  const edges = () => {
    const b = box.current!, page = b === document.documentElement, vv = window.visualViewport, r = page ? { top: 0, bottom: innerHeight } : b.getBoundingClientRect();
    return { top: Math.max(r.top, vv?.offsetTop ?? 0) + 6, bottom: Math.min(r.bottom, vv ? vv.offsetTop + vv.height : innerHeight) };
  };
  const rect = (i: number | null) => (i === null ? undefined : rows.current[i]?.getBoundingClientRect());
  const inView = (i: number) => { const r = rect(i); if (!r || !box.current) return false; const e = edges(); return r.bottom > e.top + 10 && r.top < e.bottom - 10; };
  const move = (by: number, at_once = false) => { if (Math.abs(by) > 1) box.current!.scrollBy({ top: by, behavior: at_once || calm() ? 'instant' : 'smooth' }); };
  /** 把第 i 句放到偏上的地方；已经好好地在眼前就不动 */
  const bring = (i: number, at_once = false) => {
    const r = rect(i); if (!r || !box.current) return;
    const e = edges(), h = e.bottom - e.top;
    if (r.top >= e.top && r.bottom <= e.bottom - Math.min(60, h * 0.2)) return;
    move(clean(r.top - e.top - Math.max(0, Math.min(h * 0.22, h - r.height)), r.bottom), at_once);
  };
  /** 上面的画和场合，要么整块留着，要么整块滚过去，不在顶上卡半截。bottom：要看的那一句的底边 */
  const clean = (by: number, bottom: number) => {
    const b = box.current!, y = b.scrollTop, goal = y + by, head = y + root.current!.getBoundingClientRect().top - edges().top;
    if (goal <= 0 || goal >= head) return by;
    return (by < 0 && bottom + y <= edges().bottom - 60 ? 0 : head) - y;
  };
  /** 展开着的那一句整条看得见。放不下的话，先顾工具：它们在下面，字往回滚一点就有 */
  const fit = () => {
    const el = opened.current === null ? null : rows.current[opened.current], r = el?.getBoundingClientRect(); if (!el || !r || !box.current) return;
    const e = edges(), h = e.bottom - e.top, over = r.bottom + PEEK - e.bottom;
    if (over <= 0) { if (r.top < e.top) move(Math.max(r.top - e.top, over)); return; }
    const u = el.querySelector('.ln-under')?.getBoundingClientRect(), typing = el.contains(document.activeElement) && !!document.activeElement?.matches('textarea');
    // 展开的比一屏还高（一长列问法）：从头看起，气泡不高就一起留着
    const top = !u || r.height + PEEK <= h || typing || u.height + PEEK <= h ? Infinity : u.top - r.top < h * 0.45 ? r.top - e.top : u.top - e.top;
    move(Math.min(over, top));
  };
  const note = () => {
    const xs = rows.current, i = opened.current !== null && inView(opened.current) ? opened.current : inView(now.current.line) ? now.current.line : xs.findIndex((_, k) => inView(k)), r = rect(i);
    anchor.current = r ? { i, top: r.top } : null;
  };

  useLayoutEffect(() => {
    const b = (box.current = scrollerOf(root.current)), t: EventTarget = b === document.documentElement ? window : b;
    // 换了一段：从头看；接着上次的，直接到那一句
    if (now.current.line > 0) bring(now.current.line, true); else b.scrollTop = 0;
    note();
    const touch = () => { hand.current = performance.now(); };
    // 手指离开以后还会滑一段，那也是人在滚
    const scroll = () => { const t = performance.now(); if (t - hand.current < 160) { hand.current = t; away.current = !inView(now.current.line); } note(); };
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) { poke.current = performance.now(); put.current = false; } };
    b.addEventListener('touchmove', touch, { passive: true }); b.addEventListener('wheel', touch, { passive: true }); t.addEventListener('scroll', scroll, { passive: true });
    document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', outside, true);
    // 键盘上来，底下垫一块，最后一句也滚得上去
    const vv = window.visualViewport, keyboard = () => {
      const up = innerHeight - (vv?.height ?? innerHeight), on = up > 120 && !!root.current?.contains(document.activeElement);
      if (root.current) root.current.style.paddingBottom = on ? `${up}px` : '';
      if (on) requestAnimationFrame(fit);
    };
    vv?.addEventListener('resize', keyboard); vv?.addEventListener('scroll', keyboard);
    return () => { b.removeEventListener('touchmove', touch); b.removeEventListener('wheel', touch); t.removeEventListener('scroll', scroll); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', outside, true); vv?.removeEventListener('resize', keyboard); vv?.removeEventListener('scroll', keyboard); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 停在哪一句、底下出了工具：整条看得见。它自己又变高了（字露出来了、答案对完了），也是
  useEffect(() => {
    const el = open === null ? null : rows.current[open]; if (!el) return;
    if (performance.now() - hand.current > REST) fit();
    let h = el.offsetHeight;
    const ro = new ResizeObserver(() => { const n = el.offsetHeight; if (n > h && performance.now() - hand.current > REST) fit(); h = n; }); ro.observe(el);
    return () => ro.disconnect();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = performance.now(), poked = t - poke.current < 1200; if (poked || inView(v.line)) away.current = false; // 点了底下的按钮，或者放到了他正看着的地方
    // 换你说轮到他了：那一句一定要看得见，不管哪一句的工具开着
    if (v.phase === 'turn' && t - hand.current > REST) { bring(v.line); return; }
    if (!v.playing || put.current || t - mine.current < 300) return;
    // 新的一段刚开头：场合还没看完，第一句露出一截就先不滚
    if (v.line === 0 && box.current!.scrollTop <= 1 && (rect(0)?.top ?? 0) < edges().bottom - 90) return;
    // 他在看别处的不跟；正在一句里录音、听写的，也不抢
    if (poked || (!away.current && t - hand.current > REST && (opened.current === null || opened.current === v.line || !inView(opened.current)))) bring(v.line);
  }, [v.line, v.playing, v.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // 放完了：最后那一块（这段常用的）整个露出来，太高就从头看起。正在翻别处的不动
  useEffect(() => {
    if (!v.ended || put.current || opened.current !== null || !box.current || performance.now() - hand.current < REST || !inView(now.current.line)) return;
    const r = root.current?.querySelector('.ln-tail')?.getBoundingClientRect(); if (!r) return;
    const by = Math.max(0, Math.min(r.bottom + PEEK - edges().bottom, r.top - edges().top - 8)); if (by) move(clean(by, r.bottom));
  }, [v.ended]); // eslint-disable-line react-hooks/exhaustive-deps

  const was = useRef(look);
  useLayoutEffect(() => {
    const b = box.current, p = pin.current, a = anchor.current; if (!b) return;
    pin.current = null;
    if (p) {
      b.scrollTop += p.el.getBoundingClientRect().top - p.top;
      // 已经在最上面，没有地方可以补：让它滑过去，别一下子跳
      if (Math.abs(p.el.getBoundingClientRect().top - p.top) > 2 && !calm()) rows.current.forEach((el, i) => {
        const old = p.old[i], d = el && old !== undefined ? old - el.getBoundingClientRect().top : 0;
        if (el && Math.abs(d) > 2 && Math.abs(d) < 400) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
      });
      fit();
    } else if (was.current !== look && a) { const r = rect(a.i); if (r) b.scrollTop += r.top - a.top; }
    was.current = look;
    note();
  });

  const refs = useRef<((el: HTMLElement | null) => void)[]>([]);
  return {
    root,
    row: useCallback((i: number) => (refs.current[i] ??= (el) => { rows.current[i] = el; }), []),
    /** 点了第 i 句：它不动，展开以后整句看得见 */
    mine: (i: number) => { mine.current = performance.now(); put.current = false; const el = rows.current[i]; if (el) pin.current = { el, top: el.getBoundingClientRect().top, old: rows.current.map((x) => x?.getBoundingClientRect().top) }; },
    /** 点了换地方的那一行：已经在眼前了，别滚 */
    still: () => { mine.current = performance.now(); put.current = false; },
    /** 从最后那一块点了放某一句：就地放，放着、放完都不滚 */
    stay: () => { put.current = true; },
    /** 要去看第 i 句 */
    bring,
  };
}
