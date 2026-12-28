/**
 * 一段放完，问一句（docs/裁决.md 106）：把对方的一句再放一遍，「对方在说什么」，三选一。答满五句，下一段换成一张小结。
 * 问哪句、怎么出题在 steps/after.ts，声音和倒数在 deck.ts，数数在 pages/PlayRound.ts；这里只把它们接起来，摆出来。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Check, ChevronRight, ListChecks, Volume2, X } from 'lucide-react';
import { getUnit } from '../content';
import { common, phrases, play as words, review } from '../copy';
import { isLong } from '../engine';
import { inPile } from '../pages/PlayPiles';
import { enter, flowsOn, canAsk, isFull, leave, opened, streakOf, tally, turnOver, type Round, type Row } from '../pages/PlayRound';
import { calm } from '../quiet';
import { answer, askKey } from '../review';
import type { After } from '../steps/after';
import { Wave } from '../steps/Bits';
import { useEar, type Ear } from '../steps/ear';
import { matesOf, type Mate } from '../steps/mates';
import { getLearn, keep, update, useLearn, useLost } from '../store';
import type { Clip, Phrase, Unit } from '../types';
import { Btn, Ja, Link, Zh } from '../ui';
import { SETTLE, useSettle } from '../ui/settle';
import { grave } from '../world';
import { deck, nowId, type DeckView } from './deck';
import { homeOf, isMade, unitAt } from './list';
import { lostNow } from './lost';
import { atEnd } from './now';
import { reveal, seenIn } from './shown';
import './After.css';

const t = words.quiz, cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');
/** 选了以后，对错先亮这么久（毫秒），卡片再换成结果；没对的多留一会儿，看得清哪个才对。结果出来，隔一下再放别的说法 */
const RIGHT = 600, WRONG = 950, BEAT = 350;
/** 点了「没听懂」 */
const LOST = -1;

/* ---------- 正在问的这一句。整页只有一份：去别的页面转一下再回来，结果还在 ---------- */
export interface Quiz {
  /** 哪一段、第几次放：换了段、从头再来，就不是它了 */ key: string; clip: Clip; after: After;
  /** 选了第几个。null 还没答 */ picked: number | null;
  /** 换成结果了 */ open: boolean;
  /** 等到头他也没答，答案给他看了：不记，不算听懂，也不算没听懂（裁决 108） */ given: boolean;
  /** 那句真的进了复习 */ saved: boolean;
}
let quiz: Quiz | null = null, round: Round | null = null;
const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const put = (x: Partial<Quiz>) => { if (quiz) { quiz = { ...quiz, ...x }; subs.forEach((f) => f()); } };
const keyOf = (v: DeckView) => `${nowId(v)}/${v.visit}`;
const okOf = (q: Quiz) => q.picked !== null && !!q.after.quiz.opts[q.picked]?.right;
/** 播放器说：等到头了，给他看答案 */
const gaveOf = (v: DeckView) => !!(v as DeckView & { gave?: boolean }).gave;
/** 眼下这一段的。没答就往下走了、点了别的句子的，这一题就没有了；答案给他看过的，还留着 */
const nowQuiz = (v: DeckView) => (quiz && quiz.key === keyOf(v) && (v.asking !== null || quiz.picked !== null || quiz.given) ? quiz : null);

/** 出题的脚本和题库不小，等第一段录音出了声再读 */
let make: typeof import('../steps/after') | null = null;

/** 播放页上选了一个，记进练习记录。这一页只从这里写：一段放完问的、换你说选的（Turn.tsx）都是它 */
export const picked = (key: string, r: Omit<Parameters<typeof answer>[2], 'how' | 'pace'>) => { update((l) => answer(l, key, { ...r, how: 'pick', pace: l.prefs.pace }, Date.now())); keep(); };

/** 记下来：这一轮的几句；进没进复习，看记录里真有没有 */
function mark(q: Quiz, ok: boolean) {
  const l = q.clip.lines[q.after.line], c = getLearn().cards[askKey(q.after.ask)], v = deck.view, { ja, zh, kana, ruby, recording } = l;
  round = tally(enter(round, unitAt(v.src, v.ids, v.at), Date.now()), { at: `${q.clip.id}/${q.after.line}`, clip: q.clip.id, ok, p: { ja, zh, kana, ruby, recording } });
  put({ saved: !ok && !!c && !c.off && c.tried.at(-1)?.ok === false });
}

