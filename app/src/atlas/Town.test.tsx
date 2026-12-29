/**
 * 图鉴的两条新街（atlas/Town.tsx）。跟 Atlas.test.tsx 一样没有浏览器：页面画成一串字来看，effect 接住了自己跑。
 * 最要紧的四样：老三条街一点不变；没盖好的不能看着像盖好了；新盖好的头一回认得出、只新一回；看过没有那个小键坏了、存不了，页面照样开。
 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { atlas } from '../copy/atlas';
import { progress } from '../copy/progress';
import { towns } from '../copy/towns';
import { dayNo } from '../engine/day';
import { BUILD, HOUSES } from '../progress/build';
import { AREAS, FOG, picUrl, TOWNS } from '../world/atlas';

// 每一条都重新打开好几次 App，机器忙的时候慢
vi.setConfig({ testTimeout: 60_000 });
const KEY = 'kiwari.towns', T = new Date(2026, 5, 30, 12).getTime(), [snow, fuji] = TOWNS;
const A = (lv: 1 | 2 | 3) => ({ lv, rule: 1, at: Array.from({ length: lv }, () => T) });
let data: Map<string, string>, wrote: string[], hist: Record<string, unknown> | null, effects: (() => void)[], hash: string, full: boolean;

/** 一共练了几分钟，昨天练的 */
const spent = (min: number) => { data.set('kiwari.time', JSON.stringify({ v: 1, got: { me: 'aaaaaaaa', days: { [dayNo(T) - 1]: { aaaaaaaa: { hear: min * 40, quiz: min * 20 } } } } })); };
/** 打开一次 App */
async function start({ min = 0, seen, awards, on = true }: { min?: number; seen?: unknown; awards?: Record<string, unknown>; on?: boolean } = {}) {
  spent(min);
  if (seen !== undefined) data.set(KEY, typeof seen === 'string' ? seen : JSON.stringify(seen));
  if (awards) data.set('kiwari.awards', JSON.stringify({ v: 1, got: awards }));
  vi.resetModules(); effects = [];
  vi.doMock('react', async (real) => ({ ...(await real<typeof import('react')>()), useSyncExternalStore: (_: unknown, get: () => unknown) => get(), useEffect: (f: () => void) => { effects.push(f); } }));
  if (on) vi.doUnmock('../flags'); else vi.doMock('../flags', async (real) => { const { FLAGS } = await real<typeof import('../flags')>(); return { FLAGS: { ...FLAGS, towns: false } }; });
  const page = await import('./Atlas'), town = await import('./Town'), { build } = await import('../progress'), store = await import('../store');
  wrote = [];
  return { ...page, ...town, build, ...store };
}
/** 刚在这个地方听完一段，图鉴还没打开过 */
async function heard(place: number) {
  const { UNITS } = await import('../content'), { emptyLearn } = await import('../store/shape'), clip = Object.values(UNITS).find((u) => u.scene === place)!.clips[0].id;
  data.set('kiwari.17', JSON.stringify({ ...emptyLearn(), clips: { [clip]: { heard: 1, at: T } } }));
}
type App = Awaited<ReturnType<typeof start>>;
const draw = (app: App) => { effects = []; return renderToStaticMarkup(createElement(app.default)); };
/** 进图鉴页：画一回，再把 effect 跑掉。返回的是头一回画的 */
const enter = (app: App) => { const html = draw(app); for (const f of effects.splice(0)) f(); return html; };
const plain = (html: string) => html.replace(/<[^>]+>/g, '');
const streetIn = (html: string) => /<button[^>]*aria-checked="true"[^>]*>([^<]*)<\/button>/.exec(html)?.[1];
const mapIn = (html: string) => /<section class="at-map.*?<\/section>/.exec(html)![0];
const boardIn = (html: string) => { const m = /<div class="at-board">(.*?)<\/div>/.exec(html); return m && [...m[1].matchAll(/<p[^>]*>(.*?)<\/p>/g)].map((x) => plain(x[1])); };
/** 街上的几块地：读屏念什么、几张图、名牌、记号 */
const lots = (html: string) => [...mapIn(html).matchAll(/<button[^>]*aria-label="([^"]*)"[^>]*>(.*?)<\/button>/g)].map(([, label, x]) => ({ label, pics: [...x.matchAll(/<img[^>]*src="([^"]*)"/g)].map((m) => m[1]), tag: /<b>([^<]*)<\/b>/.exec(x)?.[1], fresh: x.includes('at-sign fresh') && x.includes('risen'), going: x.includes('at-sign going') }));
const at = (min: number, id: 'snow' | 'fuji', seen: unknown = HOUSES) => { hist = { atArea: id }; return start({ min, seen }).then(enter); };
const cardOf = (app: App, town: typeof snow, id: string, min: number) => renderToStaticMarkup(createElement(app.TownCard, { town, id, built: app.build(min * 60), time: { total: { hear: min * 40, say: 0, quiz: min * 20, all: min * 60 } } as never, onClose: () => {} }));
const name = (id: string) => towns.houses[id].name;

