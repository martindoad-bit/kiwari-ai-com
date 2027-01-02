// 【系统：页·变形】一组怎么走：先看讲解、点了算对算错、往下走、自己走。先读 docs/系统.md。
/**
 * 没有画面，可是 .ts 归【变形】，所以写成 .tsx。出什么题、对不对、错在哪，都问【变形】；这里只管走到哪了。
 * 答一题当场记一笔（save），所以中途退出、切出去、整页没了，答过的都在，没有欠着没记的。
 */
import type { FormBox, FormTry } from '../store';
import { again, group, judge, type Answer, type Ask, type Want } from '.';
import { settled } from '../ui/settle';
import type { FormsData, Rule } from './data';

export interface Log { q: Ask; ok: boolean }
export interface Walk {
  qs: Ask[]; at: number; seed: string;
  /** 点了什么、对没对。null 还没答 */
  res: (Answer & { key: string }) | null;
  /** 头一回答的，一题一条 */
  log: Log[];
  /** 看过讲解、按了「开始练」的几种形 */
  taught: string[];
  /** 还剩几题，手上这题也算。答错了还要再来一回的，不减，也不往回涨 */
  left: number;
}
/** 「不知道」：哪个键都没点 */
export const NONE = '';

export const begin = (data: FormsData, box: FormBox, day: number, want: Omit<Want, 'seed'>, seed: string): Walk => { const qs = group(data, box, day, { ...want, seed }); return { qs, at: 0, seed, res: null, log: [], taught: [], left: qs.length }; };
export const nowOf = (w: Walk): Ask | undefined => w.qs[w.at];
/** 这一题出来之前，先看哪种形的讲解 */
export const teachOf = (w: Walk): string | null => { const q = nowOf(w); return q?.teach && !w.taught.includes(q.form) ? q.form : null; };
export const learnt = (w: Walk): Walk => { const f = teachOf(w); return f ? { ...w, taught: [...w.taught, f] } : w; };
/** 点了一个键。一题只认头一下：答过的、讲解还没看完的，原样给回。save 记一笔，给回新的记录。「也对」（也说得通，可不是原句那种）当对的走，可是不记：他每题都选原词，全是「也对」，不能算会用这种形 */
export function answer(w: Walk, key: string, data: FormsData, day: number, save: (id: string, ok: boolean, k: FormTry['k']) => FormBox): Walk {
  const q = nowOf(w); if (!q || w.res || teachOf(w)) return w;
  const res = judge(q, key); let box = res.also ? null : save(q.id, res.ok, q.k);
  // 点错成了谁，谁也记一笔错：该用た形点了て形，て形也没分清
  if (!res.ok && res.blame && res.blame !== q.id) box = save(res.blame, false, q.k);
  return { ...w, res: { ...res, key }, log: [...w.log, { q, ok: res.ok }], qs: res.ok || !box ? w.qs : again(data, box, day, w.qs, w.at, `${w.seed}/${w.at}`) };
}
/** 自己往下走：对了才走，他没碰过才走 */
export const goesOn = (w: Walk, stay: boolean): boolean => !!w.res?.ok && !stay;
export const step = (w: Walk): Walk => (w.res ? { ...w, at: w.at + 1, res: null, left: w.qs.length - w.at - 1 } : w);

/** 这一组头一回就答对几题、一共几题。答错了又来的不算 */
export const scoreOf = (log: Log[]) => { const own = log.filter((l) => !l.q.re); return { ok: own.filter((l) => l.ok).length, all: own.length }; };
/** 顶上那条线：走到第几题，一共几题。又来的不另外算 */
export const alongOf = (w: Walk): { at: number; of: number } => { const of = w.qs.filter((q) => !q.re).length; return { at: of - w.left + 1, of }; };

