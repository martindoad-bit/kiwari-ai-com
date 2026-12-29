/**
 * 图鉴页（atlas/Atlas.tsx）。这里没有浏览器：页面画成一串字（renderToStaticMarkup）来看；effect 用假的 react 接住，画完再自己跑。
 * 最要紧的三样：图鉴不改学习记录；画出来的按得过的星，只升不降；图按地址取，页面上不写颜色、不写字。
 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UNITS } from '../content';
import { atlas } from '../copy/atlas';
import { signs } from '../copy/place';
import { dayNo } from '../engine/day';
import type { Awards } from '../store/awards';
import { emptyLearn } from '../store/shape';
import type { Asked, Card as Kept, Learn, Tried } from '../types';
import { AREAS, FOG, lookOf, picUrl, spotOf } from '../world/atlas';
import { pathOf } from '../world/names';

const KEY = 'kiwari.awards', FULL = 'kiwari.17', K16 = 'kiwari.16', K15 = 'kiwari.15';
const T = new Date(2026, 5, 30, 12).getTime();

/* 假记录的造法跟 atlas/stars.test.ts 一样 */
const on = (d: number) => new Date(2026, 5, d, 12).getTime(), D = (d: number) => dayNo(on(d));
const t = (d: number, v: number, ok = true, kind: Asked = 'intent'): Tried => ({ day: D(d), ok, how: 'pick', kind, v, pace: 'normal' });
const card = (d: number, tried: Tried[]): Kept => ({ from: 'drill', at: on(d), step: 1, due: D(d) + 3, tried });
/** 在这几个地方各听完一段 */
const been = (l: Learn, ...places: number[]): Learn => ({ ...l, clips: { ...l.clips, ...Object.fromEntries(places.map((no) => [Object.values(UNITS).find((u) => u.scene === no)!.clips[0].id, { heard: 1, at: on(1) }])) } });
/** 便利店一星：听完一段 */
const one = () => been(emptyLearn(), 1);
/** 便利店二星：三问隔天各连着两种没考过的说法都答对了，带没带袋子也没答反 */
const two = (): Learn => ({ ...one(), cards: { 'q:1.1-Q1': card(1, [t(1, 0), t(4, 2), t(4, 3), t(5, 6, true, 'yes')]), 'q:1.1-Q2': card(1, [t(1, 0), t(4, 3), t(4, 4)]), 'q:1.2-Q1': card(1, [t(1, 0), t(4, 1), t(4, 2)]) } });
/** 便利店三星：结账、自助收银的试 5 句都过了 */
const three = (): Learn => ({ ...two(), done: { '1.1': on(25), '1.3': on(25) } });
const A = (lv: 1 | 2 | 3) => ({ lv, rule: 1, at: Array.from({ length: lv }, () => T) });

