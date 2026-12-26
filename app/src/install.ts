/**
 * 添加到主屏幕：他现在用什么打开的、该怎么加、加了没有、首页那张卡片关过没有。只判断，字在 src/copy/，样子在 src/ui/。
 * 首页一定会读到这里，所以监听挂得早：安卓的安装弹窗（beforeinstallprompt）只通知一次，晚了就接不住。
 */
import { useSyncExternalStore } from 'react';

/** safari：iPhone／iPad 的 Safari。share：iPhone／iPad 上别的真浏览器（Chrome、Edge、Firefox），也能从分享菜单添加。browser：微信、LINE、Instagram 这类 App 里打开的网页，加不了，要先用浏览器打开（iPhone、安卓都算）。prompt：安卓，浏览器给了安装的弹窗，点一下就能加。menu：安卓别的浏览器，从菜单加 */
export type Way = 'safari' | 'share' | 'browser' | 'prompt' | 'menu';
export type Device = 'iPhone' | 'iPad' | null;

/** 自己带网页的 App。安卓的多半还带着「; wv」，iPhone 的多半没有「Safari/」，这里再点一遍名。QQ/ 是 QQ，MQQBrowser/ 是 QQ 浏览器，不是一回事 */
const APPS = /MicroMessenger|\bLine\/|\bQQ\/|Weibo|Instagram|Barcelona|FBAN|FBAV|FB_IAB|Twitter|XiaoHongShu|xhsdiscover|aweme|Bytedance|ByteLocale|musical_ly|trill_|AlipayClient|AliApp|DingTalk|baiduboxapp|BiliApp|zhihu|KAKAOTALK|Snapchat|Pinterest|LinkedInApp|\bGSA\//i;
/** 从括号后面到结尾只能有这几样：iPad 上的 Chrome 也带 Version/，前面多一个 CriOS/ */
const SAFARI = /\) Version\/[\d.]+ (Mobile\/\w+ )?Safari\/[\d.]+$/;
/** iOS 16.4 起，别的浏览器的分享菜单里才有「添加到主屏幕」。装成 Mac 的 iPad 看不出版本，当它够新 */
const canShare = (ua: string) => { const v = /OS (\d+)_(\d+)[_\d]* like Mac/.exec(ua); return /CriOS|EdgiOS|FxiOS/.test(ua) && (!v || +v[1] * 100 + +v[2] >= 1604); };

/** iPad 常常自称是 Mac，靠触屏认：真的 Mac 没有触屏 */
export const deviceOf = (ua: string, touch: number): Device =>
  /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'iPad' : null;

/** 纯函数。null：电脑，或者已经是从主屏幕打开的。iPhone 上认不出来的一律算 browser：先去 Safari 打开，总是对的 */
export const wayOf = ({ ua, touch, standalone, prompt }: { ua: string; touch: number; standalone: boolean; prompt: boolean }): Way | null => {
  if (standalone) return null;
  if (deviceOf(ua, touch)) return APPS.test(ua) ? 'browser' : SAFARI.test(ua) ? 'safari' : canShare(ua) ? 'share' : 'browser';
  if (!/Android/.test(ua)) return null;
  return APPS.test(ua) || /; wv\)/.test(ua) ? 'browser' : prompt ? 'prompt' : 'menu';
};

/* ---------- 现在怎么样 ---------- */
/** 自己的键，不进学习记录 */
const KEY = 'kiwari.install';
/** 浏览器给的安装弹窗，只能用一次。TypeScript 还没有它的类型 */
interface Ask extends Event { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
interface Install { way: Way | null; device: Device; closed: boolean }

const inApp = () => { try { return !!(navigator as { standalone?: boolean }).standalone || ['standalone', 'fullscreen', 'minimal-ui'].some((m) => matchMedia(`(display-mode: ${m})`).matches); } catch { return false; } };
const wasClosed = () => { try { return localStorage.getItem(KEY) !== null; } catch { return false; } };

const here = typeof window !== 'undefined' && typeof navigator !== 'undefined';
const ua = (here && navigator.userAgent) || '', touch = (here && navigator.maxTouchPoints) || 0;
/** 打开时看一次就够：之后网页自己进了全屏，不算「从主屏幕打开」 */
let added = here && inApp(), closed = here && wasClosed(), ask: Ask | null = null;
const look = (): Install => ({ way: wayOf({ ua, touch, standalone: added, prompt: !!ask }), device: deviceOf(ua, touch), closed });
let state = look();

const subs = new Set<() => void>();
const tell = () => { state = look(); subs.forEach((f) => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const get = () => state;

if (here && typeof addEventListener === 'function') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e as Ask; tell(); });
  addEventListener('appinstalled', () => { added = true; ask = null; tell(); });
}

/** 页面用。closed：他关过首页那张卡片。这次刚加好的，way 也变成 null */
export const useInstall = (): Install => useSyncExternalStore(sub, get, get);
/** 存不进去也算关了，只是下次打开还会出 */
export const closeInstall = () => { closed = true; try { localStorage.setItem(KEY, '1'); } catch { /* 这次打开期间记在内存里 */ } tell(); };
/** 只有 prompt 用：弹出浏览器自己的安装框。返回他加了没有。要在点按里直接叫，前面不能先等别的 */
export const askInstall = async (): Promise<boolean> => {
  const mine = ask; if (!mine) return false;
  ask = null; // 只能弹一次，连点两下不弹第二次；页面等他选完再变
  let yes = false;
  try { await mine.prompt(); yes = (await mine.userChoice).outcome === 'accepted'; } catch { /* 弹不出来，就从菜单加 */ }
  if (yes) added = true;
  tell();
  return yes;
};
