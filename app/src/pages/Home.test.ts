/** 首页：方图一处不漏；大卡在每种记录下出什么，是下一节课还是对话；课程那块写什么 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCENES } from '../content';
import { common, home } from '../copy';
import type { CourseHead, CourseWord } from '../course';
import { headOf } from '../engine';
import { dayNo } from '../engine/day';
import { pileOf, queueOf } from '../play/list';
import { answerSay, answerWord, finishLesson, sift, startLesson } from '../review/words';
import type { Base } from '../store';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { mixOf, nameOf, pathOf } from '../world';
import { spotName } from '../world/Town';
import Home from './Home';
import { begun, canPlay, cardOf, courseLine, GROUPS, heardAt, isHalf, lessonOf, lessonsFrom, lineOf, sideOf, talkOf, TEMPLE, tipOf, wordsWait } from './HomeCard';

/** 测试里拨的：谁的记录、有没有网、在放什么、课程的开关 */
const set = vi.hoisted(() => ({ learn: null as unknown, base: null as unknown, online: true, deck: null as unknown, basics: true }));
vi.mock('../flags', async (real) => { const m = await real<typeof import('../flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get basics() { return set.basics; } } }; });
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => set.learn, useBase: () => set.base }));
vi.mock('../world/saved', async (real) => ({ ...(await real<typeof import('../world/saved')>()), useOnline: () => set.online, useSavedScenes: () => [] }));
vi.mock('../play/deck', async (real) => ({ ...(await real<typeof import('../play/deck')>()), useDeck: () => set.deck }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useSavedClips: () => new Set<string>() }));
vi.mock('../install', async (real) => ({ ...(await real<typeof import('../install')>()), useInstall: () => ({ way: null, device: null, closed: true }) }));

const { names } = common, T = Date.now(), none = { src: null, ids: [], at: 0, playing: false, before: null, dial: null };
const easy = pileOf('1.1', 'easy'), hard = pileOf('1.1', 'hard');
const make = (o: Partial<Learn>): Learn => ({ ...emptyLearn(), ...o }), went = [{ scene: 1, unit: '1.1' }], heard = (xs: string[]) => Object.fromEntries(xs.map((x) => [x, { heard: 1, at: T }]));
const stay = (clip: string, at = T) => ({ clip, line: 1, at });
const FRESH = make({}), HALF = make({ recent: went, stays: { '1.1': stay(easy[2]) }, clips: heard(easy.slice(0, 2)) }), DONE = make({ recent: went, clips: heard(easy) });
const DRILLED = make({ recent: went, clips: heard(easy), cards: { 'q:1.1-Q1': { from: 'did', at: T, due: 0, tried: [{ day: 0, ok: true, how: 'pick', pace: 'normal' }] } } as unknown as Learn['cards'] });
const mixed = queueOf({ by: 'mix', scene: 2, level: 'easy' })[3], MIX = make({ recent: [{ scene: 2, unit: null }], stays: { s2: stay(mixed) } });
/** 只点进去、没听：定食屋去过，听过的还是便利店那件 */
const LOOKED = make({ ...HALF, recent: [{ scene: 2, unit: '2.1' }, ...went] });

const html = () => renderToStaticMarkup(createElement(Home));
const NONE: Base = { words: {}, says: {}, lessons: {}, topics: {} };
beforeEach(() => { set.learn = FRESH; set.base = NONE; set.online = true; set.deck = none; set.basics = true; });

