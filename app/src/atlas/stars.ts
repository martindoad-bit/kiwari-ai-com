// 【系统：星级｜图鉴的规矩】得过的只升不降，另存在 store/awards.ts；改规矩要把 RULE 加一，先出方案。先读 docs/系统.md。
/**
 * 看学习记录，这个地方现在够几星。只算：不显示、不存、不出声；不读时间、不读存储，同一份记录进来，永远是同一个结果。
 * 只读记录，不改它，更不碰复习哪天再来。看了地图不算学过：这里只认听完的、答过的。
 *
 * 一星　来过：这个地方的对话，随便哪一段，完整听过一遍。所有地方都这么算。
 * 二星　隔天碰到没考过的问法，听得出对方要确认什么。看 TASKS 里那几个代表的问，个个都到才算（怎么叫到，见 look）。
 * 三星　换成没听过的话，选得对怎么回；只能听的事（机器、广播）选得对接下来怎么做。看 TASKS 里那几件事的「没听过的，试 5 句」过了没有。
 * 一级压一级：没来过的没有二星，二星没到的没有三星。
 *
 * 量不了的不装作到了，分两样写：
 *   na　量不了，所以没到、也到不了：没定规矩的地方（STARRED 以外）二星、三星都是；定了规矩的地方，哪个问的问法全考过了还没到，再没有没考过的可量，也是。
 *   unproven　待验证：量得了的都量了，done 说的是这些；另有一条量不了、没有量。现在只有袋子里「带袋子了吗」那一边（见 TASKS）。
 * 不按「这里的东西练完了几成」算：以后加了对话、加了问，老记录的星不能掉；短的地方也不能比长的升得快。所以一个地方只挑几件代表的事，写死在 TASKS 里。
 */
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { dayNo } from '../engine/day';
import type { Card, Learn, Tried } from '../types';

/**
 * 规矩的版本。下面任何一条变了就加一：挑哪几件事、要几次、什么叫隔天、什么叫没考过、哪些考法算数。
 * 得过的星是照哪一版给的，记在 store/awards.ts，旧的照留
 */
export const RULE = 1;
/** 每件事要到几次。先定最少的一次，用过一阵再调；调了 RULE 加一 */
const TIMES = 1;

/**
 * 二星看的一个问。
 * 平常的（n）：照 look 的规矩，哪种问法都行。n 是写这张表时它有几种问法（编号 0 到 n-1）：都考过了还没到，就量不了了；以后加的问法照样算。
 * 一对（a、b）：同一个问里，答「はい」意思不一样的两边，两边都得听得出，只会一边不算。哪句算哪边，用问法的编号写死，不读内容里 yes 写的字（那几个字以后会改）。
 *   a 照平常的规矩，只认这几种问法。
 *   b 只有一种问法、换不出没考过的那一边：能量的量——隔天、机器判、考的是「答はい还是いえ」、答对；「换一种没考过的问法」量不了，不硬算，标 unproven（待验证）。
 *     这一边有了第二种带录音的问法，就把它挪到平常的规矩里，RULE 加一
 */
export type Ask1 = { ask: string; n: number } | { ask: string; a: readonly number[]; b: readonly number[] };
export interface Plan { /** 二星：哪几个问 */ hear: readonly Ask1[]; /** 三星：哪几件事（小节的编号），看它的「没听过的，试 5 句」 */ pass: readonly string[] }
/**
 * 每个地方挑的几件代表的事。键是地方的号（scenes 的 no，跟 /scene/1 认的一样）。只写内容的编号，不靠内容里别的字段；编号不改，这张表就不用动。
 * 这一轮只验证便利店一家。件数不跟着内容多少走。
 */
export const TASKS: Readonly<Record<string, Plan>> = {
  '1': {
    hear: [
      // 袋子：结账头一句就问，躲不掉。同是问袋子，一边问的是要不要店里的，一边问的是自己带没带，听到「袋」就答はい，蒙对一边不算听懂，所以两边都要。
      // a 要不要店里的袋子：答はい是要的 0 袋はご利用ですか 1 袋いりますか 2 レジ袋はご利用になりますか 3 袋、お付けしますか 5 有料になりますけど、お付けしますか；
      //   答はい是不要的 4 袋よろしいですか 8 そのままで大丈夫ですか 10 シールでよろしいですか；光答はい不行的 7 袋は？ 9 一枚5円ですけど、どうしますか
      // b 自己带袋子了吗：6 エコバッグはお持ちですか。带录音的问法只有这一句（对话里另有「袋はお持ちですか」「マイバッグ、お持ちですか」，可那是原句，只能自己点懂没懂，机器判不了）
      { ask: '1.1-Q1', a: [0, 1, 2, 3, 5, 4, 8, 10, 7, 9], b: [6] },
      // 积分卡：袋子后面紧跟着问，几乎每次结账都有；说法最杂（カード、アプリ、会員），最考换一种还听不听得出
      { ask: '1.1-Q2', n: 10 },
      // 加热：买便当、饭团才问，是便利店才有的事；不答，店员就拿着便当等你
      { ask: '1.2-Q1', n: 10 },
    ],
    // 结账：进便利店一定要过的一关，店员连着问，要你开口。它的题是没听过的话，选怎么回
    // 自助收银：只能听、回不了嘴的那一种，机器说完你得照着做。它的题是选接下来怎么做
    pass: ['1.1', '1.3'],
  },
};
/** 已经定了星级规矩的地方。别的地方只有「来过／没来过」 */
export const STARRED: readonly string[] = Object.keys(TASKS);

