/**
 * 口语做到一半走了，回来接着：听后回答剩的那几句，每个话题聊到第几个问题、换成了哪几个词。
 * 只是「放在哪儿了」，不是学习记录：说出来没有记在复习里（review），哪天聊过哪个话题记在 kiwari.base。所以自己一个小键 kiwari.speak，不进备份、不同步，丢了重来就是。
 */
import type { Step } from '../grade';
import { V } from '../version';
import type { Picks, Turn } from './SpeakKit';

/** 一轮听后回答，停在第 at 句。list 里带着录音的地址，内容换了版本就不接了 */
export interface Round { day: number; step: Step; list: Turn[]; at: number; log: { id: string; ok: boolean | null }[]; good: string[] }
/** 一个话题：下一个是第几个问题（等于问题的个数，是剩下「连起来说」）；0 是从头，换成的词还留着。day 最近哪天 */
export interface Talked { at: number; picks: Picks; day: number }
interface Box { round?: Round & { v: string }; topics: Record<string, Talked>; /** 上回打开以后头一轮是哪几句 */ first?: string[] }

const KEY = 'kiwari.speak';
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const nat = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0;
const isTurn = (x: unknown): x is Turn => isObj(x) && typeof x.key === 'string' && typeof x.unit === 'string' && typeof x.scene === 'string' && typeof x.hint === 'string' && typeof x.from === 'string' && Array.isArray(x.more) && [x.them, x.p].every((p) => isObj(p) && typeof p.ja === 'string' && typeof p.recording === 'string');
const isRound = (x: unknown): x is Round & { v: string } => isObj(x) && nat(x.day) && nat(x.step) && nat(x.at) && Array.isArray(x.list) && x.list.every(isTurn) && x.at < x.list.length && Array.isArray(x.log) && x.log.every(isObj) && Array.isArray(x.good);
const picksOf = (x: unknown): Picks => Object.fromEntries(Object.entries(isObj(x) ? x : {}).flatMap(([k, p]) => (nat(Number(k)) && isObj(p) ? [[k, { ...(nat(p.swap) ? { swap: p.swap } : {}), ...(nat(p.alt) ? { alt: p.alt } : {}) }]] : [])));

/** 读坏了、不认识的，当没有 */
export function fixHalf(x: unknown): Box {
  if (!isObj(x)) return { topics: {} };
  const topics = Object.fromEntries(Object.entries(isObj(x.topics) ? x.topics : {}).flatMap(([id, t]): [string, Talked][] => (isObj(t) && nat(t.at) && nat(t.day) ? [[id, { at: t.at, day: t.day, picks: picksOf(t.picks) }]] : [])));
  return { topics, ...(isRound(x.round) ? { round: x.round } : {}), ...(Array.isArray(x.first) ? { first: x.first.filter((k) => typeof k === 'string') } : {}) };
}
const read = (): Box => { try { return fixHalf(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return { topics: {} }; } };
const write = (f: (b: Box) => Box) => { try { localStorage.setItem(KEY, JSON.stringify(f(read()))); } catch { /* 存不下：这回走完也一样，只是接不上 */ } };

/** 昨天、今天停下的那一轮，还是这一档的，才接着；再早的、换了档的，重新来一轮 */
export const roundLeft = (step: Step, today: number, from: Pick<Box, 'round'> = read()): Round | null => { const r = from.round; return r && r.v === V && r.step === step && r.at > 0 && today - r.day <= 1 && today >= r.day ? r : null; };
/** null：做完了，没有剩的 */
export const keepRound = (r: Round | null) => write(({ round: _, ...b }) => (r ? { ...b, round: { ...r, v: V } } : b));
/** 打开以后头一轮是哪几句：下回还是这几句，就换几句 */
export const firstRound = (): string[] => read().first ?? [];
export const keepFirst = (first: string[]) => write((b) => ({ ...b, first }));
export const topicsLeft = (): Record<string, Talked> => read().topics;
export const keepTopic = (id: string, t: Talked) => write((b) => ({ ...b, topics: { ...b.topics, [id]: t } }));
