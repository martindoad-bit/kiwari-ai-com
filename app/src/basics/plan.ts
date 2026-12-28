/**
 * 几页自己的小账：从哪儿接着、这一张筛完没有、两句差在哪。只算，不显示、不出声、不碰存取，测试在 plan.test.ts。
 * 哪天再来、什么算会了不在这里，在 review/words.ts。
 */
import type { CourseHead, CourseWord, Lesson } from '../course';
import { sift, wordState, type Due } from '../review/words';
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
/** 每个词右边的小签：考出来的先写；划掉、后来抽查又听错了的，不再写「认识」 */
export function markOf(b: Base, w: CourseWord): 'say' | 'ear' | 'yes' | 'no' | null {
  const { ear, say, known } = wordState(b, w); return say ? 'say' : ear ? 'ear' : known ? 'yes' : b.words[w.id]?.sift ? 'no' : null;
}

/* ---------- 词的一轮 ---------- */
/** 考得了的：听的要放得出来（can），放不出来的先不考。说的不用；「换着说」的句子要等读到那一节才知道 */
export const askable = (xs: Due[], words: Words, can: (w: CourseWord) => boolean): Due[] => xs.filter((x) => x.line || (Object.hasOwn(words, x.id) && (x.lane === 'say' || can(words[x.id]))));
/** 「换着说」的编号拆开：'1-03/2' → 哪一节、第几句 */
export const lineOf = (id: string): [lesson: string, n: number] => { const [l, n] = id.split('/'); return [l, Number(n)]; };

/* ---------- 一节 ---------- */
/** 第几步、这一步里第几张 */
export interface At { step: 0 | 1 | 2 | 3 | 4; n: number }
/** 这一节要出的词：划掉的不出 */
export const wordsIn = (b: Base, l: Pick<Lesson, 'words'>, words: Words): CourseWord[] => wordsAt(l.words, words).filter((w) => !wordState(b, w).known);
/** 小节里答了「认识」「不认识」。已经在复习里的说认识，不改它哪天来：重学一遍不该把它推到三个星期以后 */
export const meet = (b: Base, id: string, yes: boolean, now: number): Base => (yes && b.words[id]?.ear ? b : sift(b, id, yes, now));
/** 每一步几张。没有东西的那一步是 0，跳过去 */
export const sizes = (l: Lesson, words: number): number[] => [words, l.hear.length, l.note.length || l.ex.length ? 1 : 0, l.say.length, 1];
/** 从这里往后，头一个真有东西的地方。小结总是有的 */
export function land(at: At, size: number[]): At {
  let { step, n } = at; while (step < 4 && n >= size[step]) { step = (step + 1) as At['step']; n = 0; } return step === 4 ? { step, n: 0 } : { step, n };
}
/**
 * 关掉 App 再回来，从哪儿接着：没学完的一节，「说一说」说过几句，记录里有，就从下一句接着；别的从头。
 * 学完过的，再点进来就是想重学，从头。没关 App 的不看这里，pages 里记着准确的位置
 */
export function resume(b: Base, l: Lesson): At {
  if (b.lessons[l.id] !== undefined || !b.says[`${l.id}/0`]) return { step: 0, n: 0 };
  const n = l.say.findIndex((_, i) => !b.says[`${l.id}/${i}`]); return { step: 3, n: n < 0 ? l.say.length : n };
}
/** 学完这一节，接着学哪一节：往后头一节没学过的；后面都学过了，从头找。都学过了是 null */
export function lessonAfter(b: Base, head: Pick<CourseHead, 'lessons'>, id: string): string | null {
  const at = head.lessons.findIndex((l) => l.id === id); return [...head.lessons.slice(at + 1), ...head.lessons.slice(0, Math.max(0, at))].find((l) => b.lessons[l.id] === undefined && l.id !== id)?.id ?? null;
}
/** 课程写齐了没有：第一层的词，节节都有着落。没写齐的时候，学完了手上这几节，不能说「全部学完了」 */
export function whole(head: Pick<CourseHead, 'sets' | 'lessons'>): boolean {
  const on = new Set(head.lessons.flatMap((l: LessonHead) => l.words)); return head.sets.every((s) => s.layer !== 1 || s.words.every((id) => on.has(id)));
}

/* ---------- 两句比着看 ---------- */
/** 差得比这还多，就不标了：标了等于整句 */
const MOST = 0.75;
/** a 跟 b 不一样的是哪一截：[起, 止]。a 里没有多出来的、差太多的，是 null */
export function apart(a: string, b: string): [number, number] | null {
  let s = 0, e = 0; const most = Math.min(a.length, b.length);
  while (s < most && a[s] === b[s]) s++;
  while (e < most - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const n = a.length - e - s; return n > 0 && n <= a.length * MOST ? [s, a.length - e] : null;
}
