// 【系统：答题】
/**
 * 「不方便出声」只有这一份，全 App 的页面都从这里拿（src/quiz 的门）：在哪儿点的都算，这回打开 App 期间都管，关了就忘。
 * 点了以后：什么都不自己响，点喇叭才响；要开口说的改成拼句；听的题先把假名摆出来。
 */
import { useSyncExternalStore } from 'react';
import { hush, stopOthers } from '../audio';

let on = false;
const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const isQuiet = (): boolean => on;
/** 点了，正在响的马上停。底下小播放条在放的对话不归它管 */
export const setQuiet = (x: boolean): void => { if (on === x) return; on = x; if (x) { hush(); stopOthers(); } subs.forEach((f) => f()); };
/** 现在是不是，和点一下换过来 */
export const useQuiet = (): [boolean, () => void] => [useSyncExternalStore(sub, isQuiet, isQuiet), turn];
const turn = () => setQuiet(!on);
