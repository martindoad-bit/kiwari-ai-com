// 【系统：记忆｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 词的复习：哪天再来，一轮出哪些，什么算听得出、说得出。跟句子的复习（cards.ts）分开排（docs/裁决.md 121），规矩在 docs/底子与开口.md「词的复习」。
 * 全是纯函数，不碰存取：页面用 updateBase((b) => answerWord(b, …)) 记下来。
 * 学课、挑词、答词都记下是几点做的（Base.at）：再答一遍，学到哪不变，几点还是要记。口语里的（answerSay、saidTopic）不算课程，不记；没变的给回原来那份。
 * 存着的只有事实和日子；「筛过的什么时候来」「该不该考说」都是当场算的。
 */
import type { CourseHead, CourseWord, Lesson } from '../course';
import { dayNo } from '../engine/day';
import type { Base, Lane, WordMark } from '../store/base';
import { SINCE } from './cards';

/** 词汇复习一轮最多几个：三分钟上下。为什么是四十，看下面 CAP */
export const ROUND = 40;
/** 过了第几关隔几天再来。最后一个是抽查，一直是它。现在跟句子的一样，可是各写各的：词改快慢，不牵着句子 */
const WAIT = [1, 3, 7, 21, 60], TOP = WAIT.length - 1;
/** 筛的时候说认识的，当它过到了这一关：21 天后抽查 */
const CHECK = 3;
/** 三个不同的日子头一回都对；一条线留最近几回（store/base.ts 也只留这么多） */
const DAYS = 3, KEEP = 12;

/* ---------- 一条线怎么走 ---------- */
const lastOf = (l: Lane | undefined) => l?.tried.at(-1);
/** 手机的时间调快过，那几天记的都在以后：按现在的日子怎么也到不了那么远。当它今天就到了，不然要等到真过了那天。手机没对好时间（回到 1970 年）的，不照它改 */
function sane(l: Lane, today: number): Lane {
  if (today < SINCE || (l.due <= today + WAIT[Math.min(TOP, l.step)] + 1 && (lastOf(l)?.day ?? 0) <= today + 1)) return l;
  return { ...l, due: today, tried: l.tried.map((t) => (t.day < today ? t : { ...t, day: today - 1 })) };
}
/**
 * 答了一回。一天只认头一回：再答，还是原来那条。没过退一步，明天来；过了照 1、3、7、21、60 天往后。
 * 三样跟句子的复习一样：上次没过、这次过了，先站稳，不马上往前；晚来了照真的隔了几天算；没到日子自己多练的，对了不往后推。
 * 头一回就隔了很久的，还是只算过了一关：三选一，可能是蒙的
 */
function step(l: Lane, ok: boolean, today: number): Lane {
  const last = lastOf(l), at = Math.min(TOP, l.step), tried = [...l.tried, { day: today, ok }].slice(-KEEP); if (last && last.day >= today) return l;
  if (!ok) return { ...l, step: Math.max(0, at - 1), due: today + 1, tried };
  const gone = last ? today - last.day : 0; if (today < l.due && gone < (WAIT[at] * 2) / 3) return { ...l, tried };
  const to = Math.min(TOP, Math.max(last && !last.ok ? Math.max(1, at) : at + 1, WAIT.filter((d) => d <= gone).length));
  return { ...l, step: to, due: today + WAIT[to], tried };
}
const fresh = (due: number): Lane => ({ step: 0, due, tried: [] });