/** 一条规则里，这个词尾的那一对：む、ぶ、ぬ → んで 原样；う → います、く → きます… 九对的，只要他错的那一对 */
export function pairOf({ ends, to }: Rule, kana: string): { ends: string[]; to: string[] } {
  if (ends.length < 2 || ends.length !== to.length) return { ends, to };
  const i = ends.map((e, n) => ({ e, n })).filter((x) => kana.endsWith(x.e)).sort((a, b) => b.e.length - a.e.length)[0]?.n; return i === undefined ? { ends, to } : { ends: [ends[i]], to: [to[i]] };
}
export interface Missed { key: string; form: string; /** 哪一条规则。放进句子错的没有 */ rule?: string; /** 放进句子错的 */ line: boolean; /** 分三类错的是哪个词 */ word?: string; ends: string[]; to: string[] }
/** 去练错过的那一条：网址上的 rule。放进句子错的，练放进句子 */
export const goOf = (m: Missed): string => `/form/${m.form}/go?rule=${m.line ? 'use' : m.rule}`;
/** 错过的规则，一条一行，不重样。放进句子错的，一种形一行 */
export function missedOf(log: Log[]): Missed[] {
  const out = new Map<string, Missed>();
  for (const { q, ok } of log) {
    if (ok) continue;
    const pair = q.k === 'tail' ? pairOf(q.rule, q.from.kana) : { ends: [], to: [] }, /** 带上是哪条规则：ます形的 る，一类变ります、二类变ます，是两条 */ x = { form: q.form, line: q.k === 'line', ...(q.k === 'tail' ? { rule: q.rule.id } : {}), ...(q.form === 'type' ? { word: q.word.ja } : {}), ...pair }, key = x.line ? `${q.form}/line` : `${q.rule.id}/${x.word ?? pair.ends.join()}`;
    if (!out.has(key)) out.set(key, { key, ...x });
  }
  return [...out.values()];
}

/* ---------- 对了，自己往下走 ---------- */
/** 自己走到下一题，「继续」原地变成「不知道」：他正要按「继续」，按下去就成了不会。落下的手指离走过来不够这么久（毫秒），「不知道」不接；别的键照旧。from 是自己走过来的那一刻，他自己按着走的没有 */
export const SLIP = 800, slipped = (from: number | null, down: number): boolean => from !== null && down < from + SLIP;
/** 念完停多久（毫秒）：念过了 ／ 没出声，看一眼 ／ 写着「也对，原句用的是…」，看得完。声音一直放不完的，最多等 MOST */
export const REST = { said: 450, mute: 1200, read: 4000 } as const, MOST = 8000;
type Doc = Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener' | 'querySelector'>;
/**
 * heard 念完给歇多久。onRun 念完了，绿键上开始走；onNext 走完了；onHalt 停下来等他：切出去了、弹层开着、他正按着。返回的函数收摊。
 * 按下去的那一下就停住：松手是一下点按，页面自己会马上走；按着不放、往下卷，就留在这一题，等他点「继续」。
 * 刚答完 0.4 秒里碰的不算（那一下点按本来就不接，ui/settle.tsx）：要是也停住，他什么都没点着，又得再点一次。可是按着没松的，照样不走
 */
export function onward(doc: Doc, heard: Promise<number>, { onRun, onNext, onHalt }: { onRun(rest: number): void; onNext(): void; onHalt(): void }): () => void {
  let on = true, held = false, most: ReturnType<typeof setTimeout> | undefined, t: ReturnType<typeof setTimeout> | undefined; const from = performance.now();
  const halt = () => { if (on) { off(); onHalt(); } }, go = (f: () => void) => { if (!on) return; if (held || doc.hidden || doc.querySelector('[role=dialog]')) halt(); else f(); };
  const press = () => { held = true; if (settled(from, performance.now())) halt(); }, lift = () => { held = false; }, away = () => { if (doc.hidden) halt(); };
  const ears = [['pointerdown', press], ['pointerup', lift], ['pointercancel', lift], ['visibilitychange', away]] as const;
  const off = () => { on = false; clearTimeout(t); clearTimeout(most); for (const [k, f] of ears) doc.removeEventListener(k, f, true); };
  for (const [k, f] of ears) doc.addEventListener(k, f, true);
  void Promise.race([heard, new Promise<number>((ok) => { most = setTimeout(() => ok(REST.said), MOST); })]).then((rest) => go(() => { clearTimeout(most); onRun(rest); t = setTimeout(() => go(() => { off(); onNext(); }), rest); }));
  return () => { if (on) off(); };
}