export interface Asking {
  quiz: Quiz | null;
  /** 还没揭开：那一句的字、「常用表达」都先不出，里头有答案 */ sealed: boolean;
  /** 正等着他选：底下「下一段」不是绿的，这时候要他做的是选 */ choosing: boolean;
  streak: number; wrong: boolean;
  /** 答满了，下一段换成小结 */ full: boolean;
  /** 小结里的几句。null：没在看小结 */ recap: Row[] | null;
  choose(i: number): void;
  /** 「没听懂」：平常也叫它；正问着的时候，等于错 */ lost(): void;
  /** 碰了屏幕、按了键 */ poke(e: Event): void;
  openRecap(): void; closeRecap(): void;
  ear: Ear;
}
export function useAfter(v: DeckView): Asking {
  const q = useSyncExternalStore(sub, () => nowQuiz(deck.view)), ear = useEar(), id = nowId(v)!, home = isMade(id) ? null : homeOf(id), unit = unitAt(v.src, v.ids, v.at);
  const from = useRef<{ unit: Unit; mates: Mate[] } | null>(null), poked = useRef(false), at = useRef(0), say = useRef(ear); say.current = ear;
  const [seen, setSeen] = useState<{ key: string; rows: Row[] } | null>(null), recap = seen?.key === keyOf(v) ? seen.rows : null;

  useEffect(() => {
    if (!home) return; let on = true;
    calm(() => Promise.all([getUnit(home), matesOf(home).catch((): Mate[] => []), import('../steps/after')])).then(([u, mates, m]) => { make = m; if (on) from.current = { unit: u, mates }; }, () => {});
    return () => { on = false; };
  }, [home]);
  useEffect(() => {
    deck.asker = (clip) => {
      const d = from.current, x = deck.view; if (!make || !d || !canAsk({ ready: d.unit.id === homeOf(clip.id), sheet: !!document.querySelector('[role=dialog]'), long: isLong(clip.id) })) return null;
      round = enter(round, unitAt(x.src, x.ids, x.at), Date.now());
      const after = make.afterOf(getLearn(), clip, d.unit, String(Date.now()), d.mates, round.last); if (!after || opened(seenIn(clip.id), after.line)) return null;
      round = { ...round, last: after.ask }; poked.current = false; quiz = { key: keyOf(x), clip, after, picked: null, open: false, given: false, saved: false };
      return after.line;
    };
    const away = () => { round = document.hidden ? leave(round, Date.now()) : round && enter(round, round.unit, Date.now()); };
    away(); document.addEventListener('visibilitychange', away);
    return () => { deck.asker = null; document.removeEventListener('visibilitychange', away); round = leave(round, Date.now()); };
  }, []);

  // 记在这一题上：他停下来、又点着听一遍的时候，答案还在
  const gave = v.asking !== null && gaveOf(v);
  useEffect(() => { if (gave && quiz?.picked === null) put({ given: true }); }, [gave]);

  /** 答完了，接着走还是停着 */
  const done = (x: Quiz) => deck.answered(flowsOn({ ok: okOf(x), full: isFull(round, round?.unit ?? ''), poked: poked.current }));
  // 选了：对错亮一下，换成结果。中间锁了屏、点走了的，只换样子，不出声
  useEffect(() => {
    if (!q || q.picked === null || q.open) return; const x = q, mine = () => quiz?.key === x.key;
    const timer = setTimeout(() => {
      if (!mine()) return; put({ open: true });
      if (deck.view.asking === null || document.hidden) { done(x); return; }
      if (!okOf(x)) { deck.lost(); deck.answered(false); return; }
      const { other } = x.after; if (!other || !say.current.can(other)) { done(x); return; }
      setTimeout(() => {
        if (!mine() || deck.view.asking === null || document.hidden) { if (mine()) done(x); return; }
        // 放不出来、被打断，都照常往下
        void say.current.play('other', other, { quiet: true }).then(() => { if (mine()) done(x); });
      }, BEAT);
    }, okOf(x) ? RIGHT : WRONG);
    // 这一下里就去了别的页：回来直接是结果
    return () => { clearTimeout(timer); if (mine() && !quiz!.open) { put({ open: true }); setTimeout(() => done(x)); } };
  }, [q?.key, q?.picked]); // eslint-disable-line react-hooks/exhaustive-deps

  const given = gave || !!q?.given, open = !!q && (q.open || (given && q.picked === null));
  return {
    // 没答的这一段，不给「难一点」
    quiz: q && open !== q.open ? { ...q, open } : q, sealed: v.asking !== null && !open, choosing: v.asking !== null && !given && q?.picked === null, streak: given && q?.picked === null ? 0 : streakOf(round, unit, inPile(unit, getLearn().prefs.level)), wrong: !!q && q.picked !== null && !okOf(q), full: isFull(round, unit), recap, ear,
    choose: (i) => {
      const x = nowQuiz(deck.view); if (!x || x.picked !== null || x.given || gaveOf(deck.view) || deck.view.asking === null || !x.after.quiz.opts[i]) return;
      const { opts, kind } = x.after.quiz, ok = opts[i].right; poked.current = false; at.current = performance.now(); deck.holdAsk();
      picked(askKey(x.after.ask), { ok, kind, at: `${x.clip.id}/${x.after.line}` });
      put({ picked: i }); mark(x, ok);
    },
    lost: () => {
      const x = deck.view.asking === null ? null : nowQuiz(deck.view); lostNow(); if (!x) return;
      // 一次给全：不用再按一下才有中文
      reveal(x.clip.id, x.after.line, 'ja'); reveal(x.clip.id, x.after.line, 'zh');
      put({ picked: LOST, open: true }); mark(x, false); deck.answered(false);
    },
    poke: (e) => {
      // 「再放一遍」的键、问的那个气泡：放完重新倒数，不算碰
      if ((e.target instanceof Element && e.target.closest('[data-again]')) || (deck.view.asking !== null && e instanceof KeyboardEvent && e.key === ' ')) return;
      // 选的那一下连点了两下，也不算
      if (performance.now() - at.current < SETTLE) return;
      poked.current = true; deck.still();
    },
    openRecap: () => { ear.stop(); if (deck.view.asking !== null) deck.answered(false); deck.pause(); setSeen({ key: keyOf(deck.view), rows: round?.rows ?? [] }); },
    closeRecap: () => { ear.stop(); round = turnOver(round); setSeen(null); },
  };
}

