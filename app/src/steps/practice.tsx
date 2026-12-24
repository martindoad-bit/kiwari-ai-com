/** 到处都用的小东西：拼 class、快捷键提示、场合怎么换行、离开时做一次 */
import { Fragment, useEffect, useRef, type ReactNode } from 'react';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/** 离开这一步时做一次（点叉、按返回键都算）。等一下再做：开发时 React 会假装离开一次，一恢复就被当成走了 */
export function useLeave(f: () => void) {
  const last = useRef(f); last.current = f;
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; queueMicrotask(() => { if (!here.current) last.current(); }); }; }, []);
}

/** 快捷键提示，只在有鼠标的设备上显示 */
export const Kbd = ({ children }: { children: ReactNode }) => <kbd aria-hidden="true">{children}</kbd>;

/** 场合：尽量在标点后面换行；一行放不下，只在提前切好的地方断（clip.seg 里的「|」），不把词拆开。「早上，」这样很短的跟后面连着 */
export const Clauses = ({ seg }: { seg: string }) => {
  const list: string[] = [];
  for (const x of seg.match(/[^，。；：！？]+[，。；：！？」|]*/g) ?? [seg]) { const last = list.at(-1); if (last !== undefined && last.replaceAll('|', '').length < 5) list[list.length - 1] = last + x; else list.push(x); }
  return <>{list.map((x, i) => <span key={i} className={seg.includes('|') ? 'keep' : undefined}>{x.split('|').map((w, k) => <Fragment key={k}>{k ? <wbr /> : null}{w}</Fragment>)}</span>)}</>;
};
