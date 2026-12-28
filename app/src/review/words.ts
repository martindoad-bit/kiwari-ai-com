// 【系统：记忆｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 词的复习：哪天再来，一轮出哪些，什么算听得出、说得出。跟句子的复习（cards.ts）分开排（docs/裁决.md 121），规矩在 docs/底子与开口.md「词的复习」。
 * 全是纯函数，不碰存取：页面用 updateBase((b) => answerWord(b, …)) 记下来。没变的给回原来那份。
 * 存着的只有事实和日子；「筛过的什么时候来」「该不该考说」都是当场算的。
 */
import type { CourseHead, CourseWord, Lesson } from '../course';
import { dayNo } from '../engine/day';
import type { Base, Lane, WordMark } from '../store/base';
import { SINCE } from './cards';

/** 一轮最多几个：三分多钟。为什么是四十，看下面 CAP */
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
/** 说的那条。听过了一关，隔天才开始：刚听见的，说得出不算 */
function sayOf(m: WordMark, w: CourseWord): Lane | undefined {
  if (!spoken(w)) return undefined; if (m.say) return m.say;
  const heard = m.ear && m.ear.step > 0 ? m.ear.tried.find((t) => t.ok) : undefined; return heard && fresh(heard.day + 1);
}
/** 说过认识，后来也没听错过 */
const known = (m: WordMark | undefined): boolean => { const s = m?.sift; return !!s?.yes && !m!.ear?.tried.some((t) => !t.ok && t.day > s.day); };
/** 最近三个日子头一回都对。错一回就从头数：表上写着「听得出」，得是真的 */
const sure = (l: Lane | undefined) => !!l && l.tried.length >= DAYS && l.tried.slice(-DAYS).every((t) => t.ok);
/** 词表上写什么：听得出、说得出；known 是划掉的，小节里不出 */
export const wordState = (b: Base, w: CourseWord): { ear: boolean; say: boolean; known: boolean } => { const m = b.words[w.id]; return { ear: sure(m?.ear), say: spoken(w) && sure(m?.say), known: known(m) }; };

/* ---------- 记下来 ---------- */
const put = (b: Base, id: string, m: WordMark): Base => ({ ...b, words: { ...b.words, [id]: m } });
/** 筛：认识 ／ 不认识。已经在复习里的，说认识就不天天来了，21 天后抽查；改口说不认识，明天来 */
export function sift(b: Base, id: string, yes: boolean, now: number): Base {
  const today = dayNo(now), m = b.words[id]; if (m?.sift?.yes === yes && m.sift.day === today) return b;
  const l = m?.ear && sane(m.ear, today), ear = l && (yes ? { ...l, step: Math.max(l.step, CHECK), due: Math.max(l.due, today + WAIT[CHECK]) } : { ...l, step: 0, due: Math.min(l.due, today + 1) });
  return put(b, id, { ...m, sift: { yes, day: today }, ...(ear ? { ear } : {}) });
}
/** 答了一回：听的（机器判）、说的（自己判）。改主意的，离开那一张再记：一天只认头一回 */
export function answerWord(b: Base, id: string, lane: 'ear' | 'say', ok: boolean, now: number): Base {
  const today = dayNo(now), m = b.words[id] ?? {}, had = lane === 'ear' ? earOf(m, 2) : m.say, was = had ? sane(had, today) : fresh(today), to = step(was, ok, today); if (to === was) return b;
  // 说认识的，抽查听错了：没真学过，从头一关走
  const s = m.sift, slip = !ok && lane === 'ear' && !!s?.yes && !was.tried.some((t) => t.day > s.day); return put(b, id, { ...m, [lane]: slip ? { ...to, step: 0 } : to });
}
/** 小节的「换着说」，'1-03/2'。头一回是在小节里，刚教完，对不对都是明天再来 */
export function answerSay(b: Base, key: string, ok: boolean, now: number): Base {
  const today = dayNo(now), had = b.says[key], was = had && sane(had, today), to = was ? step(was, ok, today) : { ...fresh(today + 1), tried: [{ day: today, ok }] }; return to === was ? b : { ...b, says: { ...b.says, [key]: to } };
}
/** 学完一节：这一节的词明天进复习。划掉的不进，已经在复习里的不动 */
export function finishLesson(b: Base, lesson: Pick<Lesson, 'id' | 'words'>, now: number): Base {
  const today = dayNo(now), more = lesson.words.filter((id) => !b.words[id]?.ear && !known(b.words[id])), did = b.lessons[lesson.id] !== undefined; if (did && !more.length) return b;
  return { ...b, lessons: did ? b.lessons : { ...b.lessons, [lesson.id]: today }, words: { ...b.words, ...Object.fromEntries(more.map((id) => [id, { ...b.words[id], ear: fresh(today + 1) }])) } };
}
/** 不再复习 ／ 放回来 */
export function muteWord(b: Base, id: string, on = true): Base { const { off, ...m } = b.words[id] ?? {}; return !!off === on ? b : put(b, id, on ? { ...m, off: true } : m); }
/** 接下来学哪一节：照先后，头一节没学过的。跳着学后面的随他，这里还是回到前面。都学完了是 null */
export const nextLesson = (b: Base, head: CourseHead): string | null => head.lessons.find((l) => b.lessons[l.id] === undefined)?.id ?? null;

