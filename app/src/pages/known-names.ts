/** 每一问叫什么：'1.1-Q1' → 要不要袋子。没读到之前是 null，读不到是空的 */
import { useEffect, useState } from 'react';
import { getAsks } from '../content';
import { askName } from '../copy';

let got: Record<string, string> | null = null;
export function useAskNames(): Record<string, string> | null {
  const [names, set] = useState(got);
  useEffect(() => { if (got) return; let on = true; getAsks().then((xs) => { got = Object.fromEntries(xs.map((a) => [a.id, askName(a.intent)])); if (on) set(got); }, () => { if (on) set({}); }); return () => { on = false; }; }, []);
  return names;
}
