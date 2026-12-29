// 【系统：句子】记忆曲线合进来之前先垫着的两样，规矩照 src/memory/index.ts 抄的。合了以后这个文件只留一行：export { due, stateOf } from '../memory'。先读 docs/系统.md。
import type { Mem, MemBox } from '../store';

/** 隔 21 天以上才用再考，算掌握 */
const MASTER = 21;
/** 最近一次答对，而且隔 21 天以上才用再考 */
export function stateOf(m: Mem | undefined): 'new' | 'learning' | 'mastered' {
  if (!m) return 'new'; const t = m.tries.at(-1); return t && t.day === m.last && t.g > 1 && Math.round(m.s) >= MASTER ? 'mastered' : 'learning';
}
/** 到日子的，最可能忘了的在前。今天答过的、不再复习的不在里面 */
export function due(box: MemBox, prefix: string, day: number): string[] {
  const faded = (m: Mem) => (day - m.last) / (m.s || 1);
  return Object.entries(box.items).filter(([id, m]) => !m.off && id.startsWith(prefix) && m.due <= day && !(m.n > 0 && m.last >= day))
    .sort(([a, x], [b, y]) => faded(y) - faded(x) || x.due - y.due || (a < b ? -1 : 1)).map(([id]) => id);
}