/* ---------- 一轮出哪些 ---------- */
/** line：小节的「换着说」，id 是 '1-03/2'（哪一节/第几句，从 0 数），答了用 answerSay；没有 line 的是词，用 answerWord。那一节撤了、读不到的，页面跳过去 */
export interface Due { id: string; lane: 'ear' | 'say'; line?: true }
/** 上次没过的 ／ 头一回听的 ／ 头一回说的 ／ 抽查 ／ 该来的 */
const KINDS = ['miss', 'new', 'voice', 'check', 'old'] as const;
type Kind = (typeof KINDS)[number];
interface One { x: Due; kind: Kind; due: number; /** 上次答是哪天，没答过是 0 */ last: number; /** 晚了几天，跟该隔的比：越大越急 */ late: number; /** 第二层的词：用小节剩下的位子 */ far: boolean; /** 第二层的，没有小节教过，又是头一回来 */ raw: boolean; /** 课程里排第几 */ n: number }
/**
 * 一轮多少个，是照「一天一节，开头一轮、学完一轮，三个月学完 500 个」量出来的（words.test.ts 最后一组，docs/裁决.md 121）：最忙的那些天，一天到日子的有七八十张。
 * 一轮二十个，一天只做得了四十张，三个月越积越多，积到五百多；四十个跟得上，也还是三分多钟：听的一张五秒，说一个词六秒，说一句九秒。平常没这么多，到了几张就几张，不凑。
 *
 * 到日子的比一轮多（停了几天、少做了一轮），每样先只拿这么多，剩下的位子全给「该来的」，最急的先：不然一轮全是没过的，或者全是新的。
 * 刚学的八个，装得下一节；说的顶多一半；整句顶多七句，一分钟
 */
const CAP: Partial<Record<Kind, number>> = { miss: 8, new: 8, voice: 4, check: 3 }, SAYS = ROUND / 2, LINES = 7;
/** 词不够了，才拿整句补满，也有个顶：二十句就是三分钟 */
const LONG = 20;
/**
 * 没教过的词（第二层里说不认识的）：小节的词和整句都排完了，还有位子才来新的。一轮最多十个；还没站稳（没过第二关）的攒到三十个，先不添新的。
 * 不管着的话，一口气进来两百个，过几天它们自己就把一天占满了
 */