/* ---------- 一个词现在怎么样 ---------- */
/** 听的那条。还没听过的，照筛的时候说的算：认识的 21 天后抽查；不认识的明天就来——第一层的要等小节教过，这里先不给 */
const earOf = (m: WordMark | undefined, layer: 1 | 2): Lane | undefined => m?.ear ?? (!m?.sift ? undefined : m.sift.yes ? { ...fresh(m.sift.day + WAIT[CHECK]), step: CHECK } : layer === 2 ? fresh(m.sift.day + 1) : undefined);
/** 要考说的：第 ①②④⑤ 组。第 ③ 组是店员和窗口的话，听懂就行 */
const spoken = (w: CourseWord) => w.layer === 1 && w.g !== 3 && !w.ear;
/** 说过认识，后来也没听错过 */
const known = (m: WordMark | undefined): boolean => { const s = m?.sift; return !!s?.yes && !m!.ear?.tried.some((t) => !t.ok && t.day > s.day); };
/** 听过了一关：头一回听对是哪天 */
const heard = (m: WordMark): number | undefined => (m.ear && m.ear.step > 0 ? m.ear.tried.find((t) => t.ok)?.day : undefined);
/** 说的那条。听过了一关，隔天才开始：刚听见的，说得出不算。说认识的只免听，说的隔天就排上：听得出，不等于说得出 */
function sayOf(m: WordMark, w: CourseWord): Lane | undefined {
  if (!spoken(w)) return undefined; if (m.say) return m.say;
  const day = heard(m) ?? (known(m) ? m.sift!.day : undefined); return day === undefined ? undefined : fresh(day + 1);
}
/** 最近三个日子头一回都对。错一回就从头数：表上写着「听得出」，得是真的 */
const sure = (l: Lane | undefined) => !!l && l.tried.length >= DAYS && l.tried.slice(-DAYS).every((t) => t.ok);
/** 词表上写什么：听得出、说得出；known 是划掉的，小节里不出 */
export const wordState = (b: Base, w: CourseWord): { ear: boolean; say: boolean; known: boolean } => { const m = b.words[w.id]; return { ear: sure(m?.ear), say: spoken(w) && sure(m?.say), known: known(m) }; };

/* ---------- 记下来 ---------- */
const put = (b: Base, id: string, m: WordMark): Base => ({ ...b, words: { ...b.words, [id]: m } });
/** 刚在课程里做了事：记下几点 */
const touch = (b: Base, now: number): Base => ({ ...b, at: now });
/** 筛：认识 ／ 不认识。已经在复习里的，说认识就不天天来了，21 天后抽查；改口说不认识，明天来 */
export function sift(b: Base, id: string, yes: boolean, now: number): Base {
  const today = dayNo(now), m = b.words[id]; if (m?.sift?.yes === yes && m.sift.day === today) return touch(b, now);
  const l = m?.ear && sane(m.ear, today), ear = l && (yes ? { ...l, step: Math.max(l.step, CHECK), due: Math.max(l.due, today + WAIT[CHECK]) } : { ...l, step: 0, due: Math.min(l.due, today + 1) });
  return touch(put(b, id, { ...m, sift: { yes, day: today }, ...(ear ? { ear } : {}) }), now);
}
/** 答了一回：听的（机器判）、说的（自己判）。改主意的，离开那一张再记：一天只认头一回 */
export function answerWord(b: Base, id: string, lane: 'ear' | 'say', ok: boolean, now: number): Base {
  const today = dayNo(now), m = b.words[id] ?? {}, had = lane === 'ear' ? earOf(m, 2) : m.say, was = had ? sane(had, today) : fresh(today), to = step(was, ok, today); if (to === was) return touch(b, now);
  // 说认识的，抽查听错了：没真学过，从头一关走
  const s = m.sift, slip = !ok && lane === 'ear' && !!s?.yes && !was.tried.some((t) => t.day > s.day); return touch(put(b, id, { ...m, [lane]: slip ? { ...to, step: 0 } : to }), now);
}
/** 小节的「换着说」，'1-03/2'（哪一节/第几句，从 0 数）。头一回是在小节里，刚教完，对不对都是明天再来 */
export function answerSay(b: Base, key: string, ok: boolean, now: number): Base {
  const today = dayNo(now), had = b.says[key], was = had && sane(had, today), to = was ? step(was, ok, today) : { ...fresh(today + 1), tried: [{ day: today, ok }] }; return to === was ? b : { ...b, says: { ...b.says, [key]: to } };
}
/** 「连说三句」的一个话题，说过了：记最近一回是哪天。一天说几遍都是一样的 */
export function saidTopic(b: Base, id: string, now: number): Base { const today = dayNo(now); return b.topics[id] === today ? b : { ...b, topics: { ...b.topics, [id]: today } }; }
/** 在学这一节：每翻一张叫一次也行。学完过的又点进来是重学，不算学到一半（store/base.ts 合两份的时候也这么认），原来学到一半的那节还留着 */
export const startLesson = (b: Base, id: string, now: number): Base => touch(b.lessons[id] === undefined ? { ...b, on: { lesson: id, at: now } } : b, now);
/** 学完一节：这一节的词明天进复习。划掉的不进，已经在复习里的不动。学到一半的就是它，不再记着 */
export function finishLesson(was: Base, lesson: Pick<Lesson, 'id' | 'words'>, now: number): Base {
  const { on, ...rest } = was, b = touch(on && on.lesson !== lesson.id ? was : rest, now);
  const today = dayNo(now), more = lesson.words.filter((id) => !b.words[id]?.ear && !known(b.words[id])), did = b.lessons[lesson.id] !== undefined; if (did && !more.length) return b;
  return { ...b, lessons: did ? b.lessons : { ...b.lessons, [lesson.id]: today }, words: { ...b.words, ...Object.fromEntries(more.map((id) => [id, { ...b.words[id], ear: fresh(today + 1) }])) } };
}
/** 不再复习 ／ 放回来 */
export function muteWord(b: Base, id: string, on = true): Base { const { off, ...m } = b.words[id] ?? {}; return !!off === on ? b : put(b, id, on ? { ...m, off: true } : m); }
/** 接下来学哪一节：照先后，头一节没学过的。跳着学后面的随他，这里还是回到前面。都学完了是 null */
export const nextLesson = (b: Base, head: CourseHead): string | null => head.lessons.find((l) => b.lessons[l.id] === undefined)?.id ?? null;

