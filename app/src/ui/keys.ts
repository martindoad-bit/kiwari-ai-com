/** 电脑上的快捷键。按钮旁边的提示用 <Kbd>，只在有鼠标的设备上显示。 */
import { useEffect, useRef } from 'react';

/** 返回 false：这时候没有事可做，留给别的地方处理 */
export type Keys = Record<string, (() => void | false) | false | null | undefined>;
/** 正在打字、开着弹层、按着组合键，都不管；用 Tab 停在别的按钮上时，空格和回车仍然是按那个按钮 */
function mine(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || document.querySelector('[role=dialog]')) return false;
  const t = document.activeElement as HTMLElement | null;
  if (t?.matches('input,select,textarea,[contenteditable]')) return false;
  if (e.key !== ' ' && e.key !== 'Enter') return true;
  return !t?.matches('button:focus-visible:not([data-main]),[role=button]:focus-visible,a:focus-visible');
}
export function useKeys(map: Keys) {
  const now = useRef(map); now.current = map;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const f = now.current[e.key];
      if (!f || e.defaultPrevented || !mine(e)) return;
      if (e.repeat || f() !== false) e.preventDefault();
    };
    // 空格松开时浏览器会再按一次有焦点的按钮
    const up = (e: KeyboardEvent) => { if (e.key === ' ' && now.current[' '] && mine(e)) e.preventDefault(); };
    addEventListener('keydown', down); addEventListener('keyup', up);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); };
  }, []);
}
