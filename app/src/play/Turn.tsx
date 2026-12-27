/**
 * 「换你说」轮到你（docs/裁决.md 111）：给中文，三句日文里选一句，对不对当场知道，放示范，空几秒跟着说。隔天再来、以前选对过的盖住，一样接着问「用日语怎么说？」，底下一个「提示」。
 * 出题在 steps/turn-pick.ts，声音和等在 deck.ts，摆什么、记不记在 pages/PlayTurn.ts；这里只把它们接起来，摆出来。
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Check, X } from 'lucide-react';
import { getUnit } from '../content';
import { play as words, review } from '../copy';
import { counts, NEW, stageOf, UNKNOWN, type Stage, type Turn as Item } from '../pages/PlayTurn';
import { calm } from '../quiet';
import { knowsLine, turnKey } from '../review';
import { getLearn, useLearn } from '../store';
import type { Line, Unit } from '../types';
import { Btn, Ja, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { grave } from '../world';
import { picked } from './After';
import { deck, nowId, type DeckView } from './deck';
import { homeOf, isMade } from './list';
import { playOf } from './steps';
import './After.css';
import './Turn.css';

const t = words.turn;
/** 选了以后，对错先亮这么久（毫秒），再收成一行、揭开那一句。跟一段放完那一问一样 */
const RIGHT = 600, WRONG = 950;
/** 上下至少各露这么多 */
const EDGE = 6;
/** 三句还没备好，最多等这么久（毫秒）：再等就照老样子来，不卡着他 */
const SLOW = 1500;

/* ---------- 这一趟里轮到过的几句。整页只有一份：去别的页面转一下再回来，选过的还在 ---------- */
let trip: { /** 哪一段、第几次放：换了段、从头再来，就是另一趟 */ key: string; at: Record<number, Item> } = { key: '', at: {} };
/** 出题的脚本不小，用得着才读 */
let make: typeof import('../steps/turn-pick') | null = null, unit: Unit | null = null;
const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const keyOf = (v: DeckView) => `${nowId(v)}/${v.visit}`;
const now = (v: DeckView) => (trip.key === keyOf(v) ? trip.at[v.line] : undefined);
const put = (key: string, line: number, x: Partial<Item>) => { const old = trip.at[line]; if (trip.key !== key || !old) return; trip = { key, at: { ...trip.at, [line]: { ...old, ...x } } }; subs.forEach((f) => f()); };
/** 轮到这一句了，头一次的话备好三句。画的时候就备，免得气泡先出来、三句晚一下才到，画面跳 */
function ready(v: DeckView): Item | undefined {
  const { clip, line } = v; if (!clip || isMade(clip.id) || v.phase !== 'turn') return now(v);
  if (trip.key !== keyOf(v)) trip = { key: keyOf(v), at: {} };
  const old = trip.at[line]; if (old && old.pick !== undefined) return old;
  const pick = make && unit?.id === homeOf(clip.id) ? make.turnPickOf(clip, line, unit, String(Date.now())) : undefined; if (old && pick === undefined) return old;
  const x: Item = { ...(old ?? { ...NEW, knows: knowsLine(getLearn(), clip.id, line, Date.now(), clip.lines[line].ja) }), pick }; trip.at[line] = x; return x;
}

export interface Turning { /** 说的是第几句 */ line: number; stage: Stage | null; item: Item | undefined; /** 选第几个，或者 UNKNOWN */ choose(i: number): void; hint(): void }
export function useTurn(v: DeckView): Turning {
  const { prefs } = useLearn(), id = nowId(v)!, home = isMade(id) ? null : homeOf(id), role = playOf(prefs.way).mode === 'role', { line } = v, key = keyOf(v);
  useSyncExternalStore(sub, () => trip);
  const item = ready(v), stage = stageOf(item, { turn: v.phase === 'turn', on: !v.ended && !v.solo && (v.phase === 'line' || v.phase === 'echo' || v.phase === 'gap' || v.phase === 'idle') });

  // 换你说的时候马上读；还在听，就等第一段录音出了声再读，一点「换你说」就有
  useEffect(() => {
    if (!home) return; let on = true; const get = () => Promise.all([getUnit(home), import('../steps/turn-pick')]);
    (role ? get() : calm(get)).then(([u, m]) => { if (!on) return; unit = u; make = m; trip = { ...trip }; subs.forEach((f) => f()); }, () => { const w = deck.view; if (on && w.phase === 'turn' && now(w)?.pick === undefined) put(keyOf(w), w.line, { pick: null }); });
    return () => { on = false; };
  }, [home, role]);
  useEffect(() => { if (stage !== 'wait') return; const timer = setTimeout(() => put(key, line, { pick: null }), SLOW); return () => clearTimeout(timer); }, [stage, key, line]);
  // 没选，这一句就放出来了
  const heard = v.phase === 'line' && !!item && item.picked === null && !item.heard;
  useEffect(() => { if (heard) put(key, line, { heard: true }); }, [heard, key, line]);
  // 选过了又回到「轮到你」（关了弹层、点了上一句）：不叫他重选，接着放示范、跟着说
  const again = v.phase === 'turn' && !!item && item.picked !== null;
  useEffect(() => { if (again) deck.spoke({ echo: true }); }, [again]);
  // 对错亮一下，再收起来。这一下里就去了别的页：回来直接是揭开的
  const marks = !!item && item.picked !== null && !item.open, ok = marks && !!item.pick?.opts[item.picked!]?.right;
  useEffect(() => { if (!marks) return; const open = () => put(key, line, { open: true }), timer = setTimeout(open, ok ? RIGHT : WRONG); return () => { clearTimeout(timer); open(); }; }, [marks, key, line]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    line, stage, item,
    choose: (i) => {
      const w = deck.view, x = now(w), opt = x?.pick?.opts[i], { clip } = w; if (!x || (!opt && i !== UNKNOWN) || !clip || stageOf(x, { turn: w.phase === 'turn', on: false }) !== 'ask') return;
      const { ja } = clip.lines[w.line], k = keyOf(w), at = w.line, ok = !!opt?.right;
      // 声音要在这一下点击里直接叫
      put(k, at, { picked: i }); deck.spoke({ echo: true });
      if (counts(x, ok)) picked(turnKey(clip.id, at), { ok, kind: 'say', ja });
    },
    hint: () => { const w = deck.view; if (now(w) && w.phase === 'turn') put(keyOf(w), w.line, { hint: true }); },
  };
}

