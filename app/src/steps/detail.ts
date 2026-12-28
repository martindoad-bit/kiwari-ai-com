// 【系统：出题｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/** 长对话放完的细节题。题是人写的（content/details.json，题库写），这里只读、打乱选项。测试在 detail.test.ts */
import { V } from '../version';
import { shuffle } from './options';

/** ok 是第几个选项对；line 是答案在第几句（从 0 起），答完能回去听它 */
export interface Detail { q: string; opts: string[]; ok: number; line: number }

let file: Promise<Record<string, Detail[]>> | null = null;
/** 读一次就留着；失败的不留，可以重试 */
function load() {
  file ??= fetch(`./content/details.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(`details ${r.status}`); return r.json() as Promise<Record<string, Detail[]>>; });
  file.catch(() => { file = null; });
  return file;
}
/** 换个位置放，对的跟着走。同一道题永远是同一个顺序：答完回去听一遍再回来，选项不会跳 */
export function mixed(d: Detail, seed: string): Detail {
  const at = shuffle(d.opts.map((_, i) => i), seed);
  return { ...d, opts: at.map((i) => d.opts[i]), ok: at.indexOf(d.ok) };
}
/** 这一段的几道题，照对话的先后。没有写题的给空；文件取不到按失败算 */
export const detailsOf = async (id: string): Promise<Detail[]> => { const all = await load(); return Object.hasOwn(all, id) ? all[id].map((d, i) => mixed(d, `${id}/${i}`)) : []; };
