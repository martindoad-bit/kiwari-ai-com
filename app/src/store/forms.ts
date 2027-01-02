// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/**
 * 变形练到哪了（寺子屋的动词变形、形容词变形，裁决 145）。自己一个键（kiwari.forms），不在学习记录里；怎么存看 box.ts。
 * 只记发生了什么：哪天、哪一下、对没对、哪种练法，和哪天头一回看了讲解。哪条规则熟了，是 src/forms/ 算的，不存进来。
 * 格式只加字段。非改不可就换一个键，别在这个键上改：旧版读不懂会当空的，再答一个就把新的盖掉了。
 */
import { box, both, each, isNum, isObj, order } from './box';

/** 练了一回。at 哪一下，秒：排先后、认是不是同一回，都靠它。k 哪种练法：tail 点词尾、line 放进句子、say 看中文说 */
export interface FormTry { day: number; at: number; ok: boolean; k: 'tail' | 'line' | 'say' }
export interface FormBox { /** 键是「词/形」：読む/te。最近 8 回，旧的在前 */ tries: Record<string, FormTry[]>; /** 键是形：te。头一回看讲解是哪天（dayNo） */ seen: Record<string, number> }

const KEEP = 8;
const empty = (): FormBox => ({ tries: {}, seen: {} });

/** 同一回（at、练法、对错都一样）只留一份，照 at 排，留最近 8 回 */
function lately(ts: FormTry[]): FormTry[] {
  const all = new Map<string, FormTry>();
  for (const t of ts) { const id = `${t.at}/${t.k}/${t.ok}`, was = all.get(id); all.set(id, was ? order(was, t, 0)[0] : t); }
  return [...all].sort(([x, a], [y, b]) => a.at - b.at || (x < y ? -1 : 1)).map(([, t]) => t).slice(-KEEP);
}
/** 接在 ts 后面的一回，at 至少比上一回晚一秒：一秒里答了两回、手机的钟往回拨了，先后都不乱 */
const after = (ts: FormTry[], at: number) => Math.max(at, (ts.at(-1)?.at ?? 0) + 1);

/* 检查存着的：坏的扔掉。不认识的字段、不认识的练法原样留着：以后的版本加的，退回这一版也不丢 */
const isTry = (x: unknown): x is FormTry => isObj(x) && isNum(x.day) && typeof x.ok === 'boolean' && typeof x.k === 'string' && !!x.k;
/** 这一天最早能是哪一秒：地球上最早到那天早上 4 点的地方。不看这台在哪个时区，几台设备补出来的才一样 */
const dawn = (day: number) => (day * 24 - 10) * 3600;
/** 没有 at 的（加 at 以前记的、手改的备份）：存着的先后就是真的先后，接在上一回后面一秒；头一个、换了天的，从那天一早算起，所以排在那天有 at 的前面 */
function list(x: unknown): FormTry[] | null {
  const ts: FormTry[] = [];
  for (const t of Array.isArray(x) ? x : []) if (isTry(t)) ts.push({ ...t, at: isNum(t.at) && t.at > 0 ? t.at : after(ts, dawn(t.day)) });
  return ts.length ? lately(ts) : null;
}
/** 检查一份（存着的、备份里的、别的设备来的）。不是一份记录，是 null */
export const fixForms = (x: unknown): FormBox | null => (isObj(x) ? { ...x, tries: each(x.tries, list), seen: each(x.seen, (d) => (isNum(d) ? d : null)) } : null);

/** 两台设备各练了几天的两份合成一份：练的几回并起来（lately），讲解算早的那天。交换 a、b 结果一样，谁也不丢，合过的再合一遍不变 */
export const joinForms = (a: FormBox, b: FormBox): FormBox => ({
  // 以后的版本加的，两边不一样就挑一个：只看内容，不看谁写在前面
  ...(both({ ...a }, { ...b }, (x: unknown, y: unknown) => order(x, y, 0)[0]) as unknown as FormBox),
  tries: both(a.tries, b.tries, (x, y) => lately([...x, ...y])), seen: both(a.seen, b.seen, Math.min),
});

export const { get: getForms, use: useForms, update: updateForms, clear: clearForms } = box('kiwari.forms', fixForms, empty);
/** 练了一回，马上写。id 是「词/形」：読む/te；day 是 dayNo；at 是秒，不写就是现在。传错了就当没练：存进去也是下次打开被扔掉的 */
export const addForm = (id: string, ok: boolean, k: FormTry['k'], day: number, at: number = Math.floor(Date.now() / 1000)): void => {
  if (!id || !isNum(at) || !isTry({ day, ok, k })) return;
  updateForms((b) => { const ts = Object.hasOwn(b.tries, id) ? b.tries[id] : []; return { ...b, tries: { ...b.tries, [id]: [...ts, { day, at: after(ts, at), ok, k }].slice(-KEEP) } }; });
};
/** 看了一种形的讲解：记头一回是哪天，看过的不改 */
export const sawForm = (form: string, day: number): void => { if (form && isNum(day)) updateForms((b) => (Object.hasOwn(b.seen, form) ? b : { ...b, seen: { ...b.seen, [form]: day } })); };