/* ---------- 卡片 ---------- */
/** 让卡片整张露在底下那排键上面。放不下的：问的时候先顾选项，出了结果从头看 */
function useShow(stage: string) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = box.current, page = el?.closest<HTMLElement>('.pl-body'); if (!el || !page) return;
    const show = () => {
      const r = el.getBoundingClientRect(), p = page.getBoundingClientRect(), low = r.bottom + 14 - p.bottom, high = r.top - p.top - 8;
      const by = low > 0 ? (stage === 'ask' ? low : Math.min(low, high)) : Math.min(0, high);
      if (Math.abs(by) > 1) page.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    };
    show(); let h = el.offsetHeight;
    // 字晚一点才排好、转了屏：再看一眼。他自己翻走以后，高矮没变就不动
    const ro = new ResizeObserver(() => { if (el.offsetHeight !== h) { h = el.offsetHeight; show(); } }); ro.observe(el); addEventListener('resize', show);
    return () => { ro.disconnect(); removeEventListener('resize', show); };
  }, [stage]);
  return box;
}

export function AfterCard({ a, v }: { a: Asking; v: DeckView }) {
  const q = a.quiz!, { after, clip, picked, open } = q, { opts, q: stem } = after.quiz, line = clip.lines[after.line], sober = grave(clip.id), lost = useLost(), ok = okOf(q);
  const box = useShow(open ? 'told' : 'ask'), settle = useSettle(open), loud = v.playing && v.phase === 'line' && v.line === after.line;
  const hear = () => { if (loud) deck.pause(); else deck.only(after.line); };
  return (
    <section ref={box} className={cx('box af', open && 'open', sober && 'sober')} {...settle}>
      {open ? null : <>
        <button type="button" data-again className={cx('af-say', loud && 'on')} aria-label={common.replay} disabled={picked !== null} onClick={deck.replayAsked}><Horn /><Wave ja={line.ja} on={loud} /></button>
        <h2 id="af-q"><Zh>{stem ?? phrases.saying}</Zh></h2>
        <div className="af-opts" role="group" aria-labelledby="af-q">{opts.map((o, i) => {
          const state = picked === null ? undefined : o.right ? 'right' : i === picked ? 'wrong' : 'rest';
          return <Btn key={i} wide data-mark={state} disabled={picked !== null} onClick={() => a.choose(i)}><span>{bits(o.text).map((x, k) => <span key={k} className="af-bit"><Zh>{x}</Zh></span>)}</span>{state === 'right' ? <Check aria-label={review.aria.right} /> : state === 'wrong' ? <X aria-label={review.aria.wrong} /> : null}</Btn>;
        })}</div>
      </>}
      <div role="status">{open ? <>
        {picked === null || picked === LOST ? null : <p className={cx('af-mark', !ok && 'wrong')}>{ok ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}{ok ? t.right : t.wrong}{ok ? null : <span><Zh>{opts[picked].text}</Zh></span>}</p>}
        <Said p={line} on={loud} onHear={hear} />
        {ok && after.other ? <><h3>{common.names.other}</h3><Said p={after.other} on={a.ear.on('other')} onHear={() => { if (a.ear.on('other')) a.ear.stop(); else void a.ear.play('other', after.other!); }} /></> : null}
        {q.saved && !lost ? <p className="af-added">{t.added}</p> : null}
      </> : null}</div>
    </section>
  );
}
/** 一个选项，断成几小句：标点跟着前面 */
const bits = (s: string): string[] => s.match(/[^，、]+[，、]*/g) ?? [s];
const Horn = () => <span className="af-horn" aria-hidden="true"><Volume2 size={23} /></span>;
/** 一句：喇叭、日文、中文。点哪儿都是放 */
function Said({ p, on, onHear }: { p: Phrase; on: boolean; onHear(): void }) {
  const { kana } = useLearn().prefs;
  return <div className={cx('af-row', on && 'on')} onClick={onHear}><button type="button" aria-label={(on ? common.stopHear : common.hear)(p.ja)} onClick={(e) => { e.stopPropagation(); onHear(); }}><Horn /></button><div><Ja p={p} kana={kana} /><p className="muted"><Zh>{p.zh}</Zh></p></div></div>;
}