describe('方图', () => {
  it('19 个地方每个正好一次，一组三个，寺子屋不在组里', () => {
    for (const g of GROUPS) { expect(g.places, g.id).toHaveLength(3); expect(home.groups[g.id]).toBeTruthy(); }
    expect(GROUPS.map((g) => g.id).sort()).toEqual(Object.keys(home.groups).sort());
    const all = [...GROUPS.flatMap((g) => g.places), TEMPLE]; expect(all).toHaveLength(19); expect([...all].sort((a, b) => a - b)).toEqual(SCENES.map((s) => s.no).sort((a, b) => a - b));
  });
  it('页面上也是：每处一个链接，去对的地方，读屏念得出名字。寺子屋从课程里进，课程关了才回到这里', () => {
    expect(html()).not.toContain(`href="#${pathOf(TEMPLE)}"`); for (const { no } of SCENES) if (no !== TEMPLE) expect(html(), spotName(no)).toContain(`href="#${pathOf(no)}"`);
    set.basics = false; const x = html(); for (const { no } of SCENES) { expect(x.split(`href="#${pathOf(no)}"`).length - 1, spotName(no)).toBe(1); expect(x).toContain(`aria-label="${spotName(no)}"`); }
    expect(x.match(/<h2/g)).toHaveLength(6);
  });
});

describe('大卡', () => {
  const see = (l: Learn) => { const c = cardOf(l, none); return [c.k, c.way, lineOf(c)]; }, s = (id: string) => headOf(id)!.s;
  it('六种记录下各出什么', () => {
    expect(see(FRESH)).toEqual(['1.1', 'start', home.first]);
    expect(see(HALF)).toEqual(['1.1', 'resume', s(easy[2])]); expect(s(easy[2])).toBeTruthy();
    expect(see(DONE)).toEqual(['1.1', 'drill', undefined]);
    expect(see(DRILLED)).toEqual(['1.1', 'again', undefined]);
    expect(see(MIX)).toEqual(['s2', 'resume', s(mixed)]);
    expect(see(LOOKED)).toEqual(['1.1', 'resume', s(easy[2])]);
    // 一段都没听过，只点进去看了看：还是头一次的样子
    expect(see(make({ recent: [{ scene: 2, unit: '2.1' }] }))).toEqual(['1.1', 'start', home.first]);
  });
  it('停在哪一段，只看拨着的那一堆；这一堆没停过，不写', () => {
    const l = { ...HALF, prefs: { ...HALF.prefs, level: 'hard' as const } }; expect(see(l)).toEqual(['1.1', 'resume', undefined]);
    expect(see({ ...l, stays: { ...l.stays, '1.1+': stay(hard[1]) } })).toEqual(['1.1', 'resume', s(hard[1])]);
  });
  it('拨着稍难、停在一段长对话中间：接着它，写的也是它，稍难的都听完了也不写「练一练」', () => {
    const [long] = pileOf('1.1', 'long'), l = make({ recent: went, prefs: { ...FRESH.prefs, level: 'hard' }, clips: heard(hard), stays: { '1.1+': { ...stay(long), line: 9 } } });
    expect(cardOf(l, none)).toEqual({ k: '1.1', way: 'resume', clip: long, here: false }); expect(see(l)[2]).toBe(s(long)); expect(s(long)).toBeTruthy();
    // 停下以后自己拨过开关的，照他拨的
    expect(cardOf(l, { ...none, dial: 'long' }).way).toBe('drill');
  });
  it('正放着的就是它：继续听，点了回播放页；放着别的、停着、从播放页点出去听的，都不算', () => {
    const src = { by: 'unit', unit: '1.1', level: 'easy' } as const, ids = queueOf(src), v = { ...none, src, ids, at: 1, playing: true };
    for (const l of [HALF, DONE, DRILLED]) expect(cardOf(l, v)).toEqual({ k: '1.1', way: 'resume', clip: ids[1], here: true });
    expect(cardOf(HALF, { ...v, at: easy.length })).toMatchObject({ k: '1.1', here: false }); expect(cardOf(HALF, { ...v, playing: false }).here).toBe(false); expect(cardOf(HALF, { ...v, before: { src, ids, at: 0, line: 0 } }).here).toBe(false); expect(cardOf(MIX, v)).toMatchObject({ k: 's2', here: false });
  });
  it('页面上：名字、键对得上；正在放的时候也在', () => {
    const src = { by: 'unit', unit: '1.1', level: 'easy' } as const;
    for (const [l, name, go] of [[FRESH, nameOf('1.1'), names.start], [HALF, nameOf('1.1'), names.resume], [DONE, nameOf('1.1'), names.drill], [DRILLED, nameOf('1.1'), common.replay], [MIX, mixOf(2), names.resume]] as const) {
      set.learn = l; const x = html().replace(/<wbr\/?>/g, ''); expect(x.match(/data-main/g)).toHaveLength(1); expect(x).toContain(name); expect(x).toContain(`>${go}</span>`);
    }
    set.learn = HALF; set.deck = { ...none, src, ids: queueOf(src), at: 2, playing: true }; expect(html()).toContain('data-main');
  });
  it('没网：听过、下载过的才出；放不出来的不出，提示行在', () => {
    set.online = false; expect(html()).not.toContain('data-main'); expect(html()).toContain(home.off);
    // 放得出来的那件亮着，下面的方图都暗着：不能写「连上再听」
    set.learn = HALF; expect(html()).toContain('data-main'); expect(html()).toContain(home.lit); expect(html()).not.toContain(home.off);
    expect([canPlay('1.1', new Set(), FRESH), canPlay('1.1', new Set([easy[0]]), FRESH), canPlay('s2', new Set(), FRESH), canPlay('s2', new Set([mixed]), FRESH)]).toEqual([false, true, false, true]);
  });
});

