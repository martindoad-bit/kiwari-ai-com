/** 哪几处存在手机里；现在有没有网。首页的小标记、没网时哪儿能听，都看这里 */
import { useMemo, useSyncExternalStore } from 'react';
import { stored, useSaved, useSavedClips } from '../offline';

const sub = (f: () => void) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; };
export const useOnline = () => useSyncExternalStore(sub, () => navigator.onLine);
/** 整个存好了的几处（大场景的号）。只存了里面一件事的不算：点进去多半还是放不出来；单词和句子不是场景，也不算 */
export const useSavedScenes = (): number[] => useSaved().filter((x) => /^\d+$/.test(x)).map(Number).sort((a, b) => a - b);
/** 「听这些」要放的那张列表：没网时只剩存着的几段，写的段数、放的、列出来的都用它。有网，或者这里一段都没存，原样 */
export function useStored(ids: string[]): string[] { const on = useOnline(), have = useSavedClips(); return useMemo(() => stored(ids, on), [ids, on, have]); } // eslint-disable-line react-hooks/exhaustive-deps
