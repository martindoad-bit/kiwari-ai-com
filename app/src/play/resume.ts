// 【系统：播放｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/** 首页那张卡片上的键：接哪件事、哪一堆的哪一段。卡片上写的、点下去放的，都从这里拿。纯函数，测试在 resume.test.ts */
import { isLong } from '../engine';
import type { Learn, Pile } from '../types';
import type { DeckView } from './deck';
import { lastIn, lastStay, lastWay, stayOf } from './list';

/**
 * 拨着「稍难」，放的却是一段长对话：他从单子上点的，或者 V18 以前停下的（那时候长对话接在稍难后面）。当它是稍难里的一段：听到一半走了，回来接着它；放完，回到稍难。
 * 开关不替他拨（裁决 79）。dial 是放起那一段的时候开关在哪：后来他自己拨过的，就不算了，照他拨的来；不知道的，当没拨过
 */
export const isGuest = (id: string | undefined, level: Pile, dial: Pile | null): boolean => level === 'hard' && (dial === null || dial === level) && !!id && isLong(id);

/** way 键上写什么；level 放的是哪一堆；clip 「继续听」接的是哪一段，没停在哪的不写 */
export interface Resume { k: string; way: ReturnType<typeof lastWay>; level: Pile; clip?: string }
/** 他自己点进去的最近一处（list.ts 的 lastStay），照拨着的那一堆接；停在一段长对话中间的，看 isGuest。一处都没有是 null */
export function resumeOf(learn: Learn, { dial }: Pick<DeckView, 'dial'>): Resume | null {
  const k = lastStay(learn); if (!k) return null;
  // 停在开头的不算中间：那是上一段放完，自己记到下一段来的
  const last = lastIn(learn, k), level: Pile = last?.line && isGuest(last.clip, learn.prefs.level, dial) ? 'long' : learn.prefs.level;
  const way = lastWay({ ...learn, prefs: { ...learn.prefs, level } }, k), clip = way === 'resume' ? stayOf(learn, k, level)?.clip : undefined;
  return { k, way, level, ...(clip ? { clip } : {}) };
}
