// 【系统：记忆曲线】记一回。单词、句子、复习三页都用这两个，别处不再自己写。先读 docs/系统.md。
/** 这个文件夹里碰存取的只有这里和 move.ts。用的时候从 '../memory' 拿 */
import { dayNo } from '../engine/day';
import { getMem, updateMem, type Grade } from '../store';
import { gap, next } from './index';

/**
 * 记一回，马上存。id 带着 w:、s: 这样的头，k 是哪种问法。同一天只认头一回，再叫什么都不写。
 * 哪天答的在这里就定下来：没存进去、过后重做的，不会记成重做的那天。同一回还要记别处的，把同一个 now 传进来
 */
export function mark(id: string, g: Grade, k: string, now: number = Date.now()): void {
  const day = dayNo(now); updateMem((b) => { const was = b.items[id], got = next(was, g, day, k); return got === was ? b : { ...b, items: { ...b.items, [id]: got } }; });
}
/** 这么答，几天后再来。只算，不记 */
export const daysOf = (id: string, g: Grade, now: number = Date.now()): number => gap(getMem().items[id], g, dayNo(now));
