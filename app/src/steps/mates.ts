/** 同一个地方别的事里的问：一件事里问得少，或者几问都说得通，三个选项凑不齐，从这里补 */
import { useEffect, useState } from 'react';
import { getAsks, sceneOf } from '../content';

export interface Mate { id: string; intent: string }
export async function matesOf(unit: string): Promise<Mate[]> {
  const near = new Set(sceneOf(unit)?.units ?? []); return (await getAsks()).filter((a) => a.unit !== unit && near.has(a.unit));
}
/** mates 是 null：还在读。读不到就是空的：凑不齐的那几句不考，别的照样练；一句都剩不下的，用 retry 再读一回 */
export function useMates(unit: string): { mates: Mate[] | null; retry(): void } {
  const [got, set] = useState<{ unit: string; xs: Mate[] } | null>(null), [n, bump] = useState(0);
  useEffect(() => { let on = true; matesOf(unit).catch((): Mate[] => []).then((xs) => on && set({ unit, xs })); return () => { on = false; }; }, [unit, n]);
  return { mates: got?.unit === unit ? got.xs : null, retry: () => { set(null); bump(n + 1); } };
}
