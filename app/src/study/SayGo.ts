/** 从复述去别处：看原文、下一段。从哪进来的都一步到 */
import { useState } from 'react';
import { fitWant, poolOf } from '../engine';
import { advance, around, finish } from '../queue';
import { back, cameFrom, replace } from '../router';
import { getLearn } from '../store';
import { useHas } from '../useContent';

/** 退一条返回记录，退完了再做 f。直接换地址的话，换掉的是最上面那一条，下面那条还留着，要多按一次返回 */
export const afterBack = (f: () => void) => { addEventListener('popstate', f, { once: true }); };
const popThen = (f: () => void) => { afterBack(f); history.back(); };

/** 哪几段开着原文，由听一段那一页记着（pages/Listen.tsx 的 TEXT）。点的是「看原文」，回去就得开着 */
const openText = (id: string) => { try { const xs = (sessionStorage.getItem('kiwari.text') ?? '').split(' '); sessionStorage.setItem('kiwari.text', [...xs.filter((x) => x !== id), id].slice(-20).join(' ')); } catch { /* 存不了，回去再点一下 */ } };

export interface Ways { /** 从首页「昨天复述过的，再说一遍」来的 */ again: boolean; back(): void; text(): void; /** 后面没有了就没有 */ next?: () => void }
export function useWaysOut(id: string): Ways {
  const [from] = useState(() => cameFrom()?.split('?')[0] ?? null), has = useHas();
  const range = getLearn().range, flow = from === '/listen' && !!range, under = flow || !!from?.match(/^\/play\/([^/]+)(\/\d+)?$/) && from.split('/')[2] === id, again = from === '/';
  const next = (): (() => void) | undefined => {
    if (flow) {
      if (poolOf(fitWant(range)).length < 2) return undefined;
      // 那一条返回记录上记着刚才那一段，不擦掉的话，回去还是它
      return () => { finish(id); advance(getLearn(), range, Date.now(), [id], has); popThen(() => history.replaceState({ ...history.state, clip: undefined }, '')); };
    }
    const { ids, at } = around(id), to = at >= 0 ? ids[at + 1] : undefined;
    if (!to) return undefined;
    // 首页那几段是来再说一遍的，下一段也直接说
    if (again) return () => replace(`/play/${to}/say`);
    return under ? () => popThen(() => replace(`/play/${to}`)) : () => replace(`/play/${to}`);
  };
  return { again, back: () => back(`/play/${id}`), text: () => { openText(id); if (under) history.back(); else replace(`/play/${id}`); }, next: next() };
}
