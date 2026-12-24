/** 问法拼起来的那些：每件事叫什么（1.1-Q1 → 问你要不要袋子）。别的都用不着，不去读 */
import { useEffect, useState } from 'react';
import { getUnit, unitOf } from '../content';

const NONE: Record<string, string> = {};
export function useIntents(id: string | undefined): Record<string, string> {
  const [x, set] = useState(NONE), arg = id && /^asks?\//.test(id) ? unitOf(id.split('/')[1]) : '';
  useEffect(() => {
    set(NONE); if (!arg) return;
    let on = true;
    getUnit(arg).then((u) => { if (on) set(Object.fromEntries(u.asks.map((a) => [a.id, a.intent]))); }, () => {});
    return () => { on = false; };
  }, [arg]);
  return x;
}
