/**
 * 几页自己的小账：从哪儿接着、这一张筛完没有、两句差在哪。只算，不显示、不出声、不碰存取，测试在 plan.test.ts。
 * 哪天再来、什么算会了不在这里，在 review/words.ts。
 */
import type { CourseHead, CourseWord, Lesson } from '../course';
import { finishLesson, nextLesson, sift, wordState, type Due } from '../review/words';
import type { Base, WordMark } from '../store';

export type Words = Record<string, CourseWord>;
type SetHead = CourseHead['sets'][number];
type LessonHead = CourseHead['lessons'][number];
const wordsAt = (ids: string[], words: Words): CourseWord[] => ids.flatMap((id) => (Object.hasOwn(words, id) ? [words[id]] : []));

/* ---------- 一张词汇表 ---------- */
/** 问过了：挑的时候答过，或者跟着小节学过、已经在复习里的。这样的不再问 */
const asked = (m: WordMark | undefined) => !!m && (!!m.sift || !!m.ear);
/** new 一个都没问过；half 停在半路；done 都问过了 */
export function setState(b: Base, s: Pick<SetHead, 'words'>): 'new' | 'half' | 'done' {
  const n = s.words.filter((id) => asked(b.words[id])).length;
  return n >= s.words.length ? 'done' : n ? 'half' : 'new';
}
/** 这一张里还没问的，照先后 */
export const toAsk = (b: Base, s: Pick<SetHead, 'words'>, words: Words): CourseWord[] => wordsAt(s.words, words).filter((w) => !asked(b.words[w.id]));
/** 挑完这一张，下一张是哪张：往后头一张没挑完的；后面都挑完了，从头找。都挑完了是 null */
export function nextSet(b: Base, head: Pick<CourseHead, 'sets'>, id: string): string | null {
  const at = head.sets.findIndex((s) => s.id === id), xs = [...head.sets.slice(at + 1), ...head.sets.slice(0, Math.max(0, at))];
  return xs.find((s) => setState(b, s) !== 'done')?.id ?? null;
}
/**
 * 每个词右边的小签。说得出、听得懂是考出来的，先写。还不够的，照最近一回：挑的时候说不认识，后来考听选对了，就不再写「不认识」；说认识的，抽查听错了，就不再写「认识」
 */
export function markOf(b: Base, w: CourseWord): 'say' | 'ear' | 'yes' | 'no' | null {
  const { ear, say } = wordState(b, w), m = b.words[w.id], last = m?.ear?.tried.at(-1); if (say) return 'say'; if (ear) return 'ear';
  const said = last && (!m.sift || last.day > m.sift.day) ? last.ok : m?.sift?.yes; return said === undefined ? null : said ? 'yes' : 'no';
}
/** 教这个词的那一节学过了没有 */
const taught = (b: Base, head: Pick<CourseHead, 'lessons'>, id: string) => head.lessons.find((l) => b.lessons[l.id] !== undefined && l.words.includes(id));
/** 挑的时候、在表里说认识不认识。教它的那一节已经学过了，再说不认识：没有哪一节会再教它，直接进复习 */
export function choose(b: Base, head: Pick<CourseHead, 'lessons'>, id: string, yes: boolean, now: number): Base {
  const x = sift(b, id, yes, now), l = yes ? undefined : taught(b, head, id); return l ? finishLesson(x, { id: l.id, words: [id] }, now) : x;
}

/** 挑出来的「不认识」，接下来会怎样：都已经在复习里（学过的，和没有小节教的扩展词）、都还没学到、两样都有 */
export function thenOf(b: Base, layer: 1 | 2, no: CourseWord[]): 'course' | 'review' | 'mixed' {
  const n = layer === 2 ? no.length : no.filter((w) => b.words[w.id]?.ear).length; return n === no.length ? 'review' : n ? 'mixed' : 'course';
}

/* ---------- 词的一轮 ---------- */
/** 考得了的：听的要放得出来（有录音，或者手机会念），放不出来的先不考。说的不用 */
export const askable = (words: Words, phone: boolean) => (x: Pick<Due, 'id' | 'lane'>): boolean => Object.hasOwn(words, x.id) && (x.lane === 'say' || phone || !!words[x.id].recording);

