// 【系统：话题】「聊一个话题」的问和答。类型和读取都在这一个文件里，别的系统只从这里拿。稿在 tools/course/topics.json，由 tools/build-course.mjs 写成 content/topics.json。先读 docs/系统.md。
import { V } from './version';

/** 一句：ja 没有标记；ruby 是 {漢字|かな}；recording 没有就由手机念 */
export interface Saying { ja: string; zh: string; kana: string; ruby?: string; recording?: string }
/** 一轮：对方问一句，他答一句 */
export interface Turn {
  /** 对方问的，接着上一轮答的往下问。他换个别的答法，也接得上 */
  them: Saying;
  /** 给他的中文提示：答什么。不是示范的中文 */
  tip: string;
  /** 示范答的一句 */
  me: Saying;
  /** 别的答法，一两种 */
  alt: Saying[];
}
export interface Topic {
  id: string;
  /** 聊什么：「昨天的晚饭」 */
  title: string;
  /** 难度，1 最容易。1：一两件事，短；2：带一点原因、打算；3：讲经过、讲理由，对方也说得长 */
  lv: 1 | 2 | 3;
  /** 2 到 5 轮 */
  turns: Turn[];
  /** 能换进去的词：第几轮的示范（turns[at].me）、哪一截、换成什么。一轮最多一处 */
  swaps: { at: number; from: string; to: Saying[] }[];
  /** 全部答完，连起来自己说一遍的示范：3 到 5 句，是一段话 */
  whole: Saying[];
  /** 聊完了，把话递回给对方的一句问话。不合适的话题没有 */
  back?: Saying;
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
/** 「聊一个话题」的话题，由易到难 */
export const getTopics = (): Promise<Topic[]> => load('topics');
