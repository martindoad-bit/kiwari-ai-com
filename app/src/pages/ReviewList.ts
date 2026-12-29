/** 复习页下面的单子：他自己收来的，哪天再来。摆什么问 review/list.ts，哪天来问 mem 和【句子】。纯函数，测试在 ReviewList.test.ts */
import { headOf, sceneNoOf } from '../engine';
import { stateOf } from '../memory';
import { fateOf, noteOf, spotOf } from '../review/cards';
import { FROM } from '../review/from';
import { homeUnit, unitIn } from '../review/group';
import { itemsIn, type Item } from '../review/list';
import type { MemBox } from '../store';
import type { Learn } from '../types';

/** 单子上的一条，在 kiwari.mem 里记成什么：l:1.1-01/2 内容里的一句，n:… 手动添加的（phrases/own.ts 是这么记的）。词、说法、对话没有 */
export function memId(learn: Learn, x: Pick<Item, 'key' | 'line'>): string | null {
  if (x.line) return `l:${x.line}`; const n = noteOf(learn, x.key); return x.key[0] !== 'n' || n?.kind !== 'line' ? null : n.id.startsWith('l:') ? n.id : x.key;
}
const DAY = 86400000;
/** 200 句里的哪一句，原来是哪一问的哪种说法 */
const BY = new Map([...FROM].map(([id, at]) => [at, id]));
/** 200 句里答错了，也会记回原来那一问（review/reviewed.ts），看着像他收来的一句。它自己会来，不是他收的，不摆 */
const isEcho = (x: Item, mem: MemBox) => { const id = x.line && !x.kept ? BY.get(x.line) : undefined; return !!id && !!mem.items[id]?.tries.some((t) => t.g === 1 && t.day * DAY === x.at); };
/**
 * 句子只有三种：没听懂的、收藏的、手动添加的，跟今天会考的是同一批。以前「没说出来」「没答对」的不摆：这里不考说，摆着永远拿不走。
 * 没听懂的，答对一回还不拿走：过几天还要再来，等掌握了才拿走（记忆曲线的 stateOf）。
 */
export function ownIn(learn: Learn, mem: MemBox, now: number): Item[] {
  const out = itemsIn(learn, now).filter((x) => x.tab !== 'line' || x.kept || (x.missed === 'ear' && !isEcho(x, mem))), seen = new Set(out.map((x) => memId(learn, x)));
  for (const [key, c] of Object.entries(learn.cards)) {
    if (c.off || key[0] === 'c') continue;
    for (const x of fateOf(learn, key)) {
      const id = x.line && `l:${x.line}`; if (!id || x.won === undefined || x.lane !== 'ear' || seen.has(id) || stateOf(mem.items[id]) !== 'learning') continue; seen.add(id);
      const { clip } = spotOf(id), unit = headOf(clip) ? homeUnit(clip) : unitIn(learn, key);
      out.push({ id: `ear ${x.at}`, key, tab: 'line', line: x.line!, kept: false, missed: 'ear', mended: true, unit, scene: unit ? sceneNoOf(unit) : null, at: x.day * DAY, off: false, len: 12 });
    }
  }
  return out;
}

/** 哪天再来，离今天几天。today、soon：【句子】给的今天、明天要来的几句。还排不上日子的（攒了几十句，一天先来十句）是 null，不写 */
export function whenOf(id: string | null, mem: MemBox, day: number, today: ReadonlySet<string>, soon: ReadonlySet<string>): number | null {
  if (!id) return null; if (today.has(id)) return 0;
  const m = mem.items[id]; return m && !m.off && m.due > day ? m.due - day : soon.has(id) ? 1 : null;
}
