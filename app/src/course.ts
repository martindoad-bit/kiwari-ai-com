// 【系统：课程】学哪些词、小节、说三句的话题。类型和读取都在这一个文件里，别的系统只从这里拿。稿在 tools/course/，由 tools/build-course.mjs 写成 content/ 里的几份。先读 docs/系统.md。
import { V } from './version';

/** 一句：ja 没有标记；ruby 是 {漢字|かな}；recording 没有就由手机念 */
export interface Saying { ja: string; zh: string; kana: string; ruby?: string; recording?: string }
/** 一个词。id 就是词典里的原形（書く）。同形不同音的写「入れる（はいれる）」 */
export interface CourseWord extends Saying {
  id: string; layer: 1 | 2;
  /** 第一层 1–5 组；第二层 0 */
  g: number;
  /** 在哪一张：'1-2'、'w-3' */
  set: string;
  /** 只要求听得出 */
  ear?: true;
  note?: string;
  /** 它在的一句，优先用对话里现成的 */
  ex: Saying & { clip?: string; line?: number };
}
export interface Lesson {
  id: string; g: number;
  /** 中文标题，说的是学完会什么 */
  title: string;
  /** 这一节教的那一处，日文，小字：〜ました */
  point: string;
  words: string[];
  /** vs：拿来比的另一句 */
  hear: { say: Saying; opts: string[]; ok: number; vs: Saying }[];
  note: string[]; ex: Saying[]; say: Saying[];
  /** 学完去听哪一段：这一节的词出现得最多的那段 */
  clip?: string;
}
export interface Topic {
  id: string; title: string;
  /** 三个中文提示 */
  asks: string[];
  /** 示范三句 */
  model: Saying[];
  /** 能换进去的词：第几句、哪一截、换成什么 */
  swaps: { at: number; from: string; to: Saying[] }[];
  /** 说完三句，把话递回给对方的一句问话。不合适的话题没有 */
  back?: Saying;
}
export interface CourseHead {
  sets: { id: string; layer: 1 | 2; g: number; name: string; words: string[] }[];
  /** clip 跟小节正文里的一样，没有的不写：首页不用为它再读整份小节 */
  lessons: Pick<Lesson, 'id' | 'g' | 'title' | 'point' | 'words' | 'clip'>[];
  topics: Pick<Topic, 'id' | 'title'>[];
}

const cache = new Map<string, Promise<unknown>>();
/** 读一次就留着；失败的不留，可以重试 */
function load<T>(name: string): Promise<T> {
  let p = cache.get(name) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`./content/${name}.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(`${name} ${r.status}`); return r.json() as Promise<T>; });
    cache.set(name, p);
    p.catch(() => cache.delete(name));
  }
  return p;
}
/** 目录（哪几张、哪几节、哪些话题）和全部的词 */
export const getCourse = (): Promise<{ head: CourseHead; words: Record<string, CourseWord> }> => load('course');
/** 一小节的正文，一组一个文件。没有这一节、正文还没写的，按失败算 */
export const getLesson = async (id: string): Promise<Lesson> => {
  if (!/^[1-5]-\d\d$/.test(id)) throw new Error(`lesson ${id}`);
  const l = (await load<Lesson[]>(`lessons-${id[0]}`)).find((x) => x.id === id);
  if (!l) throw new Error(`lesson ${id}`);
  return l;
};
/** 「说三句」的话题 */
export const getTopics = (): Promise<Topic[]> => load('topics');
