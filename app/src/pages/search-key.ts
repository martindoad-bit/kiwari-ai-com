/**
 * 去搜索，键盘跟着就出来。iPhone 只在手指点下去的那一下让弹键盘，可搜索页要晚一点才画出来：
 * 先用一个看不见的框把键盘叫出来，搜索页的框一出来就接过去。别的手机、电脑上多这一下也没坏处
 */
import { go } from '../router';

export function openSearch() {
  const box = document.querySelector<HTMLInputElement>('.sr-box input'); if (box) { box.focus(); return; }
  const x = document.createElement('input');
  // 小于 16px，iPhone 会放大整页
  x.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0'; x.setAttribute('aria-hidden', 'true'); x.tabIndex = -1;
  document.body.append(x); x.focus({ preventScroll: true });
  x.addEventListener('blur', () => x.remove()); setTimeout(() => x.remove(), 3000);
  go('/search');
}
