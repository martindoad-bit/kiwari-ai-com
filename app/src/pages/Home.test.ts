/** 首页：方图一处不漏；大卡在每种记录下出什么；「先听几句」什么时候占大卡、什么时候让开；练了多久、今天还有几个写得对；开关关了哪个都完整 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SCENES, UNITS } from '../content';
import { common, grade, home, play, progress as words, sentences, towns, update, vocab } from '../copy';
import { headOf } from '../engine';
import { DAY, dayNo } from '../engine/day';
import { gradeOf } from '../grade';
import { allOf, firstOf, queueOf, resumeAt, stepClips } from '../play/list';
import { news as lineNews, type Phrases } from '../phrases';
import { MOST, progress, todays } from '../progress';
import type { Base, Mem, MemBox, TimeBox } from '../store';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { idOf, news, type Vocab } from '../vocab';
import { mixOf, nameOf, pathOf } from '../world';
import { thing } from '../world/things';
import { spotName } from '../world/Town';
import Home from './Home';
import { ALL, builtNews, canPlay, cardOf, GROUPS, leftOf, lineOf, rowOf, sayOf, speakOpens, startOf, stepIs, stripOf, TEMPLE } from './HomeCard';
import { closeNews, newsClosed, tookCourse } from './HomeNews';
import { beginOf, farOf, tilesOf } from './place-kit';

/** 测试里拨的：谁的记录、有没有网、在放什么、开关 */
const set = vi.hoisted(() => ({ learn: null as unknown, mem: null as unknown, time: null as unknown, online: true, deck: null as unknown, flags: {} as Record<string, boolean>, seen: [] as string[], base: null as unknown, install: null as string | null }));
vi.mock('../flags', async (real) => { const m = await real<typeof import('../flags')>(); return { ...m, FLAGS: new Proxy(m.FLAGS, { get: (t, k) => set.flags[k as string] ?? t[k as keyof typeof t] }) }; });
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => set.learn, useMem: () => set.mem, useTime: () => set.time, useBase: () => set.base }));
vi.mock('../progress', async (real) => { const m = await real<typeof import('../progress')>(); return { ...m, /* 图鉴记着看过的几栋 */ seenHouses: () => set.seen, useProgress: (got?: Parameters<typeof m.progress>[2]) => m.progress({ learn: set.learn as Learn, mem: set.mem as MemBox, time: set.time as TimeBox, base: BASE }, Date.now(), got) }; });
vi.mock('../world/saved', async (real) => ({ ...(await real<typeof import('../world/saved')>()), useOnline: () => set.online, useSavedScenes: () => [] }));
vi.mock('../play/deck', async (real) => ({ ...(await real<typeof import('../play/deck')>()), useDeck: () => set.deck }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useSavedClips: () => new Set<string>() }));
vi.mock('../install', async (real) => ({ ...(await real<typeof import('../install')>()), useInstall: () => ({ way: set.install, device: null, closed: !set.install }) }));

const BASE: Base = { words: {}, says: {}, lessons: {}, topics: {} };
const { names } = common, T = Date.now(), D = dayNo(T), none = { src: null, ids: [], at: 0, playing: false, before: null, dial: null };
const two = stepClips('1.1', 2), three = stepClips('1.1', 3);
const make = (o: Partial<Learn>): Learn => ({ ...emptyLearn(), ...o }), went = [{ scene: 1, unit: '1.1' }], heard = (xs: string[]) => Object.fromEntries(xs.map((x) => [x, { heard: 1, at: T }])), graded = (n: 1 | 2 | 3 | 4 | 5, l: Learn): Learn => ({ ...l, prefs: { ...l.prefs, grade: n } });
const stay = (clip: string, line = 1, at = T) => ({ clip, line, at }), s = (id: string) => headOf(id)!.s;
const FRESH = make({}), HALF = make({ recent: went, stays: { '1.1': stay(two[2]) }, clips: heard(two.slice(0, 2)) }), DONE = make({ recent: went, clips: heard(two) });
const DRILLED = make({ ...DONE, cards: { 'q:1.1-Q1': { from: 'did', at: T, due: 0, tried: [{ day: 0, ok: true, how: 'pick', pace: 'normal' }] } } as unknown as Learn['cards'] });
/** 结账听完、练完，别的事也都听过一段了 */
const ALLDONE = make({ ...DRILLED, clips: heard([...two, ...ALL.map((u) => stepClips(u, 2)[0])]) });
const mixed = queueOf({ by: 'mix', scene: 2, level: 2 })[3], MIX = make({ recent: [{ scene: 2, unit: null }], stays: { s2: stay(mixed) } });
/** 只点进去、没听：定食屋去过，听过的还是便利店那件 */
const LOOKED = make({ ...HALF, recent: [{ scene: 2, unit: '2.1' }, ...went] });
/** 几天以前 → 三样各几秒 */
const spent = (days: Record<number, Partial<Record<'hear' | 'say' | 'quiz', number>>>): TimeBox => ({ me: 'a', days: Object.fromEntries(Object.entries(days).map(([ago, x]) => [D - Number(ago), { a: x }])) });
const box = (items: MemBox['items'] = {}, o: Partial<MemBox['set']> = {}): MemBox => ({ items, set: { words: 10, lines: 5, ...o } });
const mem = (from: number, last: number, on: number, o: Partial<Mem> = {}): Mem => ({ s: 2, d: 5, from, last, due: on, n: 1, tries: [{ day: last, g: 3, k: 'ear' }], ...o });

