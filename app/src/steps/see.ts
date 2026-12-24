/** 揭开以后，字比原来的声波高，中文会掉到屏幕外面（字号「更大」、长句子）：自己卷上来一点。练一练、复习都用 */
import { useLayoutEffect, useRef } from 'react';

/** 放在揭开以后要看得见的那一块上。open 变成 true 的时候卷一次。装得下就整块都看得见；装不下，先保住最上面那句的日文和中文 */
export function useSee<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current, box = el?.closest<HTMLElement>('.taskbody'); if (!open || !el || !box) return;
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect(), over = r.bottom + 12 - b.bottom, room = r.top - 8 - b.top;
    if (over > 0 && room > 0) box.scrollBy({ top: Math.min(over, room), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }, [open]);
  return ref;
}