/** 一对里的一边。id 是这一边打头的那句问法（1.1-Q1/0、1.1-Q1/6） */
export interface Part { id: string; done: boolean; /** 这一边的问法全考过了还没到：量不了了 */ na?: true; /** 待验证：done 只说量得了的那些；这一边只有一句，「换一种没考过的问法」没有量 */ unproven?: true }
/** 一件代表的事到了没有。id 是「问」（1.1-Q1）或小节（1.3）的编号。na、unproven 同 Step。parts：一对里的两边，两边都到这件事才到 */
export interface Task { id: string; done: boolean; na?: true; unproven?: true; parts?: Part[] }
export interface Step {
  lv: 1 | 2 | 3;
  /** 这一级到了。前面的级都到了才算 */
  done: boolean;
  /** 这一级在这个地方量不了：没到，也到不了。只跟着 done 是 false 出现 */
  na?: true;
  /** 待验证：这一级里有一条量不了、没有量的，done 说的是量得了的那些。到没到都带着，是规矩自己的缺口，不是他的记录的事 */
  unproven?: true;
  /** 给页面和文案用的进度：这一级看的是哪几件代表的事，各自到了没有。各算各的，不管前面的级 */
  tasks: Task[];
}
export interface Stars {
  /** 来过没有：雾散不散。所有地方都算 */
  been: boolean;
  /** 照现在的记录够几星（不含以前得过的）。不在 STARRED 里的地方最多到 1 */
  lv: 0 | 1 | 2 | 3;
  /** 一星、二星、三星，总是三条 */
  steps: Step[];
}

/* ---------- 记录是别的系统写的，旧的、缺字段的都可能有：一样一样看过再用 ---------- */
type Obj = Record<string, unknown>;
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const obj = (x: unknown): Obj => (typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Obj) : {});
const has = (o: Obj, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);

/* ---------- 一星：来过 ---------- */
/** 这段对话摆在哪个地方。长对话照它自己写的，短的照它那件事的 */
const sceneOf = (clip: string): number | undefined => (/\.L\d+$/.test(clip) ? LONGS.find((l) => l.id === clip)?.scene : UNITS[unitOf(clip)]?.scene);
/** 完整听过这个地方的哪怕一段。只看 heard：点「会了」、收藏、看原文、练一练都不算来过 */
const beenAt = (learn: Learn, no: number): boolean => Object.entries(obj(obj(learn).clips)).some(([id, c]) => { const n = obj(c).heard; return isNum(n) && n > 0 && sceneOf(id) === no; });

/* ---------- 二星：隔天、没考过的问法、听得出 ---------- */
/** 说得上「听出他要确认什么」的考法：他在说什么 ／ 答はい还是いえ ／ 该怎么回。考数字的不算，那是听数 */
const MEANS: ReadonlySet<unknown> = new Set(['intent', 'yes', 'reply']);
/**
 * 这一次放的是这一问的第几种问法。认不出的是 null：放的是对话里的原句又对不上哪种问法、旧记录没写。
 * 写法跟 review/cards.ts 的 placeOf 一样：at 写着「1.1-Q1/3」就是它，没写就看 v
 */
function wayOf(ask: string, t: Obj): number | null {
  const at = typeof t.at === 'string' ? /^(.+-Q\d+)\/(\d+)$/.exec(t.at) : null;
  if (at) return at[1] === ask ? Number(at[2]) : null;
  return isNum(t.v) && Number.isInteger(t.v) && t.v >= 0 ? t.v : null;
}
interface Seen { /** 照平常的规矩算数的那几次，各是第几种问法 */ fresh: number[]; /** 考「答はい还是いえ」算数的那几次 */ yes: number[]; /** 考过的问法 */ met: Set<number> }
/**
 * 一个问练过的每一次，照先后看一遍。只看这一问自己那张卡（q:1.1-Q1）：练一练、复习、试 5 句里答的都记在这儿。
 * 看不到的两处：他自己收藏了这一问的哪句话，复习时记在收藏的那张卡上，这里认不出是哪一问，不看；每张卡只留最近四十次（review/cards.ts 的 trim），更早的没有了。
 * 多半是少算；只有一样会多算：在那两处考过的问法，这里当它没考过。
 *
 * 一次要算数，先得：机器判的（how 是 pick；自己点「听懂了」的不算）、答对了、不是慢着听的、日子比头一回碰这一问的那天晚。
 * 头一回碰：这张卡进来的那天（头一回练，或者听的时候按了「没听懂」）。记录里没有「第一次完整听是哪天」（clips 里的 at 是最近一次），所以隔天从这儿起算。
 *
 * fresh 平常的规矩，再加三条：
 *   考的是 MEANS 里的一种；
 *   放的那种问法以前没考过（V16 里练过的也算考过）——同一句隔天再对，可能是记住了录音和选项，不算；
 *   是那天这一问头一回考——当天先错了、看过答案再补对的，不算。
 * yes 一对里只有一句的那边用：考的是「答はい还是いえ」（考「他在说什么」分不出两边：两边选的都是「问袋子」），是那天这一句头一回考。
 *   不要求没考过：只有一句，换不出。所以这一边是待验证的——同一句隔天再对，分不清是听懂了还是记住了。
 */