let data: Map<string, string>, wrote: string[], hist: Record<string, unknown> | null, effects: (() => void)[];
/** 打开一次 App：带着这份学习记录、这些得过的星 */
async function start(learn?: Learn, awards?: Awards) {
  if (learn) data.set(FULL, JSON.stringify(learn));
  if (awards) data.set(KEY, JSON.stringify({ v: 1, got: awards }));
  vi.resetModules(); effects = [];
  // 没有浏览器：记录、星直接读现在的；effect 先接住
  vi.doMock('react', async (real) => ({ ...(await real<typeof import('react')>()), useSyncExternalStore: (_: unknown, get: () => unknown) => get(), useEffect: (f: () => void) => { effects.push(f); } }));
  const store = await import('../store'), got = await import('../store/awards'), page = await import('./Atlas');
  wrote = [];
  return { ...store, ...got, ...page };
}
type App = Awaited<ReturnType<typeof start>>;
/** 这一回画出来的样子。不跑 effect */
const draw = (app: App) => { effects = []; return renderToStaticMarkup(createElement(app.default)); };
/** 进图鉴页：画一回，再把 effect 跑掉。返回的是头一回画的 */
const enter = (app: App) => { const html = draw(app); for (const f of effects.splice(0)) f(); return html; };
/** 地图上的几处：盖着雾没有、读屏念什么、用了哪几张图、名牌 */
const spotsIn = (html: string) => [...html.matchAll(/<button[^>]*class="(at-spot[^"]*)"[^>]*aria-label="([^"]*)"[^>]*>(.*?)<\/button>/g)].map(([, cls, label, inner]) => ({ fog: cls.split(' ').includes('fog'), label, pics: pics(inner).filter((pic) => pic !== picUrl(FOG)), tag: /<b>([^<]*)<\/b>/.exec(inner)?.[1] }));
/** 分段上现在挑的是哪一片 */
const areaIn = (html: string) => /<button[^>]*aria-checked="true"[^>]*>([^<]*)<\/button>/.exec(html)?.[1];
const pics = (html: string) => [...html.matchAll(/<img[^>]*src="([^"]*)"/g)].map((m) => m[1]);
/** 一张卡 */
const cardOf = (app: App, place: string, got: 0 | 1 | 2 | 3, learn: Learn) => renderToStaticMarkup(createElement(app.Card, { place, got, learn, onClose: () => {} }));
const plain = (html: string) => html.replace(/<[^>]+>/g, '');
/** 卡上画面的那几行：雾的两句，或者现在这个样子的一句 */
const sayIn = (html: string) => { const m = /<p class="at-say">.*?<\/p>|<div class="at-say">.*?<\/div>/.exec(html)?.[0]; return m ? [...m.matchAll(/<p[^>]*>(.*?)<\/p>/g)].map((x) => plain(x[1])) : []; };
/** 卡上「下一阶段」那一块：标题、怎么来 */
const nextIn = (html: string) => { const m = /<div class="at-next">(.*?)<\/div>/.exec(html)?.[1]; if (!m) return null; const [title, how] = [...m.matchAll(/<p[^>]*>(.*?)<\/p>/g)].map((x) => plain(x[1])); return { title, how }; };
const storeArea = AREAS.find((a) => a.spots.some(({ place }) => place === '1'))!;
const ordinary = storeArea.spots.filter((s) => !s.levels)[0];
const fogLabels = (area: typeof storeArea) => area.spots.map((_, i) => atlas.fogAt(i + 1));
const countStars = (html: string) => [...html.matchAll(/lucide-star\b/g)].length;

