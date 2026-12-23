import { useCallback, useEffect, useState } from 'react';
import { getUnit } from './content';
import type { Unit } from './types';

/** 读一个小节：{unit, failed, retry} */
export function useUnit(id: string | null) {
  const [st, set] = useState<{ id: string | null; unit: Unit | null; failed: boolean }>({ id: null, unit: null, failed: false });
  const [n, bump] = useState(0);
  useEffect(() => {
    if (!id) return;
    let on = true;
    getUnit(id).then((unit) => on && set({ id, unit, failed: false }), () => on && set({ id, unit: null, failed: true }));
    return () => { on = false; };
  }, [id, n]);
  const retry = useCallback(() => { set({ id: null, unit: null, failed: false }); bump((x) => x + 1); }, []);
  return { unit: st.id === id ? st.unit : null, failed: st.id === id && st.failed, retry };
}
