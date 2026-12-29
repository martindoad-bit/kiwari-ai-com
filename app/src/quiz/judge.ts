// 【系统：答题】
/** 怎么算对、打几分。标准在 docs/练到哪了.md「怎么算会」（裁决 126）。纯函数，测试在 judge.test.ts */
import { sentences, vocab } from '../copy';
import { shuffle } from '../steps';
import { readingOf } from '../ui/text';
import type { Grade, Opt, Q } from './types';

/** 想了这么多秒以上，算模糊 */
export const SLOW = 8;
/** 选错、不知道是 1；对了，可是想得久、慢放过是 2；对了是 3。他自己点「蒙对的」，也是 1（裁决 139），不走这里 */
export const judge = (ok: boolean, secs: number, slowed: boolean): Grade => (!ok ? 1 : slowed || secs >= SLOW ? 2 : 3);

/** 答对了还是 2 分，是为什么：慢放过，还是想得久。两样都有的写慢放。写在屏幕上的 */
export const whyShaky = (g: Grade, slowed: boolean): 'slowed' | 'long' | null => (g !== 2 ? null : slowed ? 'slowed' : 'long');

/** 秒表，记最长的一口气想了几秒。题面的声音放完才走；切到别的 App 就停；动了一下（拼句放一块）重新数 */
export function stopwatch(now: () => number) {
  let from: number | null = null, kept = 0, most = 0;
  const run = () => kept + (from === null ? 0 : now() - from);
  return {
    go: () => { from ??= now(); },
    rest: () => { kept = run(); from = null; },
    lap: () => { most = Math.max(most, run()); kept = 0; if (from !== null) from = now(); },
    secs: () => Math.max(most, run()) / 1000,
  };
}

/** 只留字：标点、空格、看不见的换行点都不算 */
const letters = (s: string) => s.normalize('NFKC').replace(/[\s\u200b\p{P}\p{S}]/gu, '');
/** 拼出来的跟原句一样：同样的两块换个位置也算 */
export const built = (blocks: string[], q: Pick<Q, 'right'>): boolean => letters(blocks.join('')) === letters(q.right.ja);
/** 这几块拼不拼得出原句。可以有用不上的 */
export function fits(blocks: string[] | undefined, q: Pick<Q, 'right'>): boolean {
  const xs = (blocks ?? []).map(letters);
  const go = (left: string, used: number): boolean => !left || xs.some((x, i) => !!x && !(used & (1 << i)) && left.startsWith(x) && go(left.slice(x.length), used | (1 << i)));
  return xs.length > 1 && xs.length < 31 && go(letters(q.right.ja), 0);
}
/** 有没有用不上的块。没有的，全放上去了才让他对答案 */
export const exact = (blocks: string[], q: Pick<Q, 'right'>) => letters(blocks.join('')).length === letters(q.right.ja).length;
/** 打乱。不能一上来就是对的 */
export function scramble(q: Q): string[] {
  const xs = q.blocks ?? [];
  for (let i = 0; i < 8; i++) { const ys = shuffle(xs, `${q.id}/${i}`); if (!built(ys, q)) return ys; }
  return [...xs].reverse();
}

/** 有几个选、里头有对的 */
const picks = (q: Q) => (q.opts?.length ?? 0) > 1 && q.opts!.some((o) => o.right);
/**
 * 这道题现在怎么出：不方便出声的，说的改成拼的；没有拆好的块（他自己没说出来的句子，裁决 137），改成选的。记的问法、问的那句话跟着换。
 * null 是出不了，跳过去：说的既没有块也没有选项，或者题本身缺东西
 */
export function shape(q: Q, quiet: boolean): Q | null {
  if (q.form === 'pick') return picks(q) ? q : null;
  if (q.form === 'build') return fits(q.blocks, q) ? q : null;
  if (!quiet) return q;
  const form = fits(q.blocks, q) ? 'build' : picks(q) ? 'pick' : null; return form && { ...q, form, k: form, ask: sentences.ask[form] };
}
/**
 * 听不到声音的时候（不方便出声，或者放不出来）怎么问。只有听的，照旧问，题面摆出假名（parts.tsx 的 Face）。
 * 听着补空的不能摆：假名里就有答案。只给挖了空的句子，问的那句话跟着换；四个多半都填得进去，所以再给整句的中文。
 * 给了中文，选项就先只写假名，揭晓再换上汉字（types.ts 的 full）：不然「普通」对着「普通份」，看字就选得出
 */
export const unheard = (q: Q): Q => (q.hear && q.text ? { ...q, zh: q.zh ?? q.right.zh, ask: vocab.ask.gap, opts: q.opts?.map(kana) } : q);
const kana = (o: Opt): Opt => { const ruby = o.full?.ruby ?? o.ruby; return o.ja && ruby ? { ...o, ja: readingOf(ruby), ruby: undefined, full: { ja: o.full?.ja ?? o.ja, ruby } } : o; };
