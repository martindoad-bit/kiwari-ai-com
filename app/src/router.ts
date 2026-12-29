import { useSyncExternalStore } from 'react';
import { goesTo } from './moved';

const get = () => location.hash.replace(/^#/, '') || '/';
/** 现在在哪一页。画面里用 usePath；这个给晚一点才回来的事用：读完了，看人还在不在 */
export const here = get;
const sub = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
/** 当前路径，例如 /unit/1.1 */
export const usePath = () => useSyncExternalStore(sub, get);
/** /play/段落编号/第几句（从 0 起）：第几句。没写、写坏了是 undefined */
export const lineIn = (path: string): number | undefined => { const n = path.split('?')[0].split('/')[3]; return n && /^\d+$/.test(n) ? Number(n) : undefined; };

/** 每一条返回记录带着：d 深度（0 = 从外面直接打开的这一页）；from 上一页是哪；layer 这一条是弹层垫的 */
interface Mark { d?: number; from?: string; layer?: true }
const mark = () => (history.state && typeof history.state === 'object' ? history.state : {}) as Mark;
const depth = () => mark().d ?? 0;
const bare = (): object => { const { layer: _, ...rest } = mark(); return rest; };
// 开着弹层时刷新了页面：弹层没了，把它垫的那一条也退掉
if (typeof history !== 'undefined' && mark().layer) history.back();

export const go = (path: string) => {
  const from = get();
  if (from === path) return;
  // 从弹层里点走的，占掉弹层那一条，返回时不会多停一次
  if (mark().layer) { layers.length = 0; history.replaceState({ d: depth(), from }, '', '#' + path); dispatchEvent(new HashChangeEvent('hashchange')); return; }
  const d = depth() + 1;
  location.hash = path;
  history.replaceState({ d, from }, '');
};
/** 换掉当前这一条，不留在返回记录里 */
export const replace = (path: string) => { history.replaceState(bare(), '', '#' + path); dispatchEvent(new HashChangeEvent('hashchange')); };
/** 返回上一页；直接打开的页面没有上一页，就去 fallback */
export const back = (fallback = '/') => { if (depth() > 0) history.back(); else replace(fallback); };
/** 去上面一层：上一页正好是它就返回（滚到原来的地方），不是就换成它。上一页是旧地址、现在就在它那儿的，也算：不然换过去了，再按一次返回还是这一页 */
export const up = (path: string) => { const from = cameFrom(), was = from && (goesTo(from) ?? from); if (was?.split('?')[0] === path) history.back(); else replace(path); };
/** 上一页是哪；直接打开的是 null */
export const cameFrom = () => (depth() > 0 ? mark().from ?? null : null);

/** 弹层打开时垫一条返回记录：手机上按返回、往右滑，关的是弹层，不是离开这一页。可以叠着开，一次只关最上面的。返回的函数在弹层关掉时调用 */
const layers: (() => void)[] = [];
let skip = 0;
if (typeof addEventListener !== 'undefined') addEventListener('popstate', () => { if (skip) { skip--; return; } layers.pop()?.(); });
export function layer(close: () => void): () => void {
  history.pushState({ ...mark(), d: depth() + 1, layer: true }, '');
  let open = true;
  const pop = () => { if (!open) return; open = false; close(); };
  layers.push(pop);
  return () => {
    if (!open) return;
    open = false;
    const i = layers.lastIndexOf(pop); if (i >= 0) layers.splice(i, 1);
    if (mark().layer) { skip++; history.back(); }
  };
}
