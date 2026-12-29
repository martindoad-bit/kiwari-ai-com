/** 口语的「不方便出声」：点一次，听后回答、聊一个话题都算数；这回打开 App 期间都算，关了就忘。和文桑聊本来就能打字，不用它 */
import { useSyncExternalStore } from 'react';

let on = false;
const subs = new Set<() => void>(), sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const setQuiet = (x: boolean) => { if (on === x) return; on = x; subs.forEach((f) => f()); };
export const useQuiet = (): boolean => useSyncExternalStore(sub, () => on, () => false);
