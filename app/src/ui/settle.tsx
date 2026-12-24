/**
 * 换了一屏，按钮原地换了意思：他的手指比画面慢半拍，按的还是刚才那个。换了以后 0.4 秒里落下的手指不算（裁决 40）。
 *
 * 用法，两样选一样：
 *   <div {...useSettle(哪一屏)}>……</div>    key 一变就重新算；第一次出来也算换了。用 portal 放到底下去的按钮，只要写在这个 div 里面，也管得到
 *   <Settle on={哪一屏}><Btn … /></Settle>  不想多一层的时候用，不占位置
 *
 * 键盘、读屏按的不拦。手指在换之前就按下、换了才抬起来的，也不算。
 */
import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react';

export const SETTLE = 400;
/** 手指落下的时候，换过来够不够久了。from 是哪一刻换的 */
export const settled = (from: number, down: number): boolean => down >= from + SETTLE;

export function useSettle(key?: unknown) {
  const from = useRef(0), down = useRef(-1);
  useLayoutEffect(() => { from.current = performance.now(); }, [key]);
  return {
    onPointerDownCapture: () => { down.current = performance.now(); },
    // 键盘、程序按出来的 detail 是 0
    onClickCapture: (e: MouseEvent) => { if (e.detail && !settled(from.current, down.current)) { e.preventDefault(); e.stopPropagation(); } },
  };
}
export const Settle = ({ on, children }: { on?: unknown; children: ReactNode }) => <div style={{ display: 'contents' }} {...useSettle(on)}>{children}</div>;