describe('大卡接着他上次做的', () => {
  const DAY = 86400000, D = dayNo(T), yes = (_: string) => true, line = (s: string) => s.replace(/<wbr\/?>/g, '');
  const lesson = (id: string, clip?: string) => ({ id, g: 1, title: `标题${id}`, point: '〜ます／〜ました', words: [`${id}词`], ...(clip ? { clip } : {}) });
  const lessons = [lesson('1-01', '1.1-01'), lesson('1-02', '2.1-01'), lesson('1-03'), lesson('1-04', '4.1-01')];
  /** 学完头几节，各是几天以前 */
  const did = (...ago: number[]): Base => ago.reduce((b, n, i) => finishLesson(b, lessons[i], T - n * DAY), NONE);
  const at = (ago: number) => make({ recent: went, stays: { '1.1': stay(easy[2], T - ago * DAY) }, clips: { [easy[0]]: { heard: 1, at: T - ago * DAY } } });
  /** 在课程里做事是 ms 毫秒以前 */
  const ago = (b: Base, ms: number): Base => ({ ...b, at: T - ms }), old = (b: Base): Base => { const { at: _, ...rest } = b; return rest; };
  it('谁晚就接谁，看几点，不看哪天：学过课的人今天听完对话，大卡是那段对话；听完又去学了，是课', () => {
    expect(sideOf(at(0), ago(did(1, 0), 60000))).toBe('talk'); expect(sideOf(at(0.001), ago(did(1, 0), 10))).toBe('lesson');
    expect(sideOf(FRESH, did(3))).toBe('lesson'); expect(sideOf(at(2), did(3, 1))).toBe('lesson'); expect(sideOf(at(1), did(3, 2))).toBe('talk');
    // 正放着的就是他点的那件：接着听从原来那句起，还没走到下一句，停的时刻没变，也是在听
    expect(sideOf(at(1), did(0), true)).toBe('talk');
    // 头一次来的照旧；挑过词、答过词汇复习、学到一半的，都是在课程里做过事
    expect(sideOf(FRESH, NONE)).toBe('talk'); expect(sideOf(at(0), NONE)).toBe('talk');
    for (const b of [sift(did(3), 'x', false, T), answerWord(did(3), '1-01词', 'ear', true, T), startLesson(NONE, '1-01', T)]) expect(sideOf(at(1), b)).toBe('lesson');
  });
  it('以前的记录没写几点，只有哪天：课晚一天以上才是课；同一天分不出，照旧出对话。刷新多少次都一样', () => {
    expect(sideOf(FRESH, old(did(3)))).toBe('lesson'); expect(sideOf(at(2), old(did(3, 1)))).toBe('lesson'); expect(sideOf(at(1), old(did(1)))).toBe('talk'); expect(sideOf(at(1), old(did(3)))).toBe('talk');
    expect(sideOf(at(1), old(sift(did(3), 'x', false, T)))).toBe('lesson'); expect(sideOf(FRESH, old(sift(NONE, 'x', false, T)))).toBe('talk');
  });
  /** 复试那份记录：学完头一节，又把街坊 3.8 听完一段，停在下一段开头 */
  const next = pileOf('3.8', 'easy')[1], TOWN = make({ recent: [{ scene: 3, unit: '3.8' }], stays: { '3.8': { clip: next, line: 0, at: T } }, clips: heard([pileOf('3.8', 'easy')[0]]) });
  it('小卡接着听的，是他真停下的那一段：同一天学过的课推荐了别的，也不换', () => {
    const b = ago(did(0), -10), tip = (l: Learn, x: Base) => tipOf(l, x, lessons, yes); expect(sideOf(TOWN, b)).toBe('lesson');
    expect(talkOf(TOWN, none, tip(TOWN, b))).toEqual({ k: '3.8', way: 'resume', clip: next, here: false });
    // 课是后来哪天学完的，也还是他停下的那段
    const y = make({ ...TOWN, stays: { '3.8': stay(next, T - 3 * DAY) }, clips: {} }); expect(talkOf(y, none, tip(y, did(1)))).toMatchObject({ k: '3.8', way: 'resume' });
    // 学完一节，顺手听它推荐的，听到一半走了：真停下的是这一段
    const half = make({ ...y, clips: { '1.1-01': { heard: 0, at: 0, stop: 3, stopAt: T } } }); expect(talkOf(half, none, tip(half, did(1)))).toMatchObject({ k: '1.1', way: 'resume', clip: '1.1-01' });
    // 放了大半，已经算听过一遍了，可是没放完：停下的还是它
    const most = make({ ...y, clips: { '1.1-01': { heard: 1, at: T, stop: 3, stopAt: T } } }); expect(talkOf(most, none, tip(most, did(1)))).toMatchObject({ k: '1.1', way: 'resume', clip: '1.1-01' });
    // 后来又去听了别的：是后来那段
    const after = make({ ...half, stays: { '3.8': stay(next, T + 10) } }); expect(talkOf(after, none, tip(after, did(1)))).toMatchObject({ k: '3.8', way: 'resume' });
  });
  it('学到一半的，大卡是那一节；学完了、目录里没有的，照先后', () => {
    const b = startLesson(did(3), '1-04', T); expect(lessonOf(b, lessons)?.id).toBe('1-04'); expect(isHalf(b, '1-04')).toBe(true); expect(isHalf(b, '1-02')).toBe(false);
    expect(lessonOf(finishLesson(b, lessons[3], T), lessons)?.id).toBe('1-02'); expect(lessonOf({ ...b, lessons: { ...b.lessons, '1-04': D } }, lessons)?.id).toBe('1-02'); expect(lessonOf(startLesson(did(3), '9-99', T), lessons)?.id).toBe('1-02');
  });
  it('哪一回听的：放完了一件事、停的地方清掉了也认得；学完一节顺手听的那段不算', () => {
    expect(heardAt(FRESH)).toBe(0); expect(heardAt(at(2))).toBe(T - 2 * DAY); expect(heardAt(DONE)).toBe(T);
    // 关掉 App 的时候，播放会把眼前那段的 stopAt 改成那一刻，哪怕早就停了：不看它，不然去学完课再打开，大卡又是对话
    const l = make({ recent: went, stays: { '1.1': stay(easy[2], T - 60000) }, clips: { [easy[2]]: { heard: 0, at: 0, stop: 1, stopAt: T } } }); expect(heardAt(l)).toBe(T - 60000); expect(sideOf(l, ago(did(1), 30000))).toBe('lesson');
    expect(heardAt(make({ clips: heard(['2.1-01']) }))).toBe(0); expect(sideOf(make({ clips: heard(['2.1-01']) }), did(3))).toBe('lesson');
  });
  it('课推荐的对话：上回听对话以后学完的，还没听过的，刚学完的先', () => {
    const tip = (l: Learn, b: Base, can = yes) => tipOf(l, b, lessons, can);
    expect(tip(FRESH, NONE)).toBe(null); expect(tip(FRESH, did(3, 2))).toBe('2.1-01'); expect(tip(FRESH, did(3, 2, 1))).toBe('2.1-01'); expect(tip(FRESH, did(1, 1, 1, 1))).toBe('4.1-01');
    expect(tip(make({ clips: heard(['2.1-01']) }), did(3, 2))).toBe('1.1-01'); expect(tip(make({ clips: heard(['1.1-01', '2.1-01']) }), did(3, 2))).toBe(null); expect(tip(make({ clips: { '2.1-01': { heard: 0, at: 0, passed: T } } }), did(3, 2))).toBe('1.1-01');
    // 上回听对话以前学的，不再翻出来
    expect(tip(at(1), did(3, 2))).toBe(null); expect(tip(at(2), did(3, 2))).toBe(null); expect(tip(at(3), did(3, 2))).toBe('2.1-01');
    // 没网，那一段又没存的，不给；撤掉了的也不给
    expect(tip(FRESH, did(3, 2), (id) => id === '1.1-01')).toBe('1.1-01'); expect(tipOf(FRESH, did(1), [lesson('1-01', '99.9-01')], yes)).toBe(null);
  });
  it('听对话那边：接课推荐的那段；听到一半的写「继续听」；正放着别的，不打断', () => {
    expect(talkOf(FRESH, none, null)).toEqual(cardOf(FRESH, none)); expect(talkOf(DONE, none, '2.1-01')).toEqual({ k: '2.1', way: 'start', clip: '2.1-01', here: false, tip: true }); expect(lineOf(talkOf(DONE, none, '2.1-01'))).toBe(headOf('2.1-01')!.s);
    expect(talkOf(make({ clips: { '2.1-01': { heard: 0, at: 0, stop: 3, stopAt: T } } }), none, '2.1-01').way).toBe('resume'); expect(talkOf(HALF, none, easy[2])).toEqual(cardOf(HALF, none));
    const src = { by: 'unit', unit: '1.1', level: 'easy' } as const, on = { ...none, src, ids: queueOf(src), at: 1, playing: true }; expect(talkOf(HALF, on, '2.1-01')).toEqual(cardOf(HALF, on));
    const two = { by: 'unit', unit: '2.1', level: 'easy' } as const, ids = queueOf(two); expect(talkOf(HALF, { ...none, src: two, ids, at: ids.indexOf('2.1-01'), playing: true }, '2.1-01')).toMatchObject({ k: '2.1', way: 'resume', here: true });
  });
  it('存着的目录读不懂、缺东西，当没有；下一节照先后', () => {
    expect(lessonsFrom(JSON.stringify(lessons))).toEqual(lessons); for (const x of [null, '', '{', '[]', '{}', '[1]', '[null]', '[{"id":"1-01"}]']) expect(lessonsFrom(x), String(x)).toBe(null);
    expect(lessonOf(did(1), lessons)?.id).toBe('1-02'); expect(lessonOf(did(1, 1, 1, 1), lessons)).toBe(undefined);
  });
  describe('页面上', () => {
    let saved: string | null = null;
    beforeEach(() => { saved = JSON.stringify(lessons); vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'kiwari.lessons' ? saved : null), setItem: () => {} }); }); afterEach(() => { vi.unstubAllGlobals(); });
    const card = () => line(html()).split('class="hm-ways"')[0], ways = () => line(html()).split('class="hm-ways"')[1]?.split('class="hm-groups"')[0] ?? '';
    it('是课：大卡是下一节，底下有目录；课程那一块换成对话，写着接哪件事', () => {
      set.base = did(1); expect(card()).toContain(home.lesson.title('标题1-02')); expect(card()).toContain(`>${home.lesson.start}</span>`); expect(card()).toContain('href="#/basics"'); expect(html().match(/data-main/g)).toHaveLength(1); expect(html()).not.toContain('hold');
      expect(ways()).toContain(`<b>${home.talk.name}</b>`); expect(ways()).toContain(home.talk.line(names.start, nameOf('1.1'))); expect(ways()).toContain('href="#/speak"'); expect(ways()).not.toContain('#/basics');
      set.base = did(3, 2); expect(ways()).toContain(home.talk.line(names.start, nameOf('2.1')));
    });
    it('学过课的人听完街坊的一段：大卡是它；又回去做了课程的事，大卡是课，小卡还是它。每次都像刚刷新过', () => {
      set.learn = TOWN; set.base = ago(did(0), 60000); for (let i = 0; i < 2; i++) { expect(card()).toContain(nameOf('3.8')); expect(card()).toContain(`>${names.resume}</span>`); expect(ways()).toContain(`<b>${names.basics}</b>`); }
      set.base = ago(did(0), -10); for (let i = 0; i < 2; i++) { expect(card()).toContain(home.lesson.title('标题1-02')); expect(ways()).toContain(home.talk.line(names.resume, nameOf('3.8'))); expect(ways()).not.toContain(nameOf('1.1')); }
    });
    it('学到一半：键写「继续学」', () => {
      set.base = startLesson(NONE, '1-01', T); expect(card()).toContain(home.lesson.title('标题1-01')); expect(card()).toContain(`>${home.lesson.resume}</span>`); expect(card()).not.toContain(home.lesson.start);
    });
    it('是听对话、都学完了：照旧，课程在它那一块', () => {
      set.learn = HALF; set.base = did(3); expect(card()).toContain(nameOf('1.1')); expect(card()).not.toContain('#/basics'); expect(ways()).toContain(`<b>${names.basics}</b>`);
      set.learn = FRESH; set.base = did(1, 1, 1, 1); expect(card()).toContain(nameOf('4.1')); expect(card()).toContain(`>${names.start}</span>`); expect(ways()).toContain(`<b>${names.basics}</b>`);
    });
    it('目录还没有：先空着，不出一样再换一样。没网的时候不信存着的那份', () => {
      saved = null; set.base = did(1); expect(html()).toContain('box hm-card hold'); expect(html()).toContain('hm-way hold'); expect(html()).not.toContain(home.lesson.start);
      saved = JSON.stringify(lessons); set.online = false; expect(html()).toContain('hold'); expect(html()).not.toContain(home.lesson.start);
    });
    it('开关关了：大卡照旧，课程一处都不出', () => { set.base = did(1); set.basics = false; expect(card()).toContain(nameOf('1.1')); expect(html()).not.toMatch(/#\/(basics|speak)/); expect(html()).not.toContain('hold'); });
  });
});