beforeEach(() => {
  data = new Map(); wrote = []; hist = null;
  vi.useFakeTimers({ now: T });
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => { wrote.push(k); data.delete(k); }, setItem: (k: string, v: string) => { wrote.push(k); data.set(k, v); } });
  vi.stubGlobal('location', { hash: '#/atlas' });
  vi.stubGlobal('history', { get state() { return hist; }, replaceState: (s: Record<string, unknown>) => { hist = s; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock('react'); });

describe('图鉴不改学习记录', () => {
  it('带着一份有内容的学习记录打开页面：前后 getLearn() 是同一个对象，存着的那几份一个字没动，写过的只有星那一个键', async () => {
    const app = await start(been(three(), 4, 16));
    const was = app.getLearn(), disk = [FULL, K16, K15].map((k) => data.get(k));
    expect(Object.keys(was.clips).length).toBe(3); expect(Object.keys(was.cards).length).toBe(3);
    const copy = JSON.stringify(was);
    enter(app); enter(app);
    for (const p of ['1', '4', '16', '2']) cardOf(app, p, 1, app.getLearn());
    vi.advanceTimersByTime(60_000);
    expect(app.getLearn()).toBe(was); expect(JSON.stringify(app.getLearn())).toBe(copy);
    expect([FULL, K16, K15].map((k) => data.get(k))).toEqual(disk);
    expect([...new Set(wrote)]).toEqual([KEY]);
    // 星确实给了：上面不是什么都没做
    expect(Object.keys(app.getAwards()).sort()).toEqual(['1', '16', '4']);
  });
  it('页面的程序里，除了给星没有别的写法：不调改记录的函数，不碰存储，不认识复习', () => {
    const src = readFileSync(new URL('./Atlas.tsx', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(src).not.toMatch(/\b(update|setPrefs|replaceAll|restoreBackup|clearAll|clearAwards|joinAwards)\b/);
    expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|caches\b/);
    expect(src).not.toMatch(/from '\.\.\/(review|engine|play|steps|notes)/);
    expect([...src.matchAll(/\baward\(/g)].length).toBe(1);
  });
});

describe('给星：进了页面才给，只升不降', () => {
  it('算出来比得过的高，就给到那一级；没来过的不给', async () => {
    const app = await start(been(two(), 4));
    expect(app.getAwards()).toEqual({});
    enter(app);
    expect(app.getAwards()).toEqual({ 1: { lv: 2, rule: 1, at: [T, T] }, 4: { lv: 1, rule: 1, at: [T] } });
  });
  it('已经得过的不重给：再进一次，还是原来那一份，存储一次没写', async () => {
    const app = await start(been(two(), 4));
    enter(app);
    const had = app.getAwards(); wrote = [];
    vi.setSystemTime(T + 86400000); enter(app);
    expect(app.getAwards()).toBe(had); expect(wrote).toEqual([]);
  });
  it('得过三星，记录后来空了（规矩改了、换了手机）：星不收回，画的还是三星的样子', async () => {
    const app = await start(emptyLearn(), { 1: A(3), [ordinary.place]: A(1) });
    const html = enter(app), by = Object.fromEntries(spotsIn(html).map((s) => [s.tag ?? '', s]));
    expect(app.getAwards()).toEqual({ 1: A(3), [ordinary.place]: A(1) }); expect(wrote).toEqual([]);
    expect(by[signs[1]].pics).toEqual([picUrl('m-store-3')]); expect(by[signs[Number(ordinary.place)]].pics).toEqual([picUrl(ordinary.pic)]);
  });
  it('settle 只往上给：得过一星、现在够三星的给到三星，新来过的给一星，别的不动', async () => {
    const app = await start(been(three(), 4), { 1: A(1), 5: A(1) });
    app.settle(app.getLearn(), T + 5);
    expect(app.getAwards()).toEqual({ 1: { lv: 3, rule: 1, at: [T, T + 5, T + 5] }, 4: { lv: 1, rule: 1, at: [T + 5] }, 5: A(1) });
    const had = app.getAwards(); app.settle(app.getLearn(), T + 9);
    expect(app.getAwards()).toBe(had);
  });
});

describe('地图：画出来的永远是得过的', () => {
  it('全新的人：六处都在，都盖着雾，没有房子、没有名牌，读屏按顺序区分六处，保留未知', async () => {
    const app = await start(), html = enter(app), spots = spotsIn(html);
    expect(spots.length).toBe(6);
    for (const s of spots) expect(s).toMatchObject({ fog: true, pics: [], tag: undefined });
    expect(spots.map((s) => s.label)).toEqual(fogLabels(AREAS[0]));
    expect(pics(html).filter((pic) => pic === picUrl(FOG))).toHaveLength(6);
    expect(countStars(html)).toBe(0);
    for (const s of AREAS[0].spots) expect(html).not.toContain(signs[Number(s.place)]);
    expect(html).toContain(picUrl(FOG)); expect(html).toContain(picUrl(AREAS[0].pic));
  });
  it('来过的：房子，下面挂着名牌；没来过的还是雾', async () => {
    for (const area of AREAS) {
      hist = null;
      const here = area.spots.slice(0, 3);
      const app = await start(undefined, Object.fromEntries(here.map((s) => [s.place, A(1)])));
      const html = enter(app), spots = spotsIn(html);
      expect(spots.filter((s) => !s.fog).map((s) => [s.tag, s.pics])).toEqual(here.map((s) => [signs[Number(s.place)], [picUrl(s.pic)]]));
      // 不分几个样子的地方，读屏只念名字，不念星
      for (const s of here) if (!s.levels) expect(spots.find((x) => x.tag === signs[Number(s.place)])!.label).toBe(atlas.spot(signs[Number(s.place)]));
      expect(spots.filter((s) => s.fog).map((s) => [s.tag, s.pics])).toEqual([[undefined, []], [undefined, []], [undefined, []]]);
      expect(countStars(html)).toBe(here.some((s) => s.place === '1') ? 1 : 0);
    }
  });
  it('便利店得过几星就是第几个样子，读屏念那个样子的名字和几颗星', async () => {
    for (const lv of [1, 2, 3] as const) {
      const app = await start(undefined, { 1: A(lv) }), shop = spotsIn(enter(app)).find((s) => s.tag === signs[1])!;
      expect(shop.pics).toEqual([picUrl(`m-store-${lv}`)]); expect(countStars(draw(app))).toBe(lv);
      expect(shop.label).toBe(atlas.spot(signs[1], atlas.levels['1']![lv - 1], lv));
    }
  });
  it('星还没给的那一回，画的是雾，不是现算的；给了再画，才是房子', async () => {
    const app = await start(one());
    expect(spotsIn(draw(app)).every((s) => s.fog)).toBe(true);
    expect(spotsIn(enter(app)).every((s) => s.fog)).toBe(true);
    expect(spotsIn(draw(app)).filter((s) => !s.fog).map((s) => s.tag)).toEqual([signs[1]]);
  });
  it('刚升上来的（得过的比这一页上露出来的高）：房子出来了，那团雾还在、正在散；早就露出来的没有雾', async () => {
    const app = await start(), got: Record<string, 0 | 1 | 2 | 3> = { [ordinary.place]: 1, 1: 1 }, seen: Record<string, 0 | 1 | 2 | 3> = { [ordinary.place]: 1 };
    const html = renderToStaticMarkup(createElement(app.Land, { area: storeArea, got: (p) => got[p] ?? 0, seen: (p) => seen[p] ?? 0, onShown() {}, onOpen() {} }));
    const fogs = [...html.matchAll(/<span class="(at-fog[^"]*)"/g)].map(([, cls]) => cls);
    expect(spotsIn(html).filter((s) => !s.fog).map((s) => s.tag)).toEqual(storeArea.spots.filter((s) => got[s.place]).map((s) => signs[Number(s.place)]));
    expect(fogs).toHaveLength(storeArea.spots.length - 1);
    expect(fogs.every((f) => !f.includes('join'))).toBe(true);
    expect(fogs.filter((f) => f.includes('lift'))).toHaveLength(1);
    const buttons = [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1]);
    for (const [i, { place }] of storeArea.spots.entries()) {
      expect(buttons[i].includes(picUrl(FOG))).toBe(!seen[place]);
      expect(buttons[i].includes(' lift')).toBe(place === '1');
      expect(buttons[i].includes('class="new"')).toBe(place === '1');
    }
  });
  it('便利店换了样子（一星到三星）：没有雾，旧的那张盖在新的上面淡掉', async () => {
    const app = await start(), html = renderToStaticMarkup(createElement(app.Land, { area: storeArea, got: (p) => (p === '1' ? 3 : 0), seen: (p) => (p === '1' ? 1 : 0), onShown() {}, onOpen() {} }));
    expect(spotsIn(html).find((s) => !s.fog)!.pics).toEqual([picUrl('m-store-3'), picUrl('m-store-1')]);
    expect(html).toMatch(/<img class="old" src="\.\/art\/m-store-1\.webp"/); expect(html).not.toMatch(/at-fog[^"]* lift/);
  });
  it('进来以前就得过的，进来就是房子，不再演一遍散雾', async () => {
    const app = await start(one(), { 1: A(1), 4: A(1) }), html = enter(app);
    expect(html).not.toMatch(/class="new"|class="old"|at-fog[^"]* lift/);
  });
  it('每一处都照位置表摆：宽、左、底', async () => {
    const app = await start(), html = enter(app);
    for (const s of AREAS[0].spots) expect(html).toContain(`style="width:${s.width}%;left:${s.x}%;bottom:${100 - s.base}%"`);
    // 垫在底下的六块地也是：底图取不到，位置还在
    expect([...html.matchAll(/<i class="at-plot" style="([^"]*)"/g)].map((m) => m[1])).toEqual(AREAS[0].spots.map((s) => `width:${s.width}%;left:${s.x}%;bottom:${100 - s.base}%`));
  });
});

describe('一进来停在哪一片', () => {
  it('都没来过：第一片', async () => {
    const app = await start();
    expect(areaIn(enter(app))).toBe(atlas.areas.riverside); expect(app.startAt(() => false)).toBe('riverside');
  });
  it('第一次进来：只来过第二片，就在第二片；新变化优先于回退记录，给星后仍留在原处', async () => {
    hist = { atArea: AREAS[0].id };
    const area = AREAS[1], app = await start(been(emptyLearn(), Number(area.spots[0].place))), html = enter(app);
    expect(areaIn(html)).toBe(atlas.areas[area.id]); expect(html).toContain(picUrl(area.pic));
    expect(app.startAt((p) => area.spots.some((s) => s.place === p))).toBe(area.id);
    expect(areaIn(draw(app))).toBe(atlas.areas[area.id]);
    hist = null;
    expect(areaIn(draw(app))).toBe(atlas.areas[area.id]);
  });
  it('无变化时从地方页回来停在自己挑过的那一片；换标签再进图鉴也记得', async () => {
    hist = { atArea: 'business' };
    const app = await start(one(), { 1: A(1) }), html = enter(app);
    expect(areaIn(html)).toBe(atlas.areas.business); expect(html).toContain(picUrl('m-business'));
    expect(spotsIn(html).map((s) => s.label)).toEqual(fogLabels(AREAS[2]));
    hist = null;
    expect(areaIn(draw(app))).toBe(atlas.areas.business);
  });
  it('升星也算变化，优先回到便利店所在的街区', async () => {
    hist = { atArea: 'business' };
    const app = await start(two(), { 1: A(1) });
    expect(areaIn(enter(app))).toBe(atlas.areas[storeArea.id]);
    expect(draw(app)).not.toContain('at-fog lift');
  });
  it('三片都叫得出名字，分段上三个都在', async () => {
    const app = await start(), html = enter(app);
    for (const a of AREAS) expect(html).toContain(`>${atlas.areas[a.id]}</button>`);
    expect(html).toContain(`aria-label="${atlas.pick}"`);
  });
});

describe('全是雾的时候，地图下面的一句', () => {
  /** 那句小字出了没有 */
  const hintIn = (html: string) => /<p class="at-hint muted small">(.*?)<\/p>/.exec(html)?.[1].replace(/<[^>]+>/g, '');
  it('一处都没来过：出，摆在地图下面；换到哪一片都在', async () => {
    const app = await start(), html = enter(app);
    expect(hintIn(html)).toBe(atlas.hint);
    expect(html.indexOf('class="at-hint')).toBeGreaterThan(html.indexOf('</section>'));
    expect(html).toContain('class="page atlas hinted"');
    for (const id of ['harbor', 'business']) { hist = { atArea: id }; expect(hintIn(draw(app)), id).toBe(atlas.hint); }
  });
  it('来过任何一处就不出：哪怕眼前这一片六处全是雾', async () => {
    const app = await start(undefined, { [AREAS[1].spots[0].place]: A(1) });
    hist = { atArea: 'riverside' };
    const html = enter(app);
    expect(spotsIn(html).every((s) => s.fog)).toBe(true); expect(areaIn(html)).toBe(atlas.areas.riverside);
    expect(hintIn(html)).toBeUndefined(); expect(html).toContain('class="page atlas"');
  });
  it('刚听完就进来、星还没给的头一回画：也不出，不闪一下', async () => {
    const app = await start(one());
    expect(hintIn(draw(app))).toBeUndefined();
    enter(app); expect(hintIn(draw(app))).toBeUndefined();
  });
  it('得过星、记录后来空了：来过就是来过，不出', async () => {
    const app = await start(emptyLearn(), { 1: A(1) });
    expect(hintIn(enter(app))).toBeUndefined();
  });
});

describe('卡', () => {
  it('盖着雾的：只有雾和通用提示，读屏和视觉都不揭晓地点', async () => {
    const app = await start(), html = cardOf(app, '4', 0, emptyLearn());
    expect(html).toContain(`aria-label="${atlas.unvisited}"`); expect(html).not.toContain(signs[4]);
    expect(pics(html)).toEqual([picUrl(FOG)]);
    expect(sayIn(html)).toEqual([...atlas.mist]); expect(nextIn(html)).toBeNull();
    expect(html).toContain(`href="#${pathOf(4)}"`); expect(html).toContain(`>${atlas.go}</a>`);
  });
  it('来过的平常地方：名字、房子、按钮；没有画面，也没有下一阶段', async () => {
    const l = been(emptyLearn(), 4), app = await start(l), html = cardOf(app, '4', 1, l);
    expect(pics(html)).toEqual([picUrl('m-station')]); expect(sayIn(html)).toEqual([]); expect(nextIn(html)).toBeNull();
    expect(html).toContain(`href="#${pathOf(4)}"`);
  });
  it('每个地方的卡只有一个入口，雾中和到访以后都能进，雾中绝不露名', async () => {
    const app = await start();
    for (const area of AREAS) for (const { place } of area.spots) {
      for (const got of [0, 1] as const) {
        const html = cardOf(app, place, got, emptyLearn()), title = signs[Number(place)];
        expect(html, place).toContain(`href="#${pathOf(Number(place))}"`);
        expect(html, place).toContain(`<h2 class="h2">${got ? title : atlas.unvisited}</h2>`);
        if (!got) expect(html).not.toContain(title);
        expect(countStars(html)).toBe(place === '1' ? got : 0);
        expect([...html.matchAll(/class="btn primary/g)]).toHaveLength(1);
      }
    }
  });
  it('便利店：只露出当前样子、名字和对应的星，未到访时只有雾', async () => {
    const shop = spotOf('1')!, names = atlas.levels['1']!, app = await start();
    for (const got of [0, 1, 2, 3] as const) {
      const html = cardOf(app, '1', got, emptyLearn());
      expect(pics(html)).toEqual([picUrl(lookOf(shop, got))]);
      expect(countStars(html)).toBe(got);
      for (const [i, n] of names.entries()) expect(html.replace(/<[^>]+>/g, "").includes(n)).toBe(i + 1 === got);
    }
  });
  it('便利店的画面：得过几星就是哪一句，跟记录够不够没关系；雾的卡出的是雾', async () => {
    const app = await start(), scenes = atlas.scenes['1']!;
    for (const l of [emptyLearn(), one(), three()]) {
      expect(sayIn(cardOf(app, '1', 0, l))).toEqual([...atlas.mist]);
      for (const got of [1, 2, 3] as const) expect(sayIn(cardOf(app, '1', got, l))).toEqual([scenes[got - 1]]);
    }
  });
  it('便利店的下一阶段：单独一块，排在画面后面、按钮前面；一星说二星，二星说三星；雾里、三星、记录不全整块不出', async () => {
    const app = await start(), { starsOf } = await import('./stars');
    const at = (l: Learn, got: 0 | 1 | 2 | 3) => nextIn(cardOf(app, '1', got, l));
    for (const [l, got] of [[one(), 1], [two(), 2]] as const) {
      expect(at(l, got)).toBeTruthy(); expect(at(l, got)).toEqual(atlas.next('1', starsOf(l, '1'), got));
      const html = cardOf(app, '1', got, l), order = ['at-level', 'at-say', 'at-next', 'btn primary'].map((c) => html.indexOf(`class="${c}`));
      expect(order.every((x) => x > 0)).toBe(true); expect(order).toEqual([...order].sort((x, y) => x - y));
    }
    expect(at(one(), 1)).not.toEqual(at(two(), 2));
    for (const [l, got] of [[emptyLearn(), 0], [three(), 3], [one(), 3], [emptyLearn(), 2]] as const) {
      expect(at(l, got)).toBeNull(); expect(cardOf(app, '1', got, l)).not.toContain('at-next');
    }
  });
  it('卡上只有一个绿按钮；没有这个地方就不出卡', async () => {
    const app = await start(), html = cardOf(app, '1', 1, one());
    expect([...html.matchAll(/class="btn primary/g)].length).toBe(1);
    expect(cardOf(app, '0', 0, emptyLearn())).toBe(''); expect(cardOf(app, '99', 0, emptyLearn())).toBe('');
  });
});

describe('图和颜色', () => {
  it('图都按地址取（picUrl），不 import：页面上出现的每一张都是 ./art/m-*.webp', async () => {
    const app = await start(undefined, { 1: A(2), 4: A(1) }), all = [...pics(enter(app)), ...pics(cardOf(app, '1', 2, emptyLearn())), ...pics(cardOf(app, '4', 1, emptyLearn()))];
    expect(all.length).toBe(AREAS[0].spots.length + 3);
    for (const p of all) expect(p).toMatch(/^\.\/art\/m-[a-z0-9-]+\.webp$/);
    for (const f of ['./Atlas.tsx', './Atlas.css']) expect(readFileSync(new URL(f, import.meta.url), 'utf8'), f).not.toMatch(/\.(webp|png|jpe?g|svg|gif)\b|url\(/);
  });
  it('每一张图都没有替代的字，取不到就收起来：不留破图标', async () => {
    const app = await start(undefined, { 1: A(2) }), html = enter(app) + cardOf(app, '1', 2, emptyLearn());
    for (const [img] of html.matchAll(/<img[^>]*>/g)) expect(img).toContain('alt=""');
    const src = readFileSync(new URL('./Atlas.tsx', import.meta.url), 'utf8');
    expect([...src.matchAll(/<img\b/g)].length).toBe([...src.matchAll(/<img\b(?:(?!\/>)[\s\S])*?onError=\{gone\}/g)].length);
  });
  it('样式里不写颜色值：只用零件给的变量', () => {
    const css = readFileSync(new URL('./Atlas.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.match(/#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi)).toBeNull();
    expect(css.match(/[:\s,(](white|black|red|green|blue|gr[ae]y|silver|orange|yellow|pink|purple|brown|beige|ivory|gold|tan)\b/gi)).toBeNull();
    // 用到的变量都是 ui/base.css 里有的，或者自己这一页定的
    const base = readFileSync(new URL('../ui/base.css', import.meta.url), 'utf8') + readFileSync(new URL('../pages/ca-kit.css', import.meta.url), 'utf8');
    for (const [, v] of css.matchAll(/var\((--[\w-]+)/g)) expect(base.includes(`${v}:`) || css.includes(`${v}:`) || v === '--to', v).toBe(true);
  });
});