/* ---------- 一轮出哪些 ---------- */
/** 一张。答了用 answerWord。只有词，小节的整句看 saysDue */
export interface Due { id: string; lane: 'ear' | 'say' }
/** 上次没过的 ／ 头一回听的 ／ 头一回说的 ／ 抽查 ／ 该来的 */
const KINDS = ['miss', 'new', 'voice', 'check', 'old'] as const;
type Kind = (typeof KINDS)[number];
interface One { x: Due; kind: Kind; due: number; /** 上次答是哪天，没答过是 0 */ last: number; /** 晚了几天，跟该隔的比：越大越急 */ late: number; /** 第二层的词：用小节剩下的位子 */ far: boolean; /** 第二层的，没有小节教过，又是头一回来 */ raw: boolean; /** 说认识的，头一回让他说 */ slow: boolean; /** 课程里排第几 */ n: number }
/**
 * 一轮多少个，是照「一天一节，开头一轮、学完一轮，三个月学完 500 个」量出来的（words.test.ts 最后一组，docs/裁决.md 121）：最忙的那些天，一天到日子的有五六十张。
 * 一轮四十个跟得上，三分钟上下：听的一张五秒，说一个词六秒。平常没这么多，到了几张就几张，不凑。
 *
 * 到日子的比一轮多（停了几天、少做了一轮），每样先只拿这么多，剩下的位子全给「该来的」，最急的先：不然一轮全是没过的，或者全是新的。
 * 刚学的八个，装得下一节；说的顶多一半
 */
const CAP: Partial<Record<Kind, number>> = { miss: 8, new: 8, voice: 4, check: 3 }, SAYS = ROUND / 2;
/**
 * 没教过的词（第二层里说不认识的）：小节的词都排完了，还有位子才来新的。一轮最多十个；还没站稳（最近两回没有都对）的攒到三十个，先不添新的。
 * 不管着的话，一口气进来两百个，过几天它们自己就把一天占满了
 */
