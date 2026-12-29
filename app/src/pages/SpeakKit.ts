/**
 * 口语几页要算的：没听懂记在哪，对方是谁，话题摆哪个在最上面，词换进去成什么样，连起来说给多少秒。纯函数，测试在 SpeakKit.test.ts。
 * 「听后回答」一轮出哪八句在 steps/reply.ts，这里不管。
 */
import { UNITS } from '../content';
import type { Saying, Topic } from '../course';
import { common } from '../copy';
import type { Step } from '../grade';
import type { Reply } from '../steps/reply';
import { beats } from '../steps/reply-steps';
import { spread } from '../steps/walk';
import type { Unit } from '../types';
import { readingOf, rubyParts } from '../ui/text';
import eg from './SpeakEg.json';

/* ---------- 听后回答 ---------- */
/** 一轮里的一句。who：对方是谁 */
export interface Turn extends Reply { who?: string }
/**
 * 一轮八句的先后：同一个地方的挨着，里头同一件事的也挨着，不然一句一个地方，每句都要重新想自己在哪儿。哪个地方先，照挑出来的先后，所以上次没说出来的还在最前；同一问的两句，隔得开就隔开。
 * 只排先后，出哪八句在 steps/reply.ts
 */
export function byPlace<T extends Pick<Reply, 'unit' | 'key'>>(xs: T[]): T[] {
  const heaps = (ys: T[], id: (x: T) => unknown) => [...new Set(ys.map(id))].map((k) => ys.filter((y) => id(y) === k));
  return heaps(xs, (x) => UNITS[x.unit].scene).flatMap((ys) => spread(heaps(ys, (y) => y.unit).flat(), (y) => y.key.split('/')[0]));
}
/** 对方那句的编号拆开：问法「1.1-Q1/3」是哪一问的第几种，对话里的「5.3-07/2」是哪段的第几句 */
export function fromOf(from: string): { ask: string; v: number } | { clip: string; line: number } {
  const i = from.lastIndexOf('/'), id = from.slice(0, i), n = Number(from.slice(i + 1)); return /-Q\d+$/.test(id) ? { ask: id, v: n } : { clip: id, line: n };
}
/** 对方是谁：店员、同事。对话里的一句，照那一句；一种问法，照场合的那段对话，里头对方不止一个人的说不准，不写 */
export function speakerOf(unit: Pick<Unit, 'clips'>, x: Pick<Reply, 'from' | 'at'>): string | undefined {
  const f = fromOf(x.from), clip = (id: string | undefined) => unit.clips.find((c) => c.id === id); if ('clip' in f) return clip(f.clip)?.lines[f.line]?.speaker;
  const xs = new Set(clip(x.at)?.lines.flatMap((l) => (l.isMe ? [] : [l.speaker]))); return xs.size === 1 ? [...xs][0] : undefined;
}
/**
 * 拨难度时，每一档给他看、给他听的一句：对方会说多长。从「听后回答」的表里挑的真题，不用难度的 EG：那五句照听的挑，口语的档两头合着算，对方那句常常短得多。
 * 照那一档的平均样子挑（2026-12 量过 1919 组）：对方那句的中位数，五档是 12、15、21、36、46 拍，他答的是 7、12、16、16、18 拍；挑的五句是 11、15、22、38、48，答 7、12、17、15、17。
 * 另外要不写场合也看得懂。换句子改 SpeakEg.json（at 是哪件事的哪一句），测试会查它在不在表里、是不是在那一档的中间一半
 */
export const LIKE = Object.fromEntries(eg.map(({ step, ...x }) => [step, x])) as Record<Step, Saying & { at: string }>;
/** 场合先摆出来，他看完了对方才开口：给几秒。一秒看十来个字，最多两秒多，等久了像坏了 */
export const lookSecs = (scene: string): number => Math.min(2.4, 0.5 + scene.length / 14);

/* ---------- 聊一个话题：摆哪个在最上面 ---------- */
/** 说的在几档，从哪一等的话题聊起。话题只分三等 */
const lvFor = (step: Step): Topic['lv'] => Math.min(3, Math.max(1, step - 1)) as Topic['lv'];
/** 聊到一半的先，最近的那个；再是没聊过的，从他那一档配得上的起，由易到难；都聊过了，最久没聊的。said：哪天说过；on：聊到一半的，哪天 */
export function nextTopic<T extends Pick<Topic, 'id' | 'lv'>>(xs: T[], said: Record<string, number>, on: Record<string, number>, step: Step): T | undefined {
  const half = xs.filter((x) => on[x.id] !== undefined).sort((a, b) => on[b.id] - on[a.id])[0], left = xs.filter((x) => said[x.id] === undefined);
  return half ?? left.find((x) => x.lv >= lvFor(step)) ?? left[0] ?? [...xs].sort((a, b) => said[a.id] - said[b.id])[0];
}
/** 最近说过的那个 */
export const lastTopic = <T extends Pick<Topic, 'id'>>(xs: T[], said: Record<string, number>): T | undefined => xs.filter((x) => said[x.id] !== undefined).sort((a, b) => said[b.id] - said[a.id])[0];