function look(learn: Learn, ask: string): Seen {
  const L = obj(learn), c = obj(has(obj(L.cards), `q:${ask}`)) as Partial<Card>, tried: Obj[] = (Array.isArray(c.tried) ? c.tried : []).map(obj);
  const start = Math.min(isNum(c.at) ? dayNo(c.at) : Infinity, ...tried.flatMap((t) => (isNum(t.day) ? [t.day] : [])));
  const met = new Set(Object.keys(obj(L.asks)).flatMap((k) => { const v = k.startsWith(`${ask}/`) ? k.slice(ask.length + 1) : ''; return /^\d+$/.test(v) ? [Number(v)] : []; }));
  const fresh: number[] = [], yes: number[] = [], days = new Set<number>(), said = new Set<string>();
  for (const t of tried as (Obj & Partial<Tried>)[]) {
    const v = wayOf(ask, t), day = t.day; if (!isNum(day)) { if (v !== null) met.add(v); continue; }
    const first = !days.has(day), firstSaid = !said.has(`${day}/${v}`); days.add(day); said.add(`${day}/${v}`);
    const good = v !== null && day > start && t.ok === true && t.how === 'pick' && t.pace !== 'slow';
    if (good && first && MEANS.has(t.kind) && !met.has(v)) fresh.push(v);
    if (good && firstSaid && t.kind === 'yes') yes.push(v);
    if (v !== null) met.add(v);
  }
  return { fresh, yes, met };
}
const enough = (xs: number[], only?: readonly number[]) => (only ? xs.filter((v) => only.includes(v)) : xs).length >= TIMES;
function hearOf(learn: Learn, x: Ask1): Task {
  const { fresh, yes, met } = look(learn, x.ask), stuck = (done: boolean, ways: readonly number[]): { na?: true } => (!done && ways.every((v) => met.has(v)) ? { na: true } : {});
  if ('n' in x) { const done = enough(fresh); return { id: x.ask, done, ...stuck(done, Array.from({ length: x.n }, (_, v) => v)) }; }
  const a = enough(fresh, x.a), b = enough(yes, x.b), na = stuck(a, x.a);
  return { id: x.ask, done: a && b, ...na, unproven: true, parts: [{ id: `${x.ask}/${x.a[0]}`, done: a, ...na }, { id: `${x.ask}/${x.b[0]}`, done: b, unproven: true }] };
}

/* ---------- 三星：没听过的话 ---------- */
/**
 * 这件事的「没听过的，试 5 句」过了（learn.done，pages/Try.tsx 记的，过了不收回）：题是哪段对话里都没有的话，只放一遍，原速，机器判，5 句对 4 句。
 * 要开口的事，题是选怎么回；只能听的事，题是选接下来怎么做。「换你说」「接话」是他自己点的，机器量不了，这里不认
 */
const passOf = (learn: Learn, unit: string): Task => ({ id: unit, done: isNum(has(obj(obj(learn).done), unit)) });

/** 这个地方现在够几星。place 是地方的号（'1'），不认识的号当没来过 */
export function starsOf(learn: Learn, place: string): Stars {
  const no = SCENES.find((s) => String(s.no) === place)?.no, been = no !== undefined && beenAt(learn, no), plan = no !== undefined && Object.hasOwn(TASKS, place) ? TASKS[place] : null;
  const one: Step = { lv: 1, done: been, tasks: [] };
  if (!plan) return { been, lv: been ? 1 : 0, steps: [one, { lv: 2, done: false, na: true, tasks: [] }, { lv: 3, done: false, na: true, tasks: [] }] };
  const hear = plan.hear.map((x) => hearOf(learn, x)), pass = plan.pass.map((u) => passOf(learn, u));
  const two = been && hear.every((t) => t.done), three = two && pass.every((t) => t.done);
  const flags = { ...(hear.some((t) => t.na) ? { na: true as const } : {}), ...(hear.some((t) => t.unproven) ? { unproven: true as const } : {}) };
  return { been, lv: three ? 3 : two ? 2 : been ? 1 : 0, steps: [one, { lv: 2, done: two, ...flags, tasks: hear }, { lv: 3, done: three, tasks: pass }] };
}