const bare = (x: string) => x.replace(/<wbr\/?>/g, ''), html = () => bare(renderToStaticMarkup(createElement(Home))), text = (x: string) => x.replace(/<[^>]+>/g, '');
const card = () => /class="box hm-card"[^]*?(?=class="hm-ways"|class="hm-groups")/.exec(html())?.[0] ?? '', ways = () => /class="hm-ways"[^]*?(?=class="hm-spot long)/.exec(html())?.[0] ?? '';
beforeEach(() => { set.learn = FRESH; set.mem = box(); set.time = spent({}); set.online = true; set.deck = none; set.flags = {}; set.seen = []; set.base = BASE; set.install = null; });

describe('方图', () => {
  it('19 个地方每个正好一次，一组三个，寺子屋不在组里', () => {
    for (const g of GROUPS) { expect(g.places, g.id).toHaveLength(3); expect(home.groups[g.id]).toBeTruthy(); }
    expect(GROUPS.map((g) => g.id).sort()).toEqual(Object.keys(home.groups).sort());
    const all = [...GROUPS.flatMap((g) => g.places), TEMPLE]; expect(all).toHaveLength(19); expect([...all].sort((a, b) => a - b)).toEqual(SCENES.map((x) => x.no).sort((a, b) => a - b));
  });
  it('页面上也是：每处一个链接，去对的地方，读屏念得出名字', () => {
    const x = html(); for (const { no } of SCENES) { expect(x.split(`href="#${pathOf(no)}"`).length - 1, spotName(no)).toBe(1); expect(x).toContain(`aria-label="${spotName(no)}"`); }
    expect(x.match(/<h2/g)).toHaveLength(6);
  });
  it('寺子屋紧跟着单词、句子、口语，在「添加到主屏幕」和六组方图上面（裁决 147）；单词、句子关了也在', () => {
    set.install = 'browser'; const order = (...ks: string[]) => { const x = html(), at = ks.map((k) => x.indexOf(k)); expect(at.every((n) => n > 0), ks.join()).toBe(true); expect([...at].sort((a, b) => a - b)).toEqual(at); }, temple = `href="#${pathOf(TEMPLE)}"`;
    order('data-main', 'href="#/words"', 'href="#/lines"', 'href="#/speak"', temple, 'ih-card', '<h2', `href="#${pathOf(1)}"`);
    set.flags = { words: false, lines: false }; order('data-main', 'href="#/speak"', temple, '<h2');
  });
});

describe('大卡：听哪件事', () => {
  const see = (l: Learn) => { const c = cardOf(l, none)!; return [c.k, c.way, lineOf(c)]; };
  it('六种记录下各出什么；写的那一段，就是点下去放的那一段', () => {
    expect(see(FRESH)).toEqual(['1.1', 'start', home.first]);
    expect(see(HALF)).toEqual(['1.1', 'resume', s(two[2])]); expect(s(two[2])).toBeTruthy();
    expect(see(DONE)).toEqual(['1.1', 'drill', undefined]);
    // 听完、练完了：下一件。都听过了，才是再听一遍
    expect(see(DRILLED)).toEqual(['1.2', 'start', s(stepClips('1.2', 2)[0])]); expect(see(ALLDONE)).toEqual(['1.1', 'again', undefined]); expect(cardOf(ALLDONE, none)?.clip).toBe(two[0]);
    expect(see(MIX)).toEqual(['s2', 'resume', s(mixed)]);
    expect(see(LOOKED)).toEqual(['1.1', 'resume', s(two[2])]);
    // 一段都没听过，只点进去看了看：还是头一次的样子
    expect(see(make({ recent: [{ scene: 2, unit: '2.1' }] }))).toEqual(['1.1', 'start', home.first]);
    // 听过一段，没停在哪：接着放头一段没听过的
    const l = make({ recent: went, clips: heard(two.slice(0, 1)) }); expect(see(l)).toEqual(['1.1', 'resume', s(firstOf(l, two)!)]); expect(firstOf(l, two)).toBe(two[1]);
  });
  it('接哪一处、键上写什么、放几档，都是 resumeAt 说的', () => {
    for (const l of [HALF, DONE, ALLDONE, MIX, LOOKED, graded(3, HALF)]) { const c = cardOf(l, none)!, r = resumeAt(l, null)!; expect([c.k, c.way, c.own]).toEqual([r.k, r.way, true]); if (r.clip) expect(c.clip).toBe(r.clip); }
    // 拨到 3 档的，没在那一档停过：从那一档头一段没听过的起
    const c = cardOf(graded(3, HALF), { ...none, dial: 2 })!; expect(c.clip).toBe(three[0]); expect(stepIs(c)).toBe(3);
  });
  it('从单子上点了难的一段、停在中间：接着它；停下以后自己拨过难度的，照他拨的', () => {
    const [far] = allOf('1.1').filter((id) => gradeOf(id) >= 4), l = graded(2, make({ recent: went, clips: heard(two), stays: { '1.1+': stay(far, 9) } }));
    expect(cardOf(l, none)).toMatchObject({ k: '1.1', way: 'resume', clip: far }); expect(cardOf(l, { ...none, dial: 4 })?.way).toBe('drill');
  });
  it('一件都没听过：照裁决 134，跟地方页同一个门；先后是方图的先后，寺子屋和只有题的不算', () => {
    for (const g of [1, 2, 3, 4, 5] as const) { const c = cardOf(graded(g, FRESH), none)!, b = beginOf(graded(g, FRESH), ALL, null)!; expect([c.k, c.clip, c.first]).toEqual([b.unit, b.clip, true]); expect(stepClips(c.k, g)).toContain(c.clip); }
    expect(ALL[0]).toBe('1.1'); expect(new Set(ALL).size).toBe(ALL.length); expect(ALL.some((u) => UNITS[u].scene === TEMPLE || !UNITS[u].clips.length)).toBe(false);
  });
  describe('一件听完、练完了：推下一件（裁决 134）', () => {
    const over = (g: 1 | 2 | 3 | 4 | 5, k: string, more: string[] = []): Learn => { const xs = stepClips(k, g); return graded(g, make({ recent: [{ scene: UNITS[k].scene, unit: k }], clips: heard([...xs, ...more.map((u) => stepClips(u, g)[0])]), cards: { [`q:${k}-Q1`]: { from: 'did', at: T, due: 0, tried: [{ day: 0, ok: true, how: 'pick', pace: 'normal' }] } } as unknown as Learn['cards'] })); };
    const shop = tilesOf(1).filter((u) => UNITS[u].clips.length), clinic = tilesOf(5).filter((u) => UNITS[u].clips.length);
    it('先同一个地方里没听过的、够得着的；那里都听过了，才去别处', () => {
      expect(cardOf(over(2, '1.1'), none)).toEqual({ k: '1.2', way: 'start', clip: stepClips('1.2', 2)[0], here: false, next: true });
      const l = over(2, '1.1', shop.slice(1)), c = cardOf(l, none)!; expect(UNITS[c.k].scene).toBe(2); expect(c.next).toBe(true);
      // 从中间学起的，前面没听过的也算，跟地方页「先学这个」一样
      expect(cardOf(over(2, shop[2]), none)?.k).toBe(shop[0]);
    });
    it('同一个地方只剩够不着的：先去别处找够得着的，都没有了再回来推它', () => {
      const near = clinic.filter((u) => !farOf(u, 1)), far = clinic.filter((u) => farOf(u, 1)); expect(near.length && far.length).toBeTruthy();
      const l = over(1, near[0], near.slice(1)), c = cardOf(l, none)!; expect(UNITS[c.k].scene).not.toBe(5); expect(farOf(c.k, 1)).toBeNull();
      expect(cardOf(over(1, near[0], [...near.slice(1), ...ALL.filter((u) => !farOf(u, 1))]), none)?.k).toBe(far[0]);
    });
    it('有停在半路的，接着它，不写「下一个」', () => { const c = cardOf({ ...over(2, '1.1'), stays: { '1.3': stay(stepClips('1.3', 2)[1]) } }, none)!; expect([c.k, c.way, c.next]).toEqual(['1.3', 'resume', undefined]); });
    it('他回去再听、停在半路，还是接着他听的；正放着的不换', () => {
      expect(cardOf({ ...over(2, '1.1'), stays: { '1.1': stay(two[1]) } }, none)).toMatchObject({ k: '1.1', way: 'resume', own: true });
      const src = { by: 'unit', unit: '1.1', level: 2 } as const; expect(cardOf(over(2, '1.1'), { ...none, src, ids: queueOf(src), playing: true })).toMatchObject({ k: '1.1', here: true });
    });
    it('没网：只推放得出来的；一件都没有，还是再听一遍', () => { const l = over(2, '1.1'), far = stepClips('2.1', 2)[0]; expect(cardOf(l, none, new Set([far]))).toMatchObject({ k: '2.1', clip: far, next: true }); expect(cardOf(l, none, new Set())).toMatchObject({ k: '1.1', way: 'again' }); });
    it('页面上：名字上面写着是下一个；听过的人，「先听几句」不会又占回大卡', () => {
      set.learn = DRILLED; const x = card(); expect(x.indexOf(play.end.thing)).toBeGreaterThan(0); expect(x.indexOf(play.end.thing)).toBeLessThan(x.indexOf(nameOf('1.2'))); expect(x).toContain(`>${names.start}</span>`); expect(x).toContain('href="#/start"'); expect(x).not.toContain(`>${grade.start.go}</span>`);
      for (const l of [HALF, DONE, ALLDONE, graded(2, FRESH)]) { set.learn = l; expect(card()).not.toContain(play.end.thing); }
    });
  });
  it('正放着的就是它：继续听，点了回播放页；放着别的、停着、从播放页点出去听的，都不算', () => {
    const src = { by: 'unit', unit: '1.1', level: 2 } as const, ids = queueOf(src), v = { ...none, src, ids, at: 1, playing: true };
    for (const l of [HALF, DONE, DRILLED]) expect(cardOf(l, v)).toEqual({ k: '1.1', way: 'resume', clip: ids[1], here: true, own: true });
    expect(cardOf(HALF, { ...v, at: two.length })).toMatchObject({ k: '1.1', here: false }); expect(cardOf(HALF, { ...v, playing: false })?.here).toBe(false); expect(cardOf(HALF, { ...v, before: { src, ids, at: 0, line: 0 } })?.here).toBe(false); expect(cardOf(MIX, v)).toMatchObject({ k: 's2', here: false });
  });
  it('页面上：名字、键、难度对得上；正在放的时候也在', () => {
    const src = { by: 'unit', unit: '1.1', level: 2 } as const;
    for (const [l, name, go] of [[graded(2, FRESH), nameOf('1.1'), names.start], [HALF, nameOf('1.1'), names.resume], [DONE, nameOf('1.1'), names.drill], [DRILLED, nameOf('1.2'), names.start], [ALLDONE, nameOf('1.1'), common.replay], [MIX, mixOf(2), names.resume]] as const) {
      set.learn = l; const x = card(), c = cardOf(l, none)!; expect(html().match(/data-main/g)).toHaveLength(1); expect(x).toContain(name); expect(x).toContain(`>${go}</span>`); expect(x.includes('<i>')).toBe(!!c.clip); if (c.clip) expect(x).toContain(`<i>${grade.name(gradeOf(c.clip))}</i>`);
    }
    set.learn = HALF; set.deck = { ...none, src, ids: queueOf(src), at: 2, playing: true }; expect(html()).toContain('data-main');
  });
  it('底下多出来的一行，一次只一行：能试 5 句的那件，老复习里攒着多少都不挡它，哪天都在；难度还没定的，跟「先听几句」隔天轮着来', () => {
    expect([['top', null], ['top', '1.1'], ['row', null], [null, null], [null, '1.1']].flatMap(([x, u]) => [0, 1].map((d) => rowOf(x as 'top' | 'row' | null, u, d)))).toEqual(['listen', 'listen', 'listen', 'listen', 'start', 'start', null, null, 'try', 'try']);
    expect([rowOf('row', '1.1', 0), rowOf('row', '1.1', 1)]).toEqual(['try', 'start']);
    // 结账的每一问都开了花；另外攒着昨天没听懂的一问
    const blooms = Object.fromEntries(Array.from({ length: UNITS['1.1'].asks }, (_, i) => [`1.1-Q${i + 1}`, D - 9])), cards = { 'q:2.1-Q1': { from: 'lost', at: T - 3 * DAY, due: 0, tried: [{ day: D - 1, ok: false, how: 'ear', pace: 'normal', kind: 'hear' }] } } as unknown as Learn['cards'], l = graded(2, { ...HALF, blooms, cards });
    vi.useFakeTimers(); try { for (const ago of [0, 1]) {
      vi.setSystemTime(T + ago * DAY); set.learn = l; const x = card(); expect(x).toContain(home.tryNew(thing('1.1').name)); expect(x).toContain('href="#/try/1.1"'); expect(x.match(/hm-more/g)).toHaveLength(1);
      set.learn = { ...l, prefs: HALF.prefs }; expect(card().match(/hm-more/g)).toHaveLength(1); expect(card().includes('href="#/start"')).toBe((D + ago) % 2 === 1);
      // 没有能试的：老复习攒着，也不另写一行
      set.learn = { ...l, blooms: {} }; expect(card()).not.toContain('hm-more');
    } } finally { vi.useRealTimers(); }
  });
  it('没网：听过、下载过的才出；停下的那件放不出来，换一件放得出来的；一件都没有，不出', () => {
    set.online = false; expect(html()).not.toContain('data-main'); expect(html()).toContain(home.off);
    // 放得出来的那件亮着，下面的方图都暗着：不能写「连上再听」
    set.learn = HALF; expect(html()).toContain('data-main'); expect(html()).toContain(home.lit); expect(html()).not.toContain(home.off);
    expect([canPlay('1.1', new Set(), FRESH), canPlay('1.1', new Set([two[0]]), FRESH), canPlay('s2', new Set(), FRESH), canPlay('s2', new Set([mixed]), FRESH)]).toEqual([false, true, false, true]);
    expect(cardOf(MIX, none, new Set([mixed]))).toMatchObject({ k: 's2', own: true }); const other = cardOf(MIX, none, new Set([two[0]]))!; expect(other).toMatchObject({ k: '1.1', way: 'start', clip: two[0] }); expect(other.first).toBeUndefined(); expect(cardOf(MIX, none, new Set())).toBeNull();
  });
});

describe('先听几句，看看从哪开始', () => {
  const big = () => card().includes(`>${grade.start.go}</span>`), row = () => /<a [^>]*hm-more[^>]*href="#\/start"|<a [^>]*href="#\/start"[^>]*hm-more/.test(card());
  it('占着大卡，只在头一天、一件都没听过的时候；听过了、以前哪天练过了，让到底下一行；定过难度、没网，不出', () => {
    const at = (l: Learn, o: Partial<Parameters<typeof startOf>[1]> = {}) => startOf(l, { online: true, heard: false, before: false, ...o });
    expect([at(FRESH), at(FRESH, { heard: true }), at(FRESH, { before: true }), at(FRESH, { online: false }), at(graded(1, FRESH))]).toEqual(['top', 'row', 'row', null, null]);
  });
  it('头一天：绿的键是「开始」，底下一行照样能直接去听那一件；一屏还是一个绿键，先不出练了多久', () => {
    const x = card(); expect(big()).toBe(true); expect(x).toContain(grade.start.title); expect(x).toContain(grade.start.about); expect(x).toContain(home.talk.line(names.start, nameOf('1.1'))); expect(html().match(/data-main/g)).toHaveLength(1); expect(html().match(/btn primary/g)).toHaveLength(1); expect(html()).not.toContain('hm-time');
  });
  it('跳过了、定了：大卡就是那一件，没有「先听几句」了', () => { set.learn = graded(2, FRESH); expect(big()).toBe(false); expect(row()).toBe(false); expect(card()).toContain(`>${names.start}</span>`); });
  it('没定、可是听过的：大卡接着他听的，它在底下一行。昨天背过单词、还没听过的也一样', () => {
    set.learn = HALF; expect([big(), row()]).toEqual([false, true]); expect(card()).toContain(grade.start.row); expect(card()).toContain(`>${names.resume}</span>`);
    set.learn = FRESH; set.time = spent({ 1: { quiz: 300 } }); expect([big(), row()]).toEqual([false, true]); expect(card()).toContain(`>${names.start}</span>`);
    // 今天头一回来，刚背了几个单词：还是头一天
    set.time = spent({ 0: { quiz: 300 } }); expect([big(), row()]).toEqual([true, false]);
  });
  it('开关关了：一处都不出，大卡直接是那一件', () => { set.flags = { start: false }; for (const l of [FRESH, HALF]) { set.learn = l; expect(html()).not.toContain('#/start'); expect(big()).toBe(false); expect(html().match(/data-main/g)).toHaveLength(1); } });
});

describe('练了多久', () => {
  const at = (time: TimeBox, now = T) => { const p = progress({ learn: FRESH, mem: box(), time, base: BASE }, now); return { p, x: stripOf(p, dayNo(now), time) }; };
  /** 一个星期三的中午 */
  const WED = Date.UTC(2026, 11, 30, 4), W = dayNo(WED), on = (days: Record<number, number>): TimeBox => ({ me: 'a', days: Object.fromEntries(Object.entries(days).map(([ago, hear]) => [W - Number(ago), { a: { hear } }])) });
  it('从来没练过的不出；练过的说练过多久，不说缺了哪几天', () => {
    expect(at(on({}), WED).x).toBeNull();
    expect(at(on({ 0: 1080, 2: 600 }), WED).x?.lines).toEqual(['今天练了 18 分钟', '这周练了 2 天']);
    expect(at(on({ 0: 30 }), WED).x?.lines).toEqual(['今天练了不到 1 分钟']);
    // 「不到 1 分钟」的 1 不放大
    for (const [d, big] of [[{ 0: 30 }, false], [{ 1: 30 }, false], [{ 9: 30 }, false], [{ 0: 60 }, true], [{ 1: 60 }, true], [{ 0: 30, 1: 600 }, false], [{ 9: 60 }, true]] as const) { const x = at(on(d), WED).x!; expect(x.big, JSON.stringify(d)).toBe(big); expect(x.lines[0].includes('不到')).toBe(!big); }
    // 今天还没练：这周的，和一共的
    expect(at(on({ 1: 600, 2: 600, 9: 3600 }), WED).x?.lines).toEqual(['这周练了 2 天', '一共练了 1 小时 20 分钟']);
    // 三天没来，这周是空的：只说一共
    expect(at(on({ 3: 600, 4: 300 }), WED).x?.lines).toEqual(['一共练了 15 分钟']);
  });
  it('从 V18 升上来、还没练过一回的不出：搬来的只有听对话的秒数，照它写会说少；练过一回就出，搬来的一起算', () => {
    const moved: TimeBox = { me: 'a', days: { [W - 1]: { 'a-old': { hear: 60 } }, [W - 2]: { 'b-old': { hear: 600 } } } };
    expect(at(moved, WED).x).toBeNull();
    const now: TimeBox = { me: 'a', days: { ...moved.days, [W]: { a: { quiz: 120 } } } };
    expect(at(now, WED).x?.lines).toEqual(['今天练了 2 分钟', '这周练了 3 天']);
    // 别的设备上新记的也算
    expect(at({ me: 'a', days: { ...moved.days, [W - 3]: { b: { say: 30 } } } }, WED).x).not.toBeNull();
    set.time = { me: 'a', days: { [D - 1]: { 'a-old': { hear: 60 } } } }; expect(html()).not.toContain('hm-time');
  });
  it('新盖好、没看过的房子写在这一条上，点了去它那条街；看过了、开关关了、还没盖出来，都不写', () => {
    expect([builtNews({ houses: [] }, []), builtNews({ houses: ['tram'] }, ['tram'])]).toEqual([null, null]);
    expect(builtNews({ houses: ['tram', 'hotel'] }, [])).toMatchObject({ town: 'snow', house: { id: 'hotel' } });
    // 新的那栋看过了，旧的还没看过：接着写旧的
    expect(builtNews({ houses: ['tram', 'hotel'] }, ['hotel'])?.house.id).toBe('tram');
    const link = () => /<a [^>]*href="#\/atlas\?town=(\w+)"[^>]*>(.*?)<\/a>/.exec(html());
    set.time = spent({ 0: { quiz: 29 * 60 } }); expect(link()).toBeNull();
    set.time = spent({ 0: { quiz: 60 * 60 } }); const x = link()!; expect(x[1]).toBe('snow'); expect(text(x[2])).toBe(words.time.built(towns.houses.hotel.name)); expect(html()).toContain('href="#/me"'); expect(html().indexOf('#/atlas')).toBeLessThan(html().indexOf('hm-card'));
    for (const off of [{ towns: false }, { time: false }] as Record<string, boolean>[]) { set.flags = off; expect(link()).toBeNull(); }
    set.flags = {}; set.seen = ['tram', 'hotel']; expect(link()).toBeNull(); expect(html()).toContain('class="box hm-time"');
  });
  it('圆点周一开头，今天的套着圈；绿的有几个，字里就是几天', () => {
    const { x } = at(on({ 0: 1080, 1: 40, 2: 600 }), WED); expect(x?.dots.map((d) => d.on)).toEqual(['full', 'some', 'full', '', '', '', '']); expect(x?.dots.map((d) => d.today)).toEqual([false, false, true, false, false, false, false]);
    for (const secs of [1, 59, 59.9, 60, 61, 3000]) { const { p, x: y } = at(on({ 0: secs, 1: secs, 2: 60 }), WED); expect(y?.dots.filter((d) => d.on === 'full')).toHaveLength(p.time.days); }
  });
  it('页面上：点了去「我的」；开关关了不出', () => {
    set.time = spent({ 0: { hear: 1080 } }); const x = html(); expect(x).toMatch(/<a [^>]*hm-time[^>]*href="#\/me"|<a [^>]*href="#\/me"[^>]*hm-time/); expect(text(x)).toContain('今天练了 18 分钟'); expect(x.indexOf('hm-time')).toBeLessThan(x.indexOf('hm-card'));
    set.flags = { time: false }; expect(html()).not.toContain('hm-time');
  });
});

describe('单词、句子、口语', () => {
  const read = (f: string) => JSON.parse(readFileSync(`../content/${f}.json`, 'utf8')), V = read('vocab') as Vocab, L = read('phrases') as Phrases, W = V.books.flatMap((b) => b.sets.flatMap((x) => x.words)), S = L.groups.flatMap((g) => g.lines);
  const p = (m: MemBox, learn = FRESH) => progress({ learn, mem: m, time: spent({}), base: BASE }, T);
  it('不取词库、句库算出来的，新的跟取了内容数出来的一样，要复习的跟 todays 一样，一天最多一百个：新来的、学到一半的、学完今天的、快学完的、一天调多调少的', () => {
    const some = (n: number, ids: string[], pre: string, f: (i: number) => Mem) => Object.fromEntries(ids.slice(0, n).map((id, i) => [pre + id, f(i)]));
    const mixedUp = (i: number) => (i % 5 === 0 ? mem(D, D, D + 2) : i % 5 === 1 ? mem(D, D, D + 21, { easy: true }) : i % 5 === 2 ? mem(D - 3, D - 1, D) : i % 5 === 3 ? mem(D - 9, D - 4, D - 2) : mem(D - 3, D - 1, D + 4, i % 2 ? { off: true } : {}));
    for (const o of [{}, { words: 5, lines: 10 }, { words: 50, lines: 0 }]) for (const [w, l] of [[0, 0], [7, 3], [30, 20], [60, 40], [W.length - 3, S.length - 2], [W.length, S.length]]) {
      const m = box({ ...some(w, W, 'w:', mixedUp), ...some(l, S, '', mixedUp) }, o), x = leftOf(p(m), m.set);
      const t = todays(FRESH, m, D); expect(x, `${w} ${l}`).toEqual({ words: { fresh: news(m, V, D).length, due: t.words.length }, lines: { fresh: lineNews(m, L, D).length, due: t.lines.length + t.own } });
      expect(x.words.due + x.lines.due).toBeLessThanOrEqual(MOST); if (w > 1000) expect(t.later).toBeGreaterThan(0);
      // 数进去的，词库、句库里都真有
      expect([...t.words.filter((id) => !V.words[idOf(id)]), ...t.lines.filter((id) => !L.lines[id])]).toEqual([]);
    }
  });
  it('他自己收来的句子，也算在要复习的句子里', () => {
    const l = make({ cards: { [`m:${two[0]}/1`]: { from: 'lost', at: T - 3 * DAY, due: 0, tried: [{ day: D - 3, ok: false, how: 'ear', pace: 'normal', kind: 'hear' }] } } as unknown as Learn['cards'] });
    expect(leftOf(p(box()), box().set).lines).toEqual({ fresh: 5, due: 0 }); expect(leftOf(p(box(), l), box().set).lines).toEqual({ fresh: 5, due: 1 });
  });
  it('口语：今天练了多久，今天没有写这周的，都没有写它是什么；练习时间关了，也写它是什么', () => {
    const say = (today: number, before: number, on = true) => { const w = Array.from({ length: 7 }, (_, i) => ({ day: i, hear: 0, quiz: 0, all: 0, say: i === 3 ? today : i === 1 ? before : 0 })); return sayOf({ time: { today: w[3], week: w, days: 0, total: w[3] } }, on); };
    expect([say(0, 0), say(240, 600), say(0, 1260), say(240, 0, false)]).toEqual([home.speak, words.line(240, 0, 0), words.line(0, 1260, 0), home.speak]);
  });
  it('页面上：在大卡后面、方图前面，写着今天还有几个；做完了照实说', () => {
    const x = html(), at = ['data-main', 'href="#/words"', 'href="#/lines"', 'href="#/speak"', '<h2'].map((k) => x.indexOf(k)); expect(at.every((n) => n > 0)).toBe(true); expect([...at].sort((a, b) => a - b)).toEqual(at);
    for (const t of [names.vocab, names.sentences, names.speak]) expect(ways()).toContain(`<b>${t}</b>`); expect(text(ways())).toContain(vocab.entry(10, 0)); expect(text(ways())).toContain(sentences.entry(5, 0));
    set.mem = box(Object.fromEntries(W.slice(0, 10).map((id) => [`w:${id}`, mem(D, D, D + 2)]))); expect(text(ways())).toContain(vocab.entry(0, 0));
  });
  it('没网：口语灰不灰不看对话录音存没存；读到话题，或者凑得出一轮听后回答，就打得开', async () => {
    // 一段都没听过、没存：读过内容之前先不灰
    set.online = false; expect(ways()).not.toContain('off');
    const asked: string[] = [], serve = (ok: (f: string) => boolean) => vi.stubGlobal('fetch', async (u: string) => { const f = u.replace('./content/', '').split('?')[0]; asked.push(f); if (!ok(f)) throw new TypeError('Failed to fetch'); return new Response(readFileSync(`../content/${f}`)); });
    try {
      // 失败的不记着，所以先试全读不到的
      serve(() => false); await expect(speakOpens()).rejects.toThrow();
      serve((f) => f !== 'topics.json'); await expect(speakOpens()).resolves.toBeTruthy();
      asked.length = 0; serve((f) => f === 'topics.json'); await expect(speakOpens()).resolves.toBeTruthy(); expect(asked).toEqual(['topics.json']);
    } finally { vi.unstubAllGlobals(); }
  });
  it('开关一个一个关、全关：关了的不出，别的都在，大卡一直在', () => {
    const to = { words: '#/words', lines: '#/lines', time: '#/me', start: '#/start' }; set.learn = HALF; set.time = spent({ 0: { hear: 600 } });
    for (const k of Object.keys(to) as (keyof typeof to)[]) { set.flags = { [k]: false }; const x = html(); for (const [q, href] of Object.entries(to)) expect(x.includes(`href="${href}"`), `关 ${k}，看 ${q}`).toBe(q !== k); expect(x.match(/data-main/g)).toHaveLength(1); expect(x.match(/<h2/g)).toHaveLength(6); }
    set.flags = { words: false, lines: false, time: false, start: false }; const x = html(); expect(x).toContain('href="#/speak"'); expect(x.match(/hm-way[ "]/g)).toHaveLength(1); expect(x.match(/data-main/g)).toHaveLength(1); for (const href of Object.values(to)) expect(x).not.toContain(`href="${href}"`);
  });
});

describe('升级后的说明卡', () => {
  const course: Base = { ...BASE, words: { 会社: { ear: { step: 1, due: D, tried: [{ day: D - 3, ok: true }] } } } }, moved = box({ 'w:会社': mem(D - 3, D - 3, D) });
  it('只给课程里的词搬过来了的人：新来的、只在 V19 背单词聊话题的、只在课程里点过不认识的，都不出', () => {
    expect(tookCourse(course, moved)).toBe(true);
    expect([tookCourse(BASE, box()), tookCourse({ words: {} }, moved), tookCourse(course, box())]).toEqual([false, false, false]);
    expect(html()).not.toContain('hm-news'); set.mem = moved; expect(html()).not.toContain('hm-news');
  });
  it('在最上面；绿键还是一个，是大卡的；点掉、存储坏了都不报错，收掉就不再出', () => {
    set.base = course; set.mem = moved; const x = html();
    for (const t of [update.title, update.about, update.go, update.ok]) expect(text(x)).toContain(t);
    expect(x.indexOf('hm-news')).toBeLessThan(x.indexOf('hm-card')); expect(x).toContain('href="#/words"'); expect(x.match(/btn primary/g)).toHaveLength(1); expect(x.match(/data-main/g)).toHaveLength(1);
    const broken = () => { throw new Error('quota'); };
    vi.stubGlobal('localStorage', { getItem: broken, setItem: broken });
    try { expect(newsClosed()).toBe(false); expect(closeNews).not.toThrow(); expect(newsClosed()).toBe(true); expect(html()).not.toContain('hm-news'); } finally { vi.unstubAllGlobals(); }
  });
});
