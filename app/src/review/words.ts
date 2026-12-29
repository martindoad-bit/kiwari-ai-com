// 【系统：记忆｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/** 口语里说过哪个话题。纯函数，不碰存取：页面用 updateBase((b) => saidTopic(b, …)) 记下来。不算课程，不记几点做的 */
import { dayNo } from '../engine/day';
import type { Base } from '../store/base';

/** 「连说三句」的一个话题，说过了：记最近一回是哪天。一天说几遍都是一样的 */
export function saidTopic(b: Base, id: string, now: number): Base { const today = dayNo(now); return b.topics[id] === today ? b : { ...b, topics: { ...b.topics, [id]: today } }; }
