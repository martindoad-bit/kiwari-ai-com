import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deviceOf, wayOf, type Way } from './install';

const KIT = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
const IOS = `Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) ${KIT}`, MAC = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${KIT}`;
const DROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)', WV = 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A.240205.004; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/138.0.7204.63 Mobile Safari/537.36';
const SAFARI = `${IOS} Version/18.5 Mobile/15E148 Safari/604.1`, CHROME = `${DROID} Chrome/138.0.0.0 Mobile Safari/537.36`;
const way = (ua: string, o: { touch?: number; standalone?: boolean; prompt?: boolean } = {}) => wayOf({ ua, touch: 5, standalone: false, prompt: false, ...o });
const all = (want: Way, uas: Record<string, string>) => { for (const [name, ua] of Object.entries(uas)) expect(way(ua), name).toBe(want); };

describe('iPhone、iPad', () => {
  it('Safari。iPad 自称是 Mac，真的 Mac 不算', () => {
    all('safari', { iPhone: SAFARI, iPad: `${MAC} Version/18.5 Safari/605.1.15`, 老iPad: `Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) ${KIT} Version/12.1.2 Mobile/15E148 Safari/604.1` });
    expect(way(`${MAC} Version/18.5 Safari/605.1.15`, { touch: 0 })).toBeNull();
    expect([deviceOf(SAFARI, 5), deviceOf(MAC, 5), deviceOf(MAC, 0), deviceOf(CHROME, 5)]).toEqual(['iPhone', 'iPad', null, null]);
  });
  it('别的真浏览器从分享菜单加；iOS 16.4 以前的没有这一项，要去 Safari', () => {
    const chrome = 'CriOS/138.0.7204.53 Mobile/15E148 Safari/604.1';
    all('share', {
      Chrome: `${IOS} ${chrome}`, Edge: `${IOS} Version/18.0 EdgiOS/138.0.3351.65 Mobile/15E148 Safari/604.1`, Firefox: `${IOS} FxiOS/139.0 Mobile/15E148 Safari/605.1.15`,
      iPad上的Chrome: `${MAC} CriOS/138 Version/11.1.1 Safari/605.1.15`, 刚好够: `${IOS} ${chrome}`.replace('18_5', '16_4'),
    });
    expect(way(`${IOS} ${chrome}`.replace('18_5', '16_3_1'))).toBe('browser');
  });
  it('App 里打开的网页，先用浏览器打开；没点到名的 App 也认得出', () => {
    all('browser', {
      微信: `${IOS} Mobile/15E148 MicroMessenger/8.0.50(0x18003234) NetType/WIFI Language/zh_CN`, LINE: `${IOS} Mobile/15E148 Safari Line/15.9.0`,
      QQ: `${IOS} Mobile/15E148 QQ/9.1.75.614 V1_IPH_SQ_9.1.75_1_APP_A Pixel/1170 MiniAppEnable SimpleUISwitch/0 NetType/WIFI`, 微博: `${IOS} Mobile/15E148 Weibo (iPhone14,5__weibo__15.6.0__iphone__os18.5)`,
      Instagram: `${IOS} Mobile/15E148 Instagram 385.0.0.28.75 (iPhone14,5; iOS 18_5; zh_CN; zh-Hans; scale=3.00; 1170x2532; 749181454)`,
      Facebook: `${IOS} Mobile/15E148 [FBAN/FBIOS;FBAV/516.0.0.52.107;FBBV/743126543;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/18.5;FBSS/3;FBID/phone;FBLC/zh_CN;FBOP/5]`,
      X: `${IOS} Mobile/15E148 Safari/604.1 Twitter for iPhone/11.5`, 抖音: `${IOS} Mobile/15E148 aweme_35.1.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/zh Region/CN BytedanceWebview/d8a21c6`,
      小红书: `${IOS} Mobile/15E148 XiaoHongShu/8.85 NetType/WiFi`, 没点到名的: `${IOS} Mobile/15E148`, iPad上没点到名的: MAC,
    });
  });
});

describe('安卓', () => {
  it('给了弹窗就点一下，没给就从菜单加', () => {
    expect(way(CHROME, { prompt: true })).toBe('prompt');
    all('menu', {
      Chrome: CHROME, 三星: `${DROID} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`, Firefox: 'Mozilla/5.0 (Android 14; Mobile; rv:139.0) Gecko/139.0 Firefox/139.0',
      QQ浏览器: 'Mozilla/5.0 (Linux; U; Android 14; zh-cn; 23127PN0CC Build/UKQ1.230804.001) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/121.0.6167.71 MQQBrowser/16.2 Mobile Safari/537.36',
    });
  });
  it('App 里打开的网页', () => {
    all('browser', {
      微信: `${WV} XWEB/1300333 MMWEBSDK/20240404 MMWEBID/2307 MicroMessenger/8.0.49.2600(0x2800313B) WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64`,
      LINE: `${WV} Line/15.9.1/IAB`, Instagram: `${WV} Instagram 385.0.0.47.74 Android (34/14; 420dpi; 1080x2209; Google/google; Pixel 8; shiba; shiba; zh_CN; 744027031)`,
      Facebook: `${WV} [FB_IAB/FB4A;FBAV/516.0.0.52.63;IABMV/1;]`, 不带wv的微信: WV.replace('; wv', '') + ' MicroMessenger/8.0.49.2600(0x2800313B)', 没点到名的: WV,
    });
  });
});

it('电脑一律不提，给了弹窗也不提', () => {
  const pc = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';
  for (const os of ['Windows NT 10.0; Win64; x64', 'Macintosh; Intel Mac OS X 10_15_7', 'X11; CrOS x86_64 14541.0.0']) expect(way(`Mozilla/5.0 (${os}) ${pc}`, { touch: 0, prompt: true }), os).toBeNull();
  expect(way(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${pc}`, { touch: 10, prompt: true })).toBeNull();
});
it('已经从主屏幕打开的不提', () => {
  for (const ua of [SAFARI, `${IOS} Mobile/15E148`, MAC, CHROME]) expect(way(ua, { standalone: true, prompt: true })).toBeNull();
});