const RAW = 10, YOUNG = 30;
/** 说认识的，头一回让他说：一轮四个，一天八个，位子再空也不多给。筛的时候一口气点两百个「认识」，第二天不能涌出来两百张 */
const SLOW = 4, SLOW_DAY = 8;
/** 一样里头谁先：没过的，昨天的先；刚学的，昨天那节的先（没教过的词照课程的先后，常用的在前）；头一回说的，刚教过的先，说认识的后；抽查的，早到日子的先 */
const FIRST: Record<Kind, (p: One, q: One) => number> = {
  miss: (p, q) => q.last - p.last, new: (p, q) => (p.raw ? 0 : q.due - p.due), voice: (p, q) => Number(p.slow) - Number(q.slow) || (p.slow ? 0 : q.due - p.due), check: (p, q) => p.due - q.due, old: (p, q) => q.late - p.late,
};
/** 没教过的、说认识头一回说的，还能来几个 */
interface Room { raw: number; slow: number }
/** 照先后往里放，放满一轮为止 */
function fill(into: One[], from: One[], room: Room): One[] {
  const out = [...into], count = (f: (y: One) => boolean) => out.filter(f).length;
  const pour = (cap: typeof CAP, says: number) => {
    for (const y of from) {
      if (out.length >= ROUND) return; if (out.some((z) => z.x.id === y.x.id) || count((z) => z.kind === y.kind) >= (cap[y.kind] ?? ROUND)) continue;
      if ((y.x.lane === 'say' && count((z) => z.x.lane === 'say') >= says) || (y.raw && count((z) => z.raw) >= room.raw) || (y.slow && count((z) => z.slow) >= room.slow)) continue;
      out.push(y);
    }
  };
  pour(CAP, SAYS); pour({}, ROUND); return out;
}
/** 每天换个样子的一个数：同一天里一样。一节六个词天天照一个先后来，记住的是先后 */
const dice = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
/** 几样匀开：不连着八个都是没过的 */
function even(xs: One[], of: (y: One) => string, today: number): One[] {
  const by = new Map<string, One[]>(); for (const y of [...xs].sort((p, q) => dice(`${p.x.id} ${today}`) - dice(`${q.x.id} ${today}`))) by.set(of(y), [...by.get(of(y)) ?? [], y]);
  return [...by.values()].flatMap((ys) => ys.map((y, i) => ({ y, at: (i + 0.5) / ys.length }))).sort((p, q) => p.at - q.at || KINDS.indexOf(p.y.kind) - KINDS.indexOf(q.y.kind)).map((p) => p.y);
}
/** 切成 n 段，前面的多一个 */
const cut = <T,>(xs: T[], n: number): T[][] => { let at = 0; return Array.from({ length: n }, (_, i) => xs.slice(at, at += Math.ceil((xs.length - at) / (n - i)))); };
/** 先听几个，再说几个，再听……头一张总是听的。不先听完再说：随时能停，停在半路的人，说的就永远轮不到；也不一听一说地换，手忙 */
function lineUp(xs: One[], today: number): One[] {
  const ears = even(xs.filter((y) => y.x.lane === 'ear'), (y) => y.kind, today), says = even(xs.filter((y) => y.x.lane === 'say'), (y) => y.kind, today);
  const n = Math.max(1, Math.min(ears.length, says.length, Math.max(Math.ceil(ears.length / 4), Math.ceil(says.length / 3)))), a = cut(ears, n), b = cut(says, n); return a.flatMap((ys, i) => [...ys, ...b[i]]);
}
/** 一条线，排的时候要看的几样 */
function look(had: Lane, lane: Due['lane'], today: number): Pick<One, 'kind' | 'due' | 'last' | 'late'> {
  const l = sane(had, today), last = lastOf(l), at = Math.min(TOP, l.step), kind: Kind = last && !last.ok ? 'miss' : at >= (last ? TOP : CHECK) ? 'check' : last ? 'old' : lane === 'ear' ? 'new' : 'voice';
  return { kind, due: l.due, last: last?.day ?? 0, late: (today - l.due + 1) / WAIT[at] };
}
/** 站稳了没有：今天以前，最近两回都对。不看今天的：不然答对一个就空出一个位子，「还剩几个」越做越多 */
const steady = (l: Lane, today: number) => { const past = l.tried.filter((t) => t.day < today).slice(-2); return past.length === 2 && past.every((t) => t.ok); };
/** 今天能来的全在这儿：due 到了日子的，一个词一张；all 连没到日子的。room 今天还能添几个没教过的、几个说认识头一回说的 */
function pool(b: Base, words: Record<string, CourseWord>, today: number): { all: One[]; due: One[]; room: Room } {
  const all: One[] = []; let young = 0, slowed = 0;
  for (const w of Object.values(words)) {
    const m = b.words[w.id]; if (!m || m.off) continue; const first = heard(m), eased = known(m) && (first === undefined || first >= today);
    if (w.layer === 2 && !m.sift?.yes && m.ear && !steady(m.ear, today)) young++; if (eased && m.say?.tried.length === 1 && m.say.tried[0].day === today) slowed++;
    // 今天才筛的，今天不考
    if (m.sift?.day === today) continue;
    const ear = earOf(m, w.layer), say = sayOf(m, w), at = { far: w.layer === 2, n: all.length }, xs: One[] = [];
    if (ear) { const y = look(ear, 'ear', today); xs.push({ x: { id: w.id, lane: 'ear' }, ...y, ...at, raw: w.layer === 2 && y.kind === 'new', slow: false }); }
    if (say) { const y = look(say, 'say', today); xs.push({ x: { id: w.id, lane: 'say' }, ...y, ...at, raw: false, slow: eased && y.kind === 'voice' }); }
    if (!xs.length) continue; const last = Math.max(...xs.map((y) => y.last)), ready = xs.filter((y) => y.due <= today), [e, s] = ready;
    // 一天只来一样：刚听见的马上让他说，是白考。两样都到了日子，早到的先，一样早的先听；上次没听懂的、说的还没开始的，也先听。只看哪样急，说的天天没过、天天占着，听的就永远轮不到
    const one = ready.length < 2 ? ready : [e.kind === 'miss' || s.kind === 'voice' || e.due <= s.due ? e : s]; all.push(...(one.length ? one : xs).map((y) => ({ ...y, last })));
  }
  return { all, due: all.filter((y) => y.last < today && y.due <= today), room: { raw: Math.max(0, YOUNG - young), slow: Math.max(0, SLOW_DAY - slowed) } };
}
/**
 * 词汇复习的一轮，只有词，最多 40 个，照先后。开始的时候拿一次，留着走完：答着答着再拿，排的就不是这一轮了。到日子的都答完了是空的；还有的，再叫一次就是下一轮，还有几个问 wordsLeft。
 * more：不管到没到日子，到了的先，再拿最久没见的，抽查的最后；今天都见过了，也给一轮，不空着
 */
