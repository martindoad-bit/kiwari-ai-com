// 【系统：记忆曲线】把 V18 课程里学过的词搬进「单词」。先读 docs/系统.md。
/**
 * 从 kiwari.base（store/base.ts）到 kiwari.mem 的 `w:` 那些。kiwari.base 只读，不改不删。
 * 怎么认得搬过了：不另外记，看那个词在新的里头记到了哪天，只补那天以后的。所以叫几次都一样，两个标签页一起开也一样；
 * 退回 V18 又学了几天再回来、还原了 V18 的备份、从另一台设备同步过来，缺的也补得上。要是只记一个「搬过了」，这几样就丢了。
 * 词库里拿掉了的不搬：考不了，搬过来只会把数撑大。它在 kiwari.base 里还是原样，哪天又放回词库，照样搬得过来。
 */
import { dayNo } from '../engine/day';
import { getBase, updateMem, type Base, type Mem, type MemBox, type WordMark } from '../store';
import { gone, replay, SINCE, urgent } from './index';

/** 说过「认识」的，隔几天考 */
const KNOWN = 21;
/** 一天先来几个；最多往后推几天，推不下就每天多来几个 */
const DAILY = 10, SPAN = 14;
const NONE: Mem = { s: 0, d: 0, due: 0, last: 0, from: 0, n: 0, tries: [] };

/** 筛的时候说认识：没考过，先当记得住 21 天。已经排得更远的不拉回来 */
const known = (m: Mem | undefined, day: number): Mem => ({ ...NONE, ...m, s: Math.max(m?.s ?? 0, KNOWN), d: m?.d || 1, due: Math.max(m?.due ?? 0, day + KNOWN), last: day, from: m?.from || day, easy: true });
/** 小节里学过，还没考过：第二天来，头一回答的分说了算 */
const taught = (day: number): Mem => ({ ...NONE, due: day + 1, last: day, from: day });

/** 以前的一件事：哪天，记下来以后变成什么样 */
interface Act { day: number; go: (m: Mem | undefined, day: number) => Mem | undefined }
/** 一个词以前的事，照日子重放。had 是新的里头已经有的：只补它后来的。没有要搬的，给回 had */
function carry(w: WordMark, had: Mem | undefined, today: number): Mem | undefined {
  const s = w.sift, acts: Act[] = [
    // 同一天听和说都答过，只认听的：那是机器判的
    ...[...(w.ear?.tried ?? []), ...(w.say?.tried ?? [])].map((t): Act => ({ day: Math.floor(t.day), go: (m, day) => replay(m, t.ok ? 3 : 1, day) })),
    // 说「不认识」的：学过的算答错一回；没学过的还是新词，不搬
    ...(s ? [{ day: Math.floor(s.day), go: (m, day) => (s.yes ? known(m, day) : m && replay(m, 1, day)) } satisfies Act] : []),
  ];
  const play = (xs: Act[], from: Mem | undefined) => xs.sort((a, b) => a.day - b.day).reduce((m, a) => a.go(m, a.day), from);
  if (had) return play(acts.filter((a) => a.day > had.last && a.day <= today), had);
  /** 手机没对好时间记下的，当昨天的 */
  const real = (d: number) => (d >= SINCE && d <= today ? d : today - 1);
  let m = play(acts.map((a) => ({ ...a, day: real(a.day) })), undefined);
  if (!m && (w.ear || w.say)) m = taught(real(Math.min(Math.floor((w.ear ?? w.say)!.due) - 1, today)));
  return w.off ? { ...NONE, ...m, off: true } : m;
}
interface One { id: string; m: Mem; at: number }
/** 一天 most 个，到了日子的里头最该复习的先（跟 due 的先后一样），排不下的第二天接着排。有推得太久的，给回 null。load 是那天已经有几个 */
function lay(xs: One[], load: Map<number, number>, most: number, today: number): [string, Mem][] | null {
  const out: [string, Mem][] = [], wait: One[] = []; let i = 0;
  for (let day = today; i < xs.length || wait.length; day++) {
    while (i < xs.length && xs[i].at <= day) wait.push(xs[i++]);
    const now = new Map(wait.map((x) => [x, urgent(x.m, day)])); wait.sort((a, b) => now.get(b)! - now.get(a)! || (a.id < b.id ? -1 : 1));
    for (const { id, m, at } of wait.splice(0, Math.max(0, most - (load.get(day) ?? 0)))) { if (day - at >= SPAN) return null; out.push([id, day === at ? m : { ...m, due: day }]); }
  }
  return out;
}
/** 别堆在一天：停了很久、一百个都到了日子的，摊到往后十来天；一口气点了两百个「认识」的，也不会 21 天后一起来 */
function spread(got: [string, Mem][], box: MemBox, today: number): [string, Mem][] {
  const mine = new Set(got.map(([id]) => id)), load = new Map<number, number>(), at = (m: Mem) => Math.max(m.due, today);
  for (const [id, m] of Object.entries(box.items)) if (!m.off && !mine.has(id) && !gone(id)) load.set(at(m), (load.get(at(m)) ?? 0) + 1);
  const xs = got.filter(([, m]) => !m.off).map(([id, m]): One => ({ id, m, at: at(m) })).sort((a, b) => a.at - b.at);
  let laid: [string, Mem][] | null = null; for (let most = DAILY; !(laid = lay(xs, load, most, today)); most = Math.ceil(most * 1.2)); return [...got.filter(([, m]) => m.off), ...laid];
}
/** 搬。纯函数；没有要搬的，给回原来那份。手机没对好时间的这回先不搬，下次打开再说 */
export function moveWords(base: Base, box: MemBox, today: number): MemBox {
  if (today < SINCE) return box;
  const got = Object.entries(base.words).flatMap(([id, w]): [string, Mem][] => { const key = `w:${id}`; if (gone(key)) return []; const had = box.items[key], m = carry(w, had, today); return m && m !== had ? [[key, m]] : []; });
  return got.length ? { ...box, items: { ...box.items, ...Object.fromEntries(spread(got, box, today)) } } : box;
}
/** 外壳启动的时候叫一次。还原了备份、同步过来以后也可以再叫：没有要搬的，什么都不写 */
export const moveOnce = (): void => updateMem((b) => moveWords(getBase(), b, dayNo(Date.now())));