/* ---------- 一节 ---------- */
/** 第几步、这一步里第几张 */
export interface At { step: 0 | 1 | 2 | 3 | 4; n: number }
/** 学到一半停在哪：第几步第几张；这一节出哪几个词；「听一听」里末尾再来一次的几题（看 againOf） */
export interface Left { at: At; ids: string[]; again: number[] }
/** 这一节要出的词：划掉的不出 */
export const wordsIn = (b: Base, l: Pick<Lesson, 'words'>, words: Words): CourseWord[] => wordsAt(l.words, words).filter((w) => !wordState(b, w).known);
/** 小节里答了「认识」「不认识」。已经在复习里的说认识，不改它哪天来：重学一遍不该把它推到三个星期以后 */
export const meet = (b: Base, id: string, yes: boolean, now: number): Base => (yes && b.words[id]?.ear ? b : sift(b, id, yes, now));
/** 每一步几张。没有东西的那一步是 0，跳过去 */
export const sizes = (l: Lesson, words: number, again = 0): number[] => [words, l.hear.length + again, l.note.length || l.ex.length ? 1 : 0, l.say.length, 1];
/** 从这里往后，头一个真有东西的地方。小结总是有的 */
export function land(at: At, size: number[]): At {
  let { step, n } = at; while (step < 4 && n >= size[step]) { step = (step + 1) as At['step']; n = 0; } return step === 4 ? { step, n: 0 } : { step, n };
}
/**
 * 记着的位置不在了（换了手机、浏览器清过），从哪儿接着：没学完的一节，「说一说」说过几句，学习记录里有，就从下一句接着；别的从头。
 * 学完过的，再点进来就是想重学，从头。平常看 left.ts 里准确的那一份
 */
export function resume(b: Base, l: Lesson): At {
  if (b.lessons[l.id] !== undefined || !b.says[`${l.id}/0`]) return { step: 0, n: 0 };
  const n = l.say.findIndex((_, i) => !b.says[`${l.id}/${i}`]); return { step: 3, n: n < 0 ? l.say.length : n };
}
/** 记着的位置还作不作数：走过的词，学习记录里得有。清空过记录的，位置跟着作废，不把他丢在半路上 */
export function holds(b: Base, { at, ids }: Left): boolean {
  const past = ids.slice(0, at.step ? ids.length : at.n); return !past.length || past.some((id) => asked(b.words[id]));
}

/* ---------- 听一听：答错的，末尾再来一次 ---------- */
/**
 * 再来的一题写成一个数：i 是第 i 题照原样；-1-i 是换成比着的那一句来问。刚看过答案，还放同一句的话，不听也选得对，所以放哪句他事先不知道。
 * 比着的那句放不了音、选项里没有它的意思，就照原样
 */
export const againOf = (i: number, h: Lesson['hear'][number], can: boolean, dice = Math.random()): number => (can && dice < 0.5 && h.opts.includes(h.vs.zh) ? -1 - i : i);
/** 第 n 题问什么。再来的，两个选项换个位置 */
export function hearAt(l: Pick<Lesson, 'hear'>, again: number[], n: number): { i: number; h: Lesson['hear'][number]; back: boolean } | null {
  const k = n - l.hear.length, code = k < 0 ? n : again[k]; if (code === undefined) return null;
  const i = code < 0 ? -1 - code : code, h = l.hear[i]; if (!h) return null; if (k < 0) return { i, h, back: false };
  const opts = [...h.opts].reverse(), [say, vs] = code < 0 ? [h.vs, h.say] : [h.say, h.vs]; return { i, back: true, h: { say, vs, opts, ok: code < 0 ? opts.indexOf(h.vs.zh) : opts.length - 1 - h.ok } };
}
/** 学完这一节，接着学哪一节：往后头一节没学过的；后面都学过了，从头找。都学过了是 null */
export function lessonAfter(b: Base, head: Pick<CourseHead, 'lessons'>, id: string): string | null {
  const at = head.lessons.findIndex((l) => l.id === id); return [...head.lessons.slice(at + 1), ...head.lessons.slice(0, Math.max(0, at))].find((l) => b.lessons[l.id] === undefined && l.id !== id)?.id ?? null;
}
/** 课程页的卡上是哪一节：学到一半的先（half），没有就是接下来该学的。那一节后来学完了、课程里撤掉了的，不算学到一半 */
export function lessonNow(b: Base, head: CourseHead): { id: string | null; half: boolean } {
  const on = b.on?.lesson; return on !== undefined && b.lessons[on] === undefined && head.lessons.some((l) => l.id === on) ? { id: on, half: true } : { id: nextLesson(b, head), half: false };
}
/** 课程写齐了没有：第一层的词，节节都有着落。没写齐的时候，学完了手上这几节，不能说「全部学完了」 */
export function whole(head: Pick<CourseHead, 'sets' | 'lessons'>): boolean {
  const on = new Set(head.lessons.flatMap((l: LessonHead) => l.words)); return head.sets.every((s) => s.layer !== 1 || s.words.every((id) => on.has(id)));
}