beforeEach(() => {
  data = new Map(); wrote = []; hist = null; hash = '#/atlas'; full = false;
  vi.useFakeTimers({ now: T });
  vi.stubGlobal('localStorage', { getItem: (k: string) => { if (full && k === KEY) throw new Error('no'); return data.get(k) ?? null; }, removeItem: (k: string) => { wrote.push(k); data.delete(k); }, setItem: (k: string, v: string) => { if (full && k === KEY) throw new Error('full'); wrote.push(k); data.set(k, v); } });
  vi.stubGlobal('location', { get hash() { return hash; } });
  vi.stubGlobal('history', { get state() { return hist; }, replaceState: (s: Record<string, unknown>) => { hist = s; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock('react'); vi.doUnmock('../flags'); });

describe('老三条街一点不变', () => {
  const states = { 全雾: {}, 来过几处: { 1: A(1), 4: A(1), 5: A(1) }, 便利店三星: { 1: A(3) } };
  it('开关关了：只有三条街，地址里写了新街也不去，新街的键不碰', async () => {
    hash = '#/atlas?town=snow';
    const app = await start({ min: 700, on: false }), html = enter(app);
    expect([...html.matchAll(/role="radio"[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual(AREAS.map((a) => atlas.areas[a.id]));
    expect(html).not.toMatch(/at-five|at-town|at-board/); expect(streetIn(html)).toBe(atlas.areas.riverside); expect(wrote).not.toContain(KEY);
  });
  it('开着、关着，三条街画出来的地图一字不差；练了多久跟它们没关系', async () => {
    for (const [tag, awards] of Object.entries(states)) for (const { id } of AREAS) {
      const maps: string[] = [];
      for (const [on, min] of [[false, 0], [true, 0], [true, 700]] as const) { hist = { atArea: id }; maps.push(mapIn(enter(await start({ min, awards, on, seen: HOUSES })))); }
      expect(maps[1], `${tag} ${id}`).toBe(maps[0]); expect(maps[2], `${tag} ${id}`).toBe(maps[0]);
      expect(maps[0]).not.toMatch(/class="at-sign[^"]*"><svg/);
    }
  });
  it('新街的样式只管新街：每一条都认着只有新街才有的名字', () => {
    const css = readFileSync(new URL('./Atlas.css', import.meta.url), 'utf8'), [, mine] = css.split('两条新街（Town.tsx）');
    const heads = [...mine.replace(/^.*?\*\//, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\}/g, '').replace(/@(media|container)[^{]*\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(/,(?![^(]*\))/)).map((x) => x.trim()).filter(Boolean);
    expect(heads.length).toBeGreaterThan(15);
    for (const h of heads) expect(h).toMatch(/at-(five|town|board|spent)|\.(plan|part|risen|plot|going|fresh)\b|^\.at-sign>svg$/);
  });
});

describe('一栋一栋盖出来', () => {
  it('左右滑得到：接在老三条街后面，雪灯坂、藤见温泉', async () => {
    const html = enter(await start());
    expect([...html.matchAll(/role="radio"[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual([...AREAS.map((a) => atlas.areas[a.id]), towns.names.snow, towns.names.fuji]);
    expect(streetIn(html)).toBe(atlas.areas.riverside);
  });
  it('一栋都没有：第一块地是下一栋，别的是空地；没有雾、没有星、没有问号', async () => {
    hist = { atArea: 'snow' }; const html = enter(await start());
    expect(lots(html)).toEqual([{ label: `${name('tram')} ${towns.next(1800)}`, pics: [picUrl('m-tram'), picUrl('m-tram')], tag: name('tram'), fresh: false, going: true }, ...Array.from({ length: 4 }, () => ({ label: towns.lot, pics: [], tag: undefined, fresh: false, going: false }))]);
    expect(html).not.toContain(picUrl(FOG)); expect(html).not.toMatch(/at-stars|at-fog|circle-question|circle-help/);
    expect(boardIn(html)).toEqual([towns.next(1800), towns.how]);
    expect(data.has(KEY)).toBe(false);
  });
  it('每一档都对：盖好的有房子和名牌，正好一块写着下一栋，两条街加起来跟 progress 算的一样', async () => {
    for (const [n, min] of [0, ...BUILD].entries()) {
      const both = [...lots(await at(min, 'snow')), ...lots(await at(min, 'fuji'))];
      expect(both.map((x) => (x.going ? 'going' : x.tag ? 'up' : 'lot')), String(min)).toEqual(HOUSES.map((_, i) => (i < n ? 'up' : i === n ? 'going' : 'lot')));
      expect(both.some((x) => x.fresh)).toBe(false);
    }
  });
  it('后面那条没轮到：看得见，说得清等什么；轮到了、盖满了、都盖满了，各说各的', async () => {
    const wait = await at(100, 'fuji'); expect(mapIn(wait)).toContain('at-town later'); expect(boardIn(wait)).toEqual([towns.later]); expect(wait).toContain(picUrl('m-fuji'));
    const turn = await at(400, 'fuji'); expect(mapIn(turn)).not.toContain('later'); expect(boardIn(turn)![0]).toBe(towns.next((BUILD[5] - 400) * 60));
    expect(boardIn(await at(400, 'snow'))).toEqual([towns.full]);
    for (const id of ['snow', 'fuji'] as const) expect(boardIn(await at(1800, id))).toEqual([towns.done]);
  });
  it('没盖好的不能看着像盖好了：差一秒也没到最矮那栋的屋顶；一点没练，一点没有；越练越高', async () => {
    const app = await start(), TOP = 24, cut = (secs: number) => Number(/inset\(([\d.]+)%/.exec(renderToStaticMarkup(createElement(app.TownLand, { town: snow, built: app.build(secs), fresh: () => false, first: false, onOpen() {} })))![1]);
    expect(cut(0)).toBe(90); expect(cut(1799)).toBeGreaterThan(TOP + 4);
    const cuts = [0, 300, 900, 1500, 1799].map(cut); expect(cuts).toEqual([...cuts].sort((a, b) => b - a)); expect(new Set(cuts).size).toBe(cuts.length);
    BUILD.forEach((min, i) => { const from = BUILD[i - 1] ?? 0; expect(app.partOf(app.build(from * 60))).toBe(0); expect(app.partOf(app.build((from + min) * 30))).toBeCloseTo(.5); });
    expect(app.partOf(app.build(1800 * 60))).toBe(1);
  });
});

describe('新盖好的，头一回看得见是新的', () => {
  it('打开就停在那条街，有记号，说出是哪栋；再打开就不新了', async () => {
    const seen = ['tram'], html = enter(await start({ min: 100, seen, awards: { 1: A(1) } }));
    expect(streetIn(html)).toBe(towns.names.snow); expect(lots(html).map((x) => x.fresh)).toEqual([false, true, false, false, false]);
    expect(boardIn(html)).toEqual([towns.fresh(name('hotel')), towns.next(1200)]); expect(JSON.parse(data.get(KEY)!)).toEqual(['tram', 'hotel']);
    hist = null; const again = enter(await start({ min: 100, awards: { 1: A(1) } }));
    expect(streetIn(again)).toBe(atlas.areas.riverside); expect(wrote).not.toContain(KEY);
  });
  it('早就练了很久的人头一回见到新街：好几栋一起新，不一栋一栋念，写清怎么来的', async () => {
    expect(boardIn(await at(100, 'snow', []))).toEqual([towns.fresh(`${name('tram')}和${name('hotel')}`), towns.next(1200), towns.how]);
    expect(boardIn(await at(300, 'snow', []))).toEqual([towns.next(75 * 60), towns.how]);
    const all = await at(700, 'snow', []); expect(boardIn(all)).toEqual([towns.full, towns.how]); expect(lots(all).every((x) => x.fresh)).toBe(true);
    // 只看了雪灯坂，温泉那边的还是新的
    expect(JSON.parse(data.get(KEY)!)).toEqual(snow.spots.map((h) => h.id));
    hist = null; const next = enter(await start({ min: 700 })); expect(streetIn(next)).toBe(towns.names.fuji); expect(lots(next)[0]).toMatchObject({ tag: name('onsen'), fresh: true });
  });
  it('刚解开的雾在前，新房子在后：两样都不丢', async () => {
    await heard(6);
    const app = await start({ min: 40 }); expect(streetIn(enter(app))).toBe(atlas.areas.harbor); expect(data.has(KEY)).toBe(false);
    hist = null; expect(streetIn(enter(await start({ min: 40 })))).toBe(towns.names.snow);
  });
  it('那个小键坏了、是别的东西、读不出存不进：页面照样开，不报错', async () => {
    for (const bad of ['{oops', '42', 'null', '{"a":1}', '["x",3]']) { const html = enter(await start({ min: 100, seen: bad })); expect(lots(html).filter((x) => x.fresh), bad).toHaveLength(2); }
    full = true; const app = await start({ min: 100 }); expect(lots(enter(app)).filter((x) => x.fresh)).toHaveLength(2);
    // 存不了，这一次打开里还是只新一回
    expect(lots(enter(app)).filter((x) => x.fresh)).toHaveLength(0);
  });
  it('清空了记录，看过的也跟着清：重新盖好还是新的', async () => {
    enter(await start({ min: 0, seen: ['tram', 'hotel'] })); expect(JSON.parse(data.get(KEY)!)).toEqual([]);
    expect(lots(enter(await start({ min: 31 }))).map((x) => x.fresh)[0]).toBe(true);
  });
});

describe('从别的页直接过来：/atlas?town=snow、/atlas?town=fuji', () => {
  it('停在点名的那一条：没轮到的、早看过的、别处有刚解开的雾，都不改道；那一栋看得见', async () => {
    for (const t of TOWNS) for (const min of [0, 100, 400, 1800]) {
      hist = null; hash = `#/atlas?town=${t.id}`; data.delete('kiwari.awards'); await heard(6); const html = enter(await start({ min }));
      expect(streetIn(html), `${t.id} ${min}`).toBe(towns.names[t.id]); expect(html).toContain(picUrl(t.pic)); expect(lots(html)).toHaveLength(5);
    }
  });
  it('过来以后滑到别的街、进了一处再返回：还在自己挑的那条，不拽回新街', async () => {
    hash = '#/atlas?town=snow'; hist = { atArea: 'harbor' };
    expect(streetIn(enter(await start({ min: 100, seen: HOUSES })))).toBe(atlas.areas.harbor);
  });
  it('地址里写别的，当没写', async () => { for (const x of ['town=riverside', 'town=', 'at=snow']) { hist = null; hash = `#/atlas?${x}`; expect(streetIn(enter(await start({ min: 100, seen: HOUSES }))), x).toBe(atlas.areas.riverside); } });
});

describe('卡', () => {
  it('哪一张都不进对话：没有链接，没有绿按钮，只有右上角的叉', async () => {
    const app = await start();
    for (const min of [0, 100, 700, 1800]) for (const t of TOWNS) for (const h of t.spots) { const html = cardOf(app, t, h.id, min); expect(html).not.toMatch(/<a\b|btn primary|at-stars/); expect([...html.matchAll(/<button/g)]).toHaveLength(1); }
    expect(cardOf(app, snow, '1', 100)).toBe('');
  });
  it('盖好的：名字和画里的样子。正在盖的：名字、还差多久、怎么盖、哪些时间算。空地：不说以后是什么', async () => {
    const app = await start(), up = cardOf(app, snow, 'hotel', 100), next = cardOf(app, snow, 'cafe', 100), lot = cardOf(app, snow, 'cable', 100), wait = cardOf(app, fuji, 'onsen', 100);
    expect(up).toContain(`>${name('hotel')}</h2>`); expect(plain(up)).toContain(towns.houses.hotel.scene); expect(up).not.toContain('at-next');
    expect(next).toContain(`>${name('cafe')}</h2>`); for (const x of [towns.soon(1200), towns.how, ...Object.values(progress.time.what), progress.spent(4000)]) expect(plain(next)).toContain(x);
    expect(plain(next)).not.toContain(towns.houses.cafe.scene); expect(plain(next)).not.toContain(towns.next(1200));
    expect(lot).toContain(`>${towns.lot}</h2>`); expect(plain(lot)).toContain(towns.hint.snow); expect(plain(lot)).toContain(towns.how); expect(plain(lot)).not.toContain(name('cable')); expect(lot).not.toContain(picUrl('m-cable'));
    expect(wait).toContain(`>${towns.lot}</h2>`); expect(plain(wait)).toContain(towns.later); expect(plain(wait)).not.toContain(towns.how); expect(plain(wait)).not.toContain(name('onsen'));
  });
});

describe('守着的几条', () => {
  it('不改学习记录、不改练习时间：看新街，写过的只有自己那一个键', async () => {
    const app = await start({ min: 700 }), was = app.getLearn(), time = data.get('kiwari.time'); enter(app); enter(app);
    expect([...new Set(wrote)]).toEqual([KEY]); expect(app.getLearn()).toBe(was); expect(data.get('kiwari.time')).toBe(time); expect(data.has('kiwari.awards')).toBe(false);
  });
  it('图都按地址取，取不到就收起来；名字按百分比摆', async () => {
    const src = readFileSync(new URL('./Town.tsx', import.meta.url), 'utf8'), html = mapIn(await at(100, 'snow'));
    expect([...src.matchAll(/<img\b/g)].length).toBe([...src.matchAll(/<img\b(?:(?!\/>)[\s\S])*?onError=\{gone\}/g)].length); expect(src).not.toMatch(/\.(webp|png|jpe?g|svg|gif)\b|url\(/);
    for (const h of snow.spots) expect(html).toContain(`style="width:${h.width}%;left:${h.x}%;bottom:${100 - h.base}%"`);
  });
});
