// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 变形练到哪了（寺子屋的动词变形、形容词变形，裁决 145）。自己一个键（kiwari.forms），不在学习记录里；怎么存看 box.ts。
 * 只记发生了什么：哪天、对没对、哪种练法，和哪天头一回看了讲解。哪条规则熟了，是 src/forms/ 算的，不存进来。
 * 格式只加字段。非改不可就换一个键，别在这个键上改：旧版读不懂会当空的，再答一个就把新的盖掉了。
 */
import { box, both, each, isNum, isObj, more, order, text } from './box';

/** 练了一回。k 哪种练法：tail 点词尾、line 放进句子、say 看中文说 */
export interface FormTry { day: number; ok: boolean; k: 'tail' | 'line' | 'say' }
export interface FormBox { /** 键是「词/形」：読む/te。最近 8 回，旧的在前 */ tries: Record<string, FormTry[]>; /** 键是形：te。头一回看讲解是哪天（dayNo） */ seen: Record<string, number> }

const KEEP = 8;
const empty = (): FormBox => ({ tries: {}, seen: {} });

/* 检查存着的：坏的扔掉。不认识的字段、不认识的练法原样留着：以后的版本加的，退回这一版也不丢 */
const tried = (x: unknown): FormTry[] => (isObj(x) && isNum(x.day) && typeof x.ok === 'boolean' && typeof x.k === 'string' && x.k ? [x as unknown as FormTry] : []);
const list = (x: unknown): FormTry[] | null => { const ts = (Array.isArray(x) ? x : []).flatMap(tried).slice(-KEEP); return ts.length ? ts : null; };
/** 检查一份（存着的、备份里的、别的设备来的）。不是一份记录，是 null */
export const fixForms = (x: unknown): FormBox | null => (isObj(x) ? { ...x, tries: each(x.tries, list), seen: each(x.seen, (d) => (isNum(d) ? d : null)) } : null);

/* ---------- 两份合成一份 ----------
 * 一回只记了哪天、对没对、哪种练法，没有几点，所以分不出「同一回」和「碰巧一样的两回」。规矩：
 * 同一天、同一种练法、对错也一样的，两边各有几回，算多的那边的回数，不加起来。手机上两回、电脑上三回，是三回。
 * （加起来的话，同步一次多一倍。这样最多是少记了一回一模一样的。）
 */
/** a 有的 b 都有了；b 没有的那几回，是 b 满了 8 回、早就挤出去的 */
const inside = (a: FormTry[], b: FormTry[]) => more(a, b).every((t) => b.length === KEEP && t.day <= b[0].day);
/** a 再答几回就成了 b。答不成是 8 */
const steps = (a: FormTry[], b: FormTry[]) => { for (let n = 1; n < KEEP; n++) if (text([...a, ...b.slice(-n)].slice(-KEEP)) === text(b)) return n; return KEEP; };
/** 同一天的。一边包着另一边，照它的先后；各有各的，说不清谁先谁后：对的在前，错的在后，宁可让他多练一回 */
const sameDay = (x: FormTry[], y: FormTry[]) => (more(x, y).length && more(y, x).length
  ? [...x, ...more(y, x)].sort((p, q) => Number(q.ok) - Number(p.ok) || (text(p) < text(q) ? -1 : 1)) : order(x, y, x.length - y.length)[0]);
function join(p: FormTry[], q: FormTry[]): FormTry[] {
  const [a, b] = [p, q].map((ts) => [...ts].sort((x, y) => x.day - y.day)), ab = inside(a, b), ba = inside(b, a);
  // 一边是另一边的老样子，用新的
  if (ab !== ba) return ab ? b : a;
  // 一天里练满了 8 回，互相都像对方的老样子：谁再答几回就成了对方，少的那头是老的。一样多，真分不出，取错的在后面的
  if (ab) return order(a, b, steps(b, a) < steps(a, b) ? 1 : steps(a, b) < steps(b, a) ? -1 : 0)[0];
  const on = (ts: FormTry[], d: number) => ts.filter((t) => t.day === d);
  return [...new Set([...a, ...b].map((t) => t.day))].sort((x, y) => x - y).flatMap((d) => sameDay(on(a, d), on(b, d))).slice(-KEEP);
}
/** 两台设备各练了几天的两份：交换 a、b 结果一样，谁也不丢，合过的再合一遍不变。讲解算早的那天 */
export const joinForms = (a: FormBox, b: FormBox): FormBox => ({
  // 以后的版本加的，两边不一样就挑一个：只看内容，不看谁写在前面
  ...(both({ ...a }, { ...b }, (x: unknown, y: unknown) => order(x, y, 0)[0]) as unknown as FormBox),
  tries: both(a.tries, b.tries, join), seen: both(a.seen, b.seen, Math.min),
});

export const { get: getForms, use: useForms, update: updateForms, clear: clearForms } = box('kiwari.forms', fixForms, empty);
/** 练了一回，马上写。id 是「词/形」：読む/te；day 是 dayNo。传错了就当没练：存进去也是下次打开被扔掉的 */
export const addForm = (id: string, ok: boolean, k: FormTry['k'], day: number): void => {
  const one = id ? tried({ day, ok, k }) : [];
  if (one.length) updateForms((b) => ({ ...b, tries: { ...b.tries, [id]: [...(Object.hasOwn(b.tries, id) ? b.tries[id] : []), ...one].slice(-KEEP) } }));
};
/** 看了一种形的讲解：记头一回是哪天，看过的不改 */
export const sawForm = (form: string, day: number): void => { if (form && isNum(day)) updateForms((b) => (Object.hasOwn(b.seen, form) ? b : { ...b, seen: { ...b.seen, [form]: day } })); };
