// 【系统：记忆｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 新复习里答的一句，记回原来的卡上。纯函数，测试在 from.test.ts。
 * 哪天再来不看这里，那是 src/memory/ 排的。可是花（cards.ts 的 bloom）、「会办的事」（group.ts 的 unitState）、星（atlas/stars.ts）、「没听懂的」和「会了的」（list.ts、pages/lost-in、pages/known-in）都只看 learn.cards：不记回来，他在复习里答对了，那边永远不知道。
 */
import { dayNo } from '../engine/day';
import type { Grade } from '../store';
import type { Asked, Learn } from '../types';
import { answer, askKey, idOf, lineKey, noteKey, noteOf, placeOf, spotOf, topicOf } from './cards';
import { FROM } from './from';

/** 听着答的三种问法，考的是什么。补空考的是听清一个词，老的里没有这一种，不冒充别的 */
const KIND = new Map<string, Asked | undefined>([['mean', 'intent'], ['gap', undefined], ['back', 'reply']]);
/** 这一句原来在哪：1.1-Q1/0 一种问法，1.1-01/2 对话里的一句。单词、他要说的、手动添加又没有出处的，没有 */
function placeIn(learn: Learn, id: string): string | null {
  if (id.startsWith('s:')) return FROM.get(id) ?? null;
  if (id.startsWith('l:')) return idOf(id);
  const n = id.startsWith('n:') ? noteOf(learn, id) : undefined; return n?.kind === 'line' && n.from.clip ? `${n.from.clip}/${n.from.line}` : null;
}
/**
 * 每答一句叫一次，头一回答的就行，单词、他要说的也可以照样叫（原样还回来）。q 就是答题那边给的那一道，g 是打的分；跟 answer 一样，套在 store 的 update 里存。
 * 对得上哪一问的，记在那一问的卡上，跟以前在复习里答对一样算；对不上的，他收来的那张卡还在，就记在那张上。
 * 模糊（2：想了八秒、慢放过、蒙的）照慢着听的记：听懂了，可是开花、升星都不算这一回。
 * 同一句一天里再答一回，跟上一回一样的，不再记。
 */
export function reviewed(learn: Learn, q: { id: string; k: string }, g: Grade, now: number): Learn {
  const at = KIND.has(q.k) ? placeIn(learn, q.id) : null; if (!at) return learn;
  const { clip, line } = spotOf(`m:${at}`), topic = topicOf(learn, lineKey(clip, line)), ask = /-Q\d+$/.test(topic), key = ask ? askKey(topic) : [q.id, noteKey(`l:${at}`), lineKey(clip, line)].find((k) => learn.cards[k]); if (!key) return learn;
  const ok = g > 1, last = learn.cards[key]?.tried.filter((t) => t.day === dayNo(now) && placeOf(learn, key, t) === at).at(-1); if (last?.ok === ok) return learn;
  // 补空记在他自己的卡上，写明是听的：卡上要是他说的那句，不写就当成说出来了
  const kind = KIND.get(q.k) ?? (ask ? undefined : 'hear');
  return answer(learn, key, { ok, how: 'pick', ...(kind ? { kind } : {}), ...(topic === clip ? { v: line } : {}), at, pace: g === 2 ? 'slow' : learn.prefs.pace }, now);
}