/* ---------- 气泡底下那一块 ---------- */
/** 气泡和三句一起露在底下那排键上面。放不下的收紧一点（Turn.css 的 data-tight）；还放不下，从头看起，最后一句露半截，看得出还有 */
function useShow(stage: Stage | null) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current, row = el?.closest<HTMLElement>('.ln-line'), page = el?.closest<HTMLElement>('.pl-body'); if (!el || !row || !page || (stage !== 'ask' && stage !== 'cover')) return;
    const show = () => {
      const over = () => row.offsetHeight + EDGE * 2 > page.clientHeight; row.removeAttribute('data-tight'); if (over()) row.setAttribute('data-tight', ''); if (over()) row.setAttribute('data-tight', '2');
      const p = page.getBoundingClientRect(), low = el.getBoundingClientRect().bottom + EDGE - p.bottom, high = row.getBoundingClientRect().top - p.top - EDGE, by = low > 0 ? Math.min(low, high) : Math.min(0, high);
      if (Math.abs(by) > 1) page.scrollTo({ top: page.scrollTop + by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    };
    // 等对话自己滚的那一下先走（line/follow.ts），再看还差多少
    let h = el.offsetHeight; const frame = requestAnimationFrame(show), ro = new ResizeObserver(() => { if (el.offsetHeight !== h) { h = el.offsetHeight; show(); } });
    ro.observe(el); addEventListener('resize', show); return () => { cancelAnimationFrame(frame); ro.disconnect(); removeEventListener('resize', show); if (stage === 'cover') row.removeAttribute('data-tight'); };
  }, [stage]);
  return box;
}

export function TurnCard({ a, clip }: { a: Turning; clip: string }) {
  const { stage, item } = a, { kana } = useLearn().prefs, box = useShow(stage), settle = useSettle(stage), opts = item?.pick?.opts ?? [], mine = item?.picked ?? null, ok = mine !== null && !!opts[mine]?.right;
  return (
    <div ref={box} className={`tn af${grave(clip) ? ' sober' : ''}`} data-stage={stage} {...settle}>
      {stage === 'cover' || stage === 'ask' || stage === 'mark' ? <h2 id="tn-q"><Zh>{t.pick}</Zh></h2> : null}
      {stage === 'cover' ? <Btn small className="tn-hint" onClick={a.hint}>{t.hint}</Btn> : null}
      {stage === 'ask' || stage === 'mark' ? <>
        <div className="af-opts" role="group" aria-labelledby="tn-q">{opts.map((o, i) => {
          const state = mine === null ? undefined : o.right ? 'right' : i === mine ? 'wrong' : 'rest';
          return <Btn key={i} wide data-mark={state} disabled={mine !== null} onClick={() => a.choose(i)}><span><Ja p={{ ja: o.text, ruby: o.ruby }} kana={kana} /></span>{state === 'right' ? <Check aria-label={review.aria.right} /> : state === 'wrong' ? <X aria-label={review.aria.wrong} /> : null}</Btn>;
        })}</div>
        <Btn kind="text" className="tn-no" disabled={mine !== null} onClick={() => a.choose(UNKNOWN)}>{t.unknown}</Btn>
      </> : null}
      {stage === 'told' && mine !== UNKNOWN ? <div className={ok ? 'af-mark' : 'af-mark wrong'}>
        {ok ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}<b>{ok ? words.quiz.right : words.quiz.wrong}</b>
        {ok ? null : <span><s lang="ja">{opts[mine!].text}</s>{opts[mine!].zh ? <small><Zh>{opts[mine!].zh!}</Zh></small> : null}</span>}
      </div> : null}
    </div>
  );
}
/** 读屏：轮到你了、选得对不对，说一声。一直留在那儿，字换了才念 */
export function TurnSaid({ a, lines }: { a: Turning; lines: Line[] }) {
  const { stage, item, line } = a, l = lines[line], ok = !!item?.pick?.opts[item.picked ?? -1]?.right;
  return <p className="vh" role="status">{!l || !stage || stage === 'wait' ? null : stage === 'ask' || stage === 'cover' ? <><span>{words.now.turn}</span> <span>{l.zh}</span></> : <>{item?.picked === UNKNOWN ? null : <span>{ok ? words.quiz.right : words.quiz.wrong}</span>}{ok ? null : <> <span lang="ja">{l.ja}</span></>}</>}</p>;
}