/* ---------- 换成他自己的说法 ---------- */
/** 一轮里他用哪一句：swap 示范里的词换成第几个；alt 用第几种别的答法。都没有，就是示范原样 */
export interface Pick1 { swap?: number; alt?: number }
/** 第几轮 → 他用哪一句 */
export type Picks = Record<number, Pick1>;
/** 示范里的一句，在能换的那个词两头切开。标读音的写法跟着切；切口落在一块读音中间的（换的只是半个词），这一句不给换：null */
export function cutAt(p: Pick<Saying, 'ja' | 'ruby'>, from: string): [string, string, string] | null {
  const s = p.ja.indexOf(from), e = s + from.length; if (!from || s < 0) return null;
  const out: [string, string, string] = ['', '', '']; let n = 0;
  for (const x of rubyParts(p.ruby ?? p.ja)) {
    if (typeof x !== 'string') { const to = n + x[0].length, k = to <= s ? 0 : n >= e ? 2 : n >= s && to <= e ? 1 : null; if (k === null) return null; out[k] += `{${x[0]}|${x[1]}}`; n = to; continue; }
    // 换行点不占字。正好在词两头的，留在外面：词换掉了，断开的地方还在
    for (const c of x) if (c === '\u200b') out[n <= s ? 0 : n < e ? 1 : 2] += c; else { out[n < s ? 0 : n < e ? 1 : 2] += c; n++; }
  }
  return out;
}
/** 换进去一个词。拼出来的没有录音，由手机念；整句的中文对不上了，不给，只给这个词的 */
export function putIn(p: Saying, from: string, to: Saying): Saying {
  const cut = cutAt(p, from); if (!cut) return p;
  const ruby = cut[0] + (to.ruby ?? to.ja) + cut[2]; return { ja: p.ja.replace(from, () => to.ja), zh: '', kana: readingOf(ruby), ruby };
}
/** 第 i 轮能换的那个词。切不开的不给换 */
export const swapIn = (t: Topic, i: number) => { const s = t.swaps.find((x) => x.at === i); return s && cutAt(t.turns[i].me, s.from) ? s : undefined; };
/** 他这一轮说的是哪一句。存着的对不上了（内容改过），用示范 */
export function mineOf(t: Topic, i: number, { swap, alt }: Pick1 = {}): Saying {
  const { me, alt: also } = t.turns[i], s = swapIn(t, i), to = swap === undefined ? undefined : s?.to[swap]; return (alt === undefined ? undefined : also[alt]) ?? (s && to ? putIn(me, s.from, to) : me);
}

/* ---------- 连起来说 ---------- */
/**
 * 每一轮换的词，在连起来的那一段里也跟着换。那一段是另外写的，换进去以后每一段都连着念过（2026-12，九十来种）；念着不通的写在这里，不跟着换，示范留原样：
 * 包、手表、大大的伞「放进包里」；在家打游戏、做菜「很晚才回家」；昨天吃了寿司「不过今天想吃寿司」；夏天、秋天、冬天「又暖和，花也好看」；讲的是包，后面说的是鞋；「给车站问了车站的人」。
 * 加了话题、改了示范要回来念：SpeakKit.test.ts 会报是哪个话题。写法：哪个话题/第几轮:第几个换法
 */
const APART = new Set('bought/0:0 bought/0:2 bought/2:1 hobby/0:0 hobby/0:1 dinner/0:2 season/0:0 season/0:1 season/0:2 shop-or-online/1:1 left-behind/1:0 left-behind/1:1'.split(' '));
/** 示范的一段，一句一项。to 是跟着他换了的那个词 */
export function wholeOf(t: Topic, picks: Picks): { p: Saying; to?: Saying }[] {
  const out: { p: Saying; to?: Saying }[] = t.whole.map((p) => ({ p }));
  for (const s of t.swaps) {
    const k = picks[s.at]?.alt === undefined ? picks[s.at]?.swap : undefined, to = k === undefined ? undefined : s.to[k]; if (!to || APART.has(`${t.id}/${s.at}:${k}`)) continue;
    const i = out.findIndex((x) => !x.to && cutAt(x.p, s.from)); if (i >= 0) out[i] = { p: putIn(out[i].p, s.from, to), to };
  }
  return out;
}
/** 刚学着说的人，一秒说几拍。平常说话一秒七八拍；边想边说，一半还不到 */
const RATE = 2.6;
/** 第 pass 遍给多少秒：每遍是上一遍的四分之三，照 4/3/2 练法（同一段话说三遍，四分钟、三分钟、两分钟），只练到顺，第三遍以后不再短 */
export const secsOf = (whole: Pick<Saying, 'kana'>[], pass: number): number => Math.round(Math.max(10, whole.reduce((n, p) => n + beats(p.kana), 0) / RATE + whole.length) * 0.75 ** (Math.min(3, Math.max(1, pass)) - 1));
/** 0:24 */
export const clock = (secs: number): string => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
/** 写「今天说过」要有凭据：录过音，或者从点开始到说完，够把这一段说出来的。给的时间的三分之一，照平常说话的快慢刚好说得完 */
export const spoke = (secs: number, given: number): boolean => secs >= given / 3;

/** 哪天说过的：今天、昨天、3 天前，再早写日期。day、today 都是第几天 */
export function dayOf(day: number, today: number): string {
  const n = today - day, d = new Date(day * 86400000), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, x = d.getUTCDate();
  return n <= 0 ? common.day.today : n === 1 ? common.day.yesterday : n <= 7 ? common.day.ago(n) : y === new Date(today * 86400000).getUTCFullYear() ? common.day.date(m, x) : common.day.dateYear(y, m, x);
}
