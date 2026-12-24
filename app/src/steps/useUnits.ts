/** 这一页用哪几件事：地址里的那一件，或者 ?units=1.1,1.2 带来的几件。问法、一问一答、做题三页都用 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getUnit, UNITS } from '../content';
import { usePath } from '../router';
import type { Unit } from '../types';

export interface Units { ids: string[]; units: Unit[] | null; failed: boolean; retry(): void; /** 地址里 ? 后面的 */ q: URLSearchParams }
/** ids 是空的：地址写错了，没有这件事 */
export function useUnits(id: string): Units {
  const path = usePath(), q = useMemo(() => new URLSearchParams(path.split('?')[1] ?? ''), [path]), some = q.get('units');
  const key = [...new Set((some ? some.split(',') : [id]).filter((u) => Object.hasOwn(UNITS, u)))].join(), ids = useMemo(() => (key ? key.split(',') : []), [key]);
  const [st, set] = useState<{ key: string; units: Unit[] | null }>({ key: '', units: null }), [n, bump] = useState(0);
  useEffect(() => {
    if (!ids.length) return;
    let on = true;
    Promise.all(ids.map(getUnit)).then((units) => on && set({ key, units }), () => on && set({ key, units: null }));
    return () => { on = false; };
  }, [key, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const mine = st.key === key;
  return { ids, units: mine ? st.units : null, failed: mine && !st.units, retry: useCallback(() => { set({ key: '', units: null }); bump((x) => x + 1); }, []), q };
}
/** 去别的练习时，把带着的几件事一起带过去 */
export const withUnits = (path: string, ids: string[]) => (ids.length > 1 ? `${path}${path.includes('?') ? '&' : '?'}units=${ids.join()}` : path);