describe('页面拿到的', () => {
  let data: Map<string, string>, on: Record<string, (e?: unknown) => void>, bad: boolean, mode: string;
  /** 重新打开一次页面。now：这会儿页面看到的 */
  const open = async () => {
    vi.resetModules(); on = {};
    const m = await import('./install');
    const now = () => { let x!: ReturnType<typeof m.useInstall>; renderToString(createElement(() => { x = m.useInstall(); return null; })); return x; };
    return { ...m, now };
  };
  const ask = (outcome: string) => ({ preventDefault: vi.fn(), prompt: vi.fn(async () => {}), userChoice: Promise.resolve({ outcome }) });
  beforeEach(() => {
    data = new Map([['kiwari.17', '{"seal":17}']]); bad = false; mode = 'browser';
    const no = () => { if (bad) throw new Error('SecurityError'); };
    vi.stubGlobal('localStorage', { getItem: (k: string) => { no(); return data.get(k) ?? null; }, setItem: (k: string, v: string) => { no(); data.set(k, v); } });
    vi.stubGlobal('window', {}); vi.stubGlobal('navigator', { userAgent: CHROME, maxTouchPoints: 5 });
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === `(display-mode: ${mode})` }));
    vi.stubGlobal('addEventListener', (k: string, f: (e?: unknown) => void) => { on[k] = f; });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('关了就记住，只写自己的键', async () => {
    const a = await open(); expect(a.now()).toEqual({ way: 'menu', device: null, closed: false });
    a.closeInstall(); expect(a.now().closed).toBe(true);
    expect((await open()).now().closed).toBe(true);
    expect([...data.keys()]).toEqual(['kiwari.17', 'kiwari.install']); expect(data.get('kiwari.17')).toBe('{"seal":17}');
  });
  it('读不出、存不进都不报错，这次打开期间照样算关了', async () => {
    bad = true; const a = await open(); expect(a.now().closed).toBe(false);
    expect(a.closeInstall).not.toThrow(); expect(a.now().closed).toBe(true);
    bad = false; expect((await open()).now().closed).toBe(false);
  });
  it('弹窗来了就能点；答应了不再提，没答应就从菜单加；只弹一次', async () => {
    const a = await open(), yes = ask('accepted'); expect(await a.askInstall()).toBe(false);
    on.beforeinstallprompt(yes); expect(yes.preventDefault).toHaveBeenCalled(); expect(a.now().way).toBe('prompt');
    expect(await Promise.all([a.askInstall(), a.askInstall()])).toEqual([true, false]); expect(yes.prompt).toHaveBeenCalledTimes(1); expect(a.now().way).toBeNull();
    const b = await open(); on.beforeinstallprompt(ask('dismissed')); expect(await b.askInstall()).toBe(false); expect(b.now().way).toBe('menu');
    const c = await open(); on.beforeinstallprompt({ ...ask('accepted'), prompt: async () => { throw new Error('NotAllowedError'); } }); expect(await c.askInstall()).toBe(false); expect(c.now().way).toBe('menu');
  });
  it('从浏览器菜单里加好了，也不再提', async () => { const a = await open(); on.appinstalled(); expect(a.now().way).toBeNull(); });
  it('从主屏幕打开的：几种窗口都认，iPhone 看 navigator.standalone', async () => {
    for (mode of ['standalone', 'fullscreen', 'minimal-ui']) expect((await open()).now().way, mode).toBeNull();
    mode = 'browser'; vi.stubGlobal('navigator', { userAgent: `${IOS} Mobile/15E148`, maxTouchPoints: 5, standalone: true });
    expect((await open()).now()).toEqual({ way: null, device: 'iPhone', closed: false });
  });
  it('没有 window 也读得进来', async () => { vi.unstubAllGlobals(); expect((await open()).now()).toEqual({ way: null, device: null, closed: false }); });
});
