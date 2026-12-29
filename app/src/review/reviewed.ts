// 【系统：记忆｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 新复习里答的一句，记回原来的卡上。纯函数，测试在 from.test.ts。
 * 哪天再来不看这里，那是 src/memory/ 排的。可是花（cards.ts 的 bloom）、「会办的事」（group.ts 的 unitState）、星（atlas/stars.ts）、「没听懂的」「没说出来的」和「会了的」（list.ts、pages/lost-in、pages/known-in）都只看 learn.cards：不记回来，他在复习里答对了，那边永远不知道。
 */
import { dayNo } from '../engine/day';
import type { Grade } from '../store';
import type { Asked, Learn } from '../types';
import { answer, askKey, idOf, laneOf, lineKey, noteKey, noteOf, openOf, placeOf, saidAs, spotOf, topicOf, type Result } from './cards';
import { FROM } from './from';

/** 新复习给的那一道，只看这几样。right 是对的那句日文 */
interface Asking { id: string; k: string; right?: { ja: string } }
/** 听着答的三种问法，考的是什么。补空考的是听清一个词，老的里没有这一种，不冒充别的 */
const EAR = new Map<string, Asked | undefined>([['mean', 'intent'], ['gap', undefined], ['back', 'reply']]);
/** 看着中文答的，都是考说（裁决 137）。选的、拼的是机器判的，没让他开口，记 pick；自己说、自己判的记 self。跟「换你说」「听后回答」记的一样 */
const SAY = new Map<string, Result['how']>([['pick', 'pick'], ['build', 'pick'], ['say', 'self']]);
/** 记在哪张卡上，记些什么 */
type Spot = Pick<Result, 'kind' | 'v' | 'ja'> & { key: string; at: string };
const isAsk = (topic: string) => /-Q\d+$/.test(topic);

/** 这一句原来在哪：1.1-Q1/0 一种问法，1.1-01/2 对话里的一句。单词、200 句里他要说的、手动添加又没有出处的，没有 */
function placeIn(learn: Learn, id: string): string | null {
  if (id.startsWith('s:')) return FROM.get(id) ?? null;
  if (id.startsWith('l:')) return idOf(id);
  const n = id.startsWith('n:') ? noteOf(learn, id) : undefined; return n?.kind === 'line' && n.from.clip ? `${n.from.clip}/${n.from.line}` : null;
}
/** 这一句自己的卡，有哪几张：收藏的在前，对话里那一句的在后 */
const cardsAt = (learn: Learn, id: string, at: string): string[] => { const { clip, line } = spotOf(`m:${at}`); return [id, noteKey(`l:${at}`), lineKey(clip, line)].filter((k) => learn.cards[k]); };
/** 听的：对得上哪一问的，记在那一问的卡上；对不上的，他收来的那张卡还在，就记在那张上 */
function heardOn(learn: Learn, { id, k }: Asking): Spot | null {
  const at = placeIn(learn, id); if (!at) return null;
  const { clip, line } = spotOf(`m:${at}`), topic = topicOf(learn, lineKey(clip, line)), ask = isAsk(topic), key = ask ? askKey(topic) : cardsAt(learn, id, at)[0]; if (!key) return null;
  // 补空记在他自己的卡上，写明是听的：卡上要是他说的那句，不写就当成说出来了
  const kind = EAR.get(k) ?? (ask ? undefined : 'hear'); return { key, at, ...(kind ? { kind } : {}), ...(topic === clip ? { v: line } : {}) };
}
/**
 * 说的：记在这一句「说」的那张卡上，没有卡的不记。
 * 对方问的话，他写成「想说」收着的，不记：那张卡跟那一问算一件事，记了，说不出口会把听的花打断。
 * 200 句里他要说的，跟他没说出来的一字不差：收来的那句就不另外考了（phrases/own.ts 的 twinned），只能在这儿说。过了，记回没说出来的那一句；没过的不记，200 句自己会再来，不是他收的。
 */
function saidOn(learn: Learn, { id, right }: Asking, how: Result['how'], ok: boolean): Spot | null {
  const at = placeIn(learn, id), ja = right?.ja, say = { kind: 'say' as const };
  // 「换你说」「听后回答」没过的，都记在对话里那一句的卡上，先找它
  if (at) { const key = cardsAt(learn, id, at).reverse().find((k) => !isAsk(topicOf(learn, k))); return key ? { key, at, ...say, ...(ja ? { ja } : {}) } : null; }
  if (!ok || !ja || !id.startsWith('s:')) return null;
  // 自己没说出来的，选对了、拼对了不算
  const key = saidAs(learn, ja).find((k) => openOf(learn, k).some((x) => x.lane === 'say' && (how === 'self' || x.pick))), own = key && placeOf(learn, key, say); return key && own ? { key, at: own, ...say } : null;
}
/**
 * 每答一句叫一次，头一回答的就行，单词也可以照样叫（原样还回来）。q 就是答题那边给的那一道，g 是打的分；跟 answer 一样，套在 store 的 update 里存。
 * 跟以前在复习里答的一样算。听的，记那一问：对了三天就开花。说的，记那一句：没说出来的，换一天说出来了，单子上当天写「说出来了」，第二天拿走；选错的，换一天选对了就写「答对了」。
 * 说的都不开花、不算星，选对的也不算：花问的是听懂没有，三句里选对又不等于说得出口（cards.ts 的 bloom，老规矩）。
 * 模糊（2：想了八秒、慢放过、蒙的、说得卡住了）照慢着听的记：算过了，可是开花、升星都不算这一回。
 * 同一句一天里再答一回，跟上一回一样的，不再记；听的说的各看各的。先选对、后来自己说出来了，不一样，照记。
 */
export function reviewed(learn: Learn, q: Asking, g: Grade, now: number): Learn {
  const ok = g > 1, say = SAY.get(q.k), how = say ?? 'pick', to = say ? saidOn(learn, q, say, ok) : EAR.has(q.k) ? heardOn(learn, q) : null; if (!to) return learn;
  const { key, ...what } = to, lane = say ? 'say' : 'ear', did = (learn.cards[key]?.tried ?? []).filter((t) => t.day === dayNo(now) && laneOf(learn, key, t) === lane && placeOf(learn, key, t) === to.at);
  if (did.slice(did.map((t) => t.ok).lastIndexOf(!ok) + 1).some((t) => t.how === how || t.how === 'self')) return learn;
  return answer(learn, key, { ok, how, ...what, pace: g === 2 ? 'slow' : learn.prefs.pace }, now);
}