describe('课程、口语', () => {
  const word = (id: string, o: Partial<CourseWord> = {}): CourseWord => ({ id, layer: 1, g: 1, set: '1-1', ja: id, zh: id, kana: id, ex: { ja: id, zh: id, kana: id }, ...o });
  const words = { a: word('a', { recording: 'a.mp3' }), b: word('b') }, lesson = (id: string, xs: string[]) => ({ id, g: 1, title: `标题 ${id}`, point: '', words: xs });
  const head: CourseHead = { sets: [{ id: '1-1', layer: 1, g: 1, name: '', words: ['a', 'b'] }], lessons: [lesson('1-01', ['a']), lesson('1-02', ['b'])], topics: [] };
  const did = (b: Base, id: string) => finishLesson(b, head.lessons.find((l) => l.id === id)!, T), ONE = did(NONE, '1-01'), ALL = did(ONE, '1-02'), DAY = 86400000;
  it('小字：没学过的写它是什么，学过的写下一节，都学完了照实说；读不到课程，写它是什么', () => {
    expect([courseLine(NONE, head), courseLine(ONE, head), courseLine(ALL, head)]).toEqual([home.course.about, home.course.next('标题 1-02'), home.course.done]);
    expect([courseLine(ONE, null), courseLine(ALL, null)]).toEqual([home.course.about, home.course.about]);
    // 学到一半的，写接着学它
    expect(courseLine(startLesson(ONE, '1-02', T), head)).toBe(home.talk.line(home.lesson.resume, '标题 1-02')); expect(courseLine(startLesson(NONE, '1-02', T), head)).toBe(home.talk.line(home.lesson.resume, '标题 1-02'));
    // 跳着学的，回到前面没学的那一节
    expect(courseLine(did(NONE, '1-02'), head)).toBe(home.course.next('标题 1-01'));
    // 课程还没写齐：手上的学完了，不说「全部学完了」
    expect(courseLine(ONE, { ...head, lessons: head.lessons.slice(0, 1) })).toBe(home.course.about);
  });
  it('有没有词要复习：今天刚学的明天才来；只剩要听的，又放不出声音，不说有', () => {
    expect(wordsWait(ONE, words, T, true)).toBe(false); expect(wordsWait(ONE, words, T + DAY, false)).toBe(true);
    const b = did(NONE, '1-02'); expect([wordsWait(b, words, T + DAY, false), wordsWait(b, words, T + DAY, true)]).toEqual([false, true]);
    // 整句归「看中文说」：只有它到日子的，不说有词要复习
    expect(wordsWait(answerSay(b, '1-02/0', true, T), words, T + DAY, false)).toBe(false); expect(wordsWait(answerSay(NONE, '1-02/0', true, T), words, T + DAY, true)).toBe(false); expect(wordsWait(NONE, words, T, true)).toBe(false);
  });
  it('学过、挑过词的才去读课程', () => {
    expect(begun(NONE)).toBe(false); expect(begun(startLesson(NONE, '1-01', T))).toBe(true); expect(begun({ ...NONE, topics: { x: dayNo(T) } })).toBe(false); expect(begun(ONE)).toBe(true); expect(begun({ ...NONE, words: { a: { sift: { yes: false, day: 1 } } } })).toBe(true);
  });
  it('页面上：排在大卡后面、方图前面，不等课程读完；开关关了都不出', () => {
    for (const b of [NONE, ONE]) {
      set.base = b; const x = html().replace(/<wbr\/?>/g, ''), at = ['data-main', 'href="#/basics"', 'href="#/speak"', '<h2'].map((k) => x.indexOf(k)); expect(at.every((n) => n > 0)).toBe(true); expect([...at].sort((p, q) => p - q)).toEqual(at);
      for (const t of [names.basics, names.speak]) expect(x).toContain(`<b>${t}</b>`); expect(x).toContain(home.speak); expect(x).toContain(home.course.about); expect(x).not.toContain(names.wordReview);
    }
    set.basics = false; expect(html()).not.toMatch(/#\/(basics|speak)/);
  });
  it('没网：课程没读到的暗着；有听过的，口语亮着', () => {
    const off = () => [...html().matchAll(/hm-way ([^"]*)"/g)].map((m) => m[1].includes('off'));
    expect(off()).toEqual([false, false]); set.online = false; expect(off()).toEqual([true, true]); set.learn = HALF; expect(off()).toEqual([true, false]);
  });
});