/* ---------- 长对话放完 ---------- */
/** 刚放完的这段长对话有没有听力题。第一段录音出了声就去读，放完的时候早就有了；没读到的（没网）、没写题的，都当没有 */
export function useDetail(v: DeckView): string | null {
  const id = nowId(v) ?? '', end = atEnd(v), [has, setHas] = useState('');
  useEffect(() => {
    if (!isLong(id)) return; let on = true;
    calm(() => import('../steps').then((m) => m.detailsOf(id))).then((xs) => { if (on && xs.length) setHas(id); }, () => {});
    return () => { on = false; };
  }, [id]);
  return end && has === id ? id : null;
}
/** 去做那三道题。不点也照样往下放：绿的还是「下一段」。头一回听完只摆它，「常用表达」等一等（Lines.tsx） */
export const ToDetail = ({ id }: { id: string }) => <div {...useSettle()}><Link className="box af-to" to={`/detail/${id}`}><ListChecks size={24} aria-hidden="true" /><b>{words.end.detail}</b><ChevronRight size={22} aria-hidden="true" /></Link></div>;

/* ---------- 答满五句 ---------- */
export function Recap({ a, rows }: { a: Asking; rows: Row[] }) {
  const box = useRef<HTMLDivElement>(null), piles = useMemo(() => [{ name: t.got, xs: rows.filter((x) => x.ok) }, { name: t.lost, xs: rows.filter((x) => !x.ok) }].filter((x) => x.xs.length), [rows]);
  useLayoutEffect(() => { const el = box.current, page = el?.closest('.pl-body'); if (page) page.scrollTop = 0; el?.focus({ preventScroll: true }); }, []);
  // 离开这一页，正放着的那句也停；点了「继续听」的，播放器已经接着放了，别碰它
  useEffect(() => () => { if (!deck.view.playing) a.ear.stop(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="af-recap" ref={box} tabIndex={-1}>
      <h2><Zh>{t.title}</Zh></h2>
      {piles.map(({ name, xs }): ReactNode => (
      <section key={name}><h3>{name}</h3><ul className="box">{xs.map((x) => <li key={x.at}><Said p={x.p} on={a.ear.on(x.at)} onHear={() => { if (a.ear.on(x.at)) a.ear.stop(); else void a.ear.play(x.at, x.p); }} /></li>)}</ul></section>
    ))}</div>
  );
}
/** 小结底下的两个键：绿的跟「下一段」在同一个地方 */
export function RecapDock({ onMore, onLeave }: { onMore(): void; onLeave(): void }) {
  return <footer className="pl-dock"><div className="af-keys" {...useSettle()}><Btn onClick={onLeave}>{t.leave}</Btn><Btn kind="primary" onClick={onMore}>{t.more}</Btn></div></footer>;
}