const RAW = 10, YOUNG = 30;
/** 一样里头谁先：没过的，昨天的先；刚学的，昨天那节的先（没教过的词照课程的先后，常用的在前）；抽查的，早到日子的先 */
const FIRST: Record<Kind, (p: One, q: One) => number> = {
  miss: (p, q) => q.last - p.last, new: (p, q) => (p.raw ? 0 : q.due - p.due), voice: (p, q) => q.due - p.due, check: (p, q) => p.due - q.due, old: (p, q) => q.late - p.late,
};
/** 照先后往里放，放满一轮为止。raw：没教过的还能来几个 */
function fill(into: One[], from: One[], raw = 0): One[] {
  const out = [...into], count = (f: (y: One) => boolean) => out.filter(f).length;
  const pour = (cap: typeof CAP, says: number, lines: number) => {
    for (const y of from) {
      if (out.length >= ROUND) return; if (out.some((z) => z.x.id === y.x.id) || count((z) => z.kind === y.kind) >= (cap[y.kind] ?? ROUND)) continue;
      if ((y.x.lane === 'say' && count((z) => z.x.lane === 'say') >= says) || (y.x.line && count((z) => !!z.x.line) >= lines) || (y.raw && count((z) => z.raw) >= raw)) continue;
      out.push(y);
    }
  };
  pour(CAP, SAYS, LINES); pour({}, ROUND, LINES); pour({}, ROUND, LONG); return out;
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
  const ears = even(xs.filter((y) => y.x.lane === 'ear'), (y) => y.kind, today), says = even(xs.filter((y) => y.x.lane === 'say'), (y) => (y.x.line ? 'line' : 'word'), today);
  const n = Math.max(1, Math.min(ears.length, says.length, Math.max(Math.ceil(ears.length / 4), Math.ceil(says.length / 3)))), a = cut(ears, n), b = cut(says, n); return a.flatMap((ys, i) => [...ys, ...b[i]]);
}
/**
 * 一轮，最多 40 个，照先后。开始的时候拿一次，留着走完：答着答着再拿，排的就不是这一轮了。到日子的都答完了是空的；还有的，再叫一次就是下一轮。一个词一天只来一样：刚听见的马上让他说，是白考。
 * more：不管到没到日子，到了的先，再拿最久没见的，抽查的最后；今天都见过了，也给一轮，不空着
 */
export function wordsDue(b: Base, words: Record<string, CourseWord>, now: number, more = false): Due[] {
  const today = dayNo(now), all: One[] = [];
  const one = (x: Due, had: Lane, layer: 1 | 2 = 1): One => {
    const l = sane(had, today), last = lastOf(l), at = Math.min(TOP, l.step), kind: Kind = last && !last.ok ? 'miss' : at >= (last ? TOP : CHECK) ? 'check' : last ? 'old' : x.lane === 'ear' ? 'new' : 'voice';
    return { x, kind, due: l.due, last: last?.day ?? 0, late: (today - l.due + 1) / WAIT[at], far: layer === 2, raw: layer === 2 && kind === 'new', n: all.length };
  };
  for (const w of Object.values(words)) {
    // 今天才筛的，今天不考
    const m = b.words[w.id]; if (!m || m.off || m.sift?.day === today) continue;
    const ear = earOf(m, w.layer), say = sayOf(m, w), xs = [...(ear ? [one({ id: w.id, lane: 'ear' }, ear, w.layer)] : []), ...(say ? [one({ id: w.id, lane: 'say' }, say)] : [])], last = Math.max(0, ...xs.map((y) => y.last));
    // 听先于说：听的也到了日子，上次还没听懂，或者说的还没开始，只给听的；都站稳了的，哪样急哪样来
    const [e] = xs, wait = xs.length > 1 && e.due <= today && (e.kind === 'miss' || xs[1].kind === 'voice'); all.push(...(wait ? [e] : xs).map((y) => ({ ...y, last })));
  }
  for (const [id, l] of Object.entries(b.says)) all.push(one({ id, lane: 'say', line: true }, l));
  const open = all.filter((y) => y.last < today), due = open.filter((y) => y.due <= today), old = (p: One, q: One) => Number(p.kind === 'check') - Number(q.kind === 'check') || p.last - q.last || p.n - q.n;
  const young = Object.entries(b.words).filter(([id, m]) => words[id]?.layer === 2 && !m.off && !m.sift?.yes && m.ear && m.ear.step < 2).length, raw = Math.max(0, Math.min(RAW, YOUNG - young));
  const by = (f: (y: One) => boolean) => KINDS.flatMap((k) => due.filter((y) => y.kind === k && f(y)).sort((p, q) => FIRST[k](p, q) || p.n - q.n));
  // 第一层的词和整句先，排不满再轮到第二层：在学的先，没教过的最后
  let got = fill(fill(fill([], by((y) => !y.far)), by((y) => y.far && !y.raw)), by((y) => y.raw), raw);
  if (more) { got = fill(got, open.filter((y) => !got.includes(y)).sort(old), raw); if (!got.length) got = fill([], all.sort(old), raw); }
  return lineUp(got, today).map((y) => y.x);
}