export function wordsDue(b: Base, words: Record<string, CourseWord>, now: number, more = false): Due[] {
  const today = dayNo(now), { all, due, room } = pool(b, words, today), now1: Room = { raw: Math.min(RAW, room.raw), slow: Math.min(SLOW, room.slow) }, old = (p: One, q: One) => Number(p.kind === 'check') - Number(q.kind === 'check') || p.last - q.last || p.n - q.n;
  const by = (f: (y: One) => boolean) => KINDS.flatMap((k) => due.filter((y) => y.kind === k && f(y)).sort((p, q) => FIRST[k](p, q) || p.n - q.n));
  // 第一层的词先，排不满再轮到第二层：在学的先，没教过的最后
  let got = [by((y) => !y.far), by((y) => y.far && !y.raw), by((y) => y.raw)].reduce((xs, ys) => fill(xs, ys, now1), [] as One[]);
  if (more) { got = fill(got, all.filter((y) => y.last < today && !got.includes(y)).sort(old), now1); if (!got.length) got = fill([], all.sort(old), now1); }
  return lineUp(got, today).map((y) => y.x);
}
/** 今天还剩几个词没考：一轮一轮做到没有，正好这么多。0 就是今天的都做完了。can：放不出声音的不算（页面自己知道） */
export function wordsLeft(b: Base, words: Record<string, CourseWord>, now: number, can: (x: Due) => boolean = () => true): number {
  const { due, room } = pool(b, words, dayNo(now)), xs = due.filter((y) => can(y.x)), n = (f: (y: One) => boolean) => xs.filter(f).length;
  return n((y) => !y.raw && !y.slow) + Math.min(room.raw, n((y) => y.raw)) + Math.min(room.slow, n((y) => y.slow));
}
/** 整句一天一组，一组几句：跟「看中文说」的一轮、句子复习的一组一样多 */
const GROUP = 8;
/**
 * 小节的整句，今天这一组还剩几句。跟句子的复习一个道理（docs/裁决.md 114）：今天说过的加上还剩的，最多一组；说够一组了是 0，到了日子的明天再说。
 * 今天课上头一回说的不算说过：那是刚学，不是复习。算进去的话，学了两节课，一句没复习，就写成复习做完了
 */
export function saysLeft(b: Base, now: number): number {
  const today = dayNo(now), said = Object.values(b.says).map((l) => sane(l, today)).filter((l) => l.tried.length > 1 && lastOf(l)!.day >= today).length; return Math.min(saysDue(b, now).length, Math.max(0, GROUP - said));
}
/** 「看中文说」先来哪几句：小节的「换着说」里到了日子的，'1-03/2'。上次没说出来的先，近的在前；再是最急的。今天说过的不在里面。答了用 answerSay */
export function saysDue(b: Base, now: number): string[] {
  const today = dayNo(now); return Object.entries(b.says).map(([id, l]) => ({ id, ...look(l, 'say', today) })).filter((y) => y.due <= today && y.last < today)
    .sort((p, q) => Number(q.kind === 'miss') - Number(p.kind === 'miss') || (p.kind === 'miss' ? q.last - p.last : q.late - p.late) || (p.id < q.id ? -1 : 1)).map((y) => y.id);
}
