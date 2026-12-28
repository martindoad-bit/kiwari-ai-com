/** 组件里读内容：段落、词典、反查表 */
import { useCallback, useEffect, useState } from 'react';
import { getClip, getHas, getRefs, getSays, getWords, LONGS, unitOf } from './content';
import type { Has } from './engine';
import { calm } from './quiet';
import type { Clip, Say, Word } from './types';

/** 读一段对话：{clip, failed, missing, retry} */
export function useClip(id: string | null) {
  const [st, set] = useState<{ id: string | null; clip: Clip | null; failed: boolean; missing: boolean }>({ id: null, clip: null, failed: false, missing: false });
  const [n, bump] = useState(0);
  useEffect(() => {
    if (!id) return;
    let on = true;
    getClip(id).then((clip) => on && set({ id, clip, failed: false, missing: !clip }), () => on && set({ id, clip: null, failed: true, missing: false }));
    return () => { on = false; };
  }, [id, n]);
  const retry = useCallback(() => { set({ id: null, clip: null, failed: false, missing: false }); bump((x) => x + 1); }, []);
  const now = st.id === id;
  return { clip: now ? st.clip : null, failed: now && st.failed, missing: now && st.missing, retry };
}
function useOnce<T>(get: () => Promise<T>, or: T): T {
  const [x, set] = useState<T>(() => or);
  useEffect(() => { let on = true; get().then((v) => on && set(() => v), () => {}); return () => { on = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return x;
}
/** 读到之前是 null。now：这一页马上要用；不写就等第一段录音出了声再读，点词时词卡自己会马上读 */
export const useWords = (now?: true) => useOnce<Record<string, Word> | null>(() => (now ? getWords() : calm(getWords)), null);
export const useSays = () => useOnce<Record<string, Say> | null>(getSays, null);
export const useRefs = () => useOnce<Record<string, string[]> | null>(getRefs, null);
const NONE: Has = () => new Set();
/** 一段里有哪些词和说法。没读到时什么都没有，不挡着用 */
export const useHas = () => useOnce<Has>(getHas, NONE);

/** 这一段是哪个小节的。长对话的编号（5.L53）里没有小节，去目录里查 */
const homeOf = (id: string) => LONGS.find((l) => l.id === id)?.units[0] ?? unitOf(id);
/** 「别的对话里也有」：同一个词、说法出现的句子，不要 not 这一段，优先听过的，最多 n 句 */
export async function elsewhere(key: string, not: string, heard: (clip: string) => boolean, n = 3): Promise<{ clip: Clip; line: number }[]> {
  const refs = (await getRefs())[key] ?? [], seen = new Set<string>([not]);
  const at = refs.map((r) => ({ id: r.split('/')[0], line: Number(r.split('/')[1]) })).filter((r) => !seen.has(r.id) && seen.add(r.id)).sort((a, b) => Number(heard(b.id)) - Number(heard(a.id)));
  // 别三句都出自同一个小节
  const units = new Set<string>(), first = at.filter((r) => !units.has(homeOf(r.id)) && units.add(homeOf(r.id))), out: { clip: Clip; line: number }[] = [], said = new Set<string>();
  for (const r of [...first, ...at.filter((x) => !first.includes(x))]) {
    if (out.length >= n) break;
    const clip = await getClip(r.id), l = clip?.lines[r.line];
    if (clip && l && !said.has(l.ja)) { said.add(l.ja); out.push({ clip, line: r.line }); }
  }
  return out;
}
