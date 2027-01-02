/** 图鉴入口归外壳。「我的」上面四块是练到哪了，下面是添加到主屏幕、个人记录、设备支持的下载和设置。 */
import { existsSync, readFileSync } from 'node:fs';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cloud } from '../cloud';
import { cloud, common, forms, progress as words, records, sentences, settings, towns } from '../copy';
import { install } from '../copy/install';
import type { Way } from '../install';
import { dayNo } from '../engine/day';
import type { Base, FormBox, MemBox, TimeBox } from '../store';
import { emptyLearn } from '../store/shape';
import type { Learn } from '../types';
import { unitName } from './ca-kit';
import Me from './Me';
import { Help } from './MeDone';
import Settings from './Settings';

/** 测试里拨的：图鉴、练习时间、变形的开关、谁的记录（五份）、云、这台设备存不存得了、怎么添加到主屏幕（null 是不用加）。开关两头都自己拨，不看 flags.ts 现在写的是开是关：哪天关掉它，这里不拦 */
const set = vi.hoisted(() => ({ atlas: true, time: true, formsOn: true, now: 0, learn: null as unknown, base: { words: {}, says: {}, lessons: {}, topics: {} } as Base, mem: { items: {}, set: { words: 10, lines: 5 } } as MemBox, spent: { me: 'a', days: {} } as TimeBox, forms: { tries: {}, seen: {} } as FormBox, cloud: { state: 'off', email: null, at: null } as Cloud, can: false, way: null as Way | null }));
vi.mock('../flags', async (real) => { const m = await real<typeof import('../flags')>(); return { ...m, FLAGS: { ...m.FLAGS, get atlas() { return set.atlas; }, get time() { return set.time; }, get forms() { return set.formsOn; } } }; });
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => set.learn, useBase: () => set.base, useMem: () => set.mem, useTime: () => set.spent, useForms: () => set.forms, useLost: () => false }));
vi.mock('../progress', async (real) => { const m = await real<typeof import('../progress')>(); return { ...m, useProgress: () => m.progress({ learn: set.learn as Learn, mem: set.mem, time: set.spent, base: set.base }, set.now) }; });
vi.mock('../cloud', async (real) => ({ ...(await real<typeof import('../cloud')>()), useCloud: () => set.cloud }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useCanSave: () => set.can }));
vi.mock('../install', async (real) => ({ ...(await real<typeof import('../install')>()), useInstall: () => ({ way: set.way, device: set.way ? 'iPhone' : null, closed: true }) }));

const { names } = common, NOW = new Date(2026, 11, 24, 21).getTime(), DAY = 86400000;
/** 全新的人；听过几段、熟了一件事的人 */
const fresh = (): Learn => emptyLearn();
const used = (): Learn => ({ ...emptyLearn(), clips: { '1.1-01': { heard: 2, at: NOW }, '4.1-01': { heard: 1, at: NOW - DAY } }, done: { '1.1': NOW - DAY } });
/** 画出来的每一行，从上到下：去哪、小图、名字、带不带小字 */
const rows = (learn: Learn, can = false) => {
  set.learn = learn; set.can = can;
  const html = renderToStaticMarkup(createElement(Me)), box = /<nav class="box">(.*?)<\/nav>/s.exec(html)?.[1] ?? '';
  return [...box.matchAll(/<a class="li" href="#([^"]*)">(.*?)<\/a>/gs)].map(([, to, inside]) => ({ to, icon: /<img class="pix" src="\.\/art\/i-([^"]*)\.webp"/.exec(inside)?.[1], name: /<b>([^<]*)<\/b>/.exec(inside)?.[1], sub: inside.includes('<small>') }));
};
const tos = (learn: Learn, can = false) => rows(learn, can).map((r) => r.to);
const NONE: Base = { words: {}, says: {}, lessons: {}, topics: {} }, NEW: MemBox = { items: {}, set: { words: 10, lines: 5 } }, D = dayNo(NOW);
const item = (from = D, day = D) => ({ s: 3, d: 5, due: day + 3, last: day, from, n: 1, tries: [{ day, g: 3 as const, k: 'ear' }] });
const spent = (days: Record<number, object>): TimeBox => ({ me: 'a', days: Object.fromEntries(Object.entries(days).map(([d, x]) => [d, { a: x }])) });
const draw = (page: () => ReactNode) => renderToStaticMarkup(createElement(page));
/** 去掉标签，只剩看得见的字 */
const text = (html: string) => html.replace(/<[^>]*>/g, '');
beforeEach(() => { vi.useFakeTimers({ now: NOW, toFake: ['Date'] }); Object.assign(set, { atlas: true, time: true, formsOn: true, forms: { tries: {}, seen: {} }, now: NOW, way: null, base: NONE, mem: NEW, spent: { me: 'a', days: {} }, cloud: { state: 'off', email: null, at: null }, can: false, learn: fresh() }); });
afterEach(() => { vi.useRealTimers(); });

it('图鉴独立后，「我的」不再重复放入口。个人记录、下载和设置保持原来的条件和顺序', () => {
  expect(tos(fresh())).toEqual(['/settings']);
  expect(tos(fresh(), true)).toEqual(['/downloads', '/settings']);
  expect(tos(used())).toEqual(['/known', '/records', '/settings']);
  expect(tos(used(), true)).toEqual(['/known', '/records', '/downloads', '/settings']);
  expect(rows(used(), true).map((r) => r.name)).toEqual([names.known, names.records, names.download, names.settings]);
  expect(rows(used())[0].sub).toBe(true);
});

it('图鉴开关不影响「我的」，有无记录都不出现图鉴入口', () => {
  for (const learn of [fresh(), used()]) for (const can of [false, true]) {
    set.atlas = true; const on = rows(learn, can);
    set.atlas = false; const off = rows(learn, can);
    expect(on.map((r) => r.to)).not.toContain('/atlas');
    expect(off).toEqual(on);
  }
});

it('每一行的小图是画里现成的一张，一页里不重样', () => {
  const all = rows(used(), true);
  expect(all).toHaveLength(4);
  for (const r of all) expect(existsSync(new URL(`../../site/art/i-${r.icon}.webp`, import.meta.url)), r.to).toBe(true);
  expect(new Set(all.map((r) => r.icon)).size).toBe(all.length);
});

it('「添加到主屏幕」在第一行，关过首页的卡片也在；不用加的时候不出。设置里没有这一行', () => {
  const first = /<nav class="box"><button type="button" class="li">.*?<b>([^<]*)<\/b>/s;
  for (const learn of [fresh(), used()]) {
    set.learn = learn; set.way = null;
    expect(draw(Me)).not.toContain(install.title);
    const before = rows(learn);
    set.way = 'safari';
    expect(first.exec(draw(Me))?.[1]).toBe(install.title);
    expect(rows(learn), '别的行不变').toEqual(before);
    const st = draw(Settings);
    expect(st).toContain(settings.backup); expect(st).not.toContain(install.title);
  }
});

it('设置：什么都没有，备份按不了，也不出「清除」；只有课程的、只有单词句子的、只有练习时间的，也算有', () => {
  const look = (learn: Learn, base: Base, mem = NEW, time: TimeBox = { me: 'a', days: {} }) => {
    Object.assign(set, { learn, base, mem, spent: time });
    const html = renderToStaticMarkup(createElement(Settings)), save = [...html.matchAll(/<button[^>]*>(?:(?!<\/button>).)*<\/button>/gs)].map((m) => m[0]).find((b) => b.endsWith(`${settings.save}</button>`))!;
    return { save: !/^<button[^>]* disabled/.test(save), clear: html.includes(settings.clear) };
  };
  expect(look(fresh(), NONE)).toEqual({ save: false, clear: false });
  expect(look(used(), NONE)).toEqual({ save: true, clear: true });
  for (const base of [{ ...NONE, words: { 袋: { sift: { yes: true, day: 1 } } } }, { ...NONE, says: { '1-03/2': { step: 0, due: 1, tried: [] } } }, { ...NONE, lessons: { '1-01': 1 } }, { ...NONE, topics: { food: 1 } }]) expect(look(fresh(), base), JSON.stringify(base)).toEqual({ save: true, clear: true });
  for (const id of ['w:会社', 's:1-03', 'l:1.1-01/2']) expect(look(fresh(), NONE, { ...NEW, items: { [id]: item() } }), id).toEqual({ save: true, clear: true });
  expect(look(fresh(), NONE, NEW, spent({ [D - 9]: { hear: 30 } }))).toEqual({ save: true, clear: true });
});

it('清除时按键名删口语停在半路的那几句：那边换了键名，这里要跟着换', () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8'), key = /const KEY = '([^']+)'/.exec(read('./SpeakHalf.ts'))?.[1];
  expect(key).toBeTruthy(); expect(read('./Settings.tsx')).toContain(`removeItem('${key}')`);
});

describe('练到哪了', () => {
  it('第一天：一张画，一个绿按钮去听对话，再练多久有第一栋房子；一个数都不编', () => {
    const html = draw(Me), t = text(html);
    expect(html.match(/btn primary/g)).toHaveLength(1); expect(html).toMatch(new RegExp(`<a class="btn primary wide" href="#/">${records.start}</a>`)); expect(html).toContain('s-second-');
    expect(t).toContain(words.today.none); expect(t).toContain(words.time.next(1800)); expect(html).toContain('m-tram.webp'); expect(html).toContain('href="#/atlas?town=snow"');
    expect(t).toContain(`${names.unseen} 2000`); expect(t).not.toContain(words.known(0, 2000)); expect(t).not.toContain(words.time.week); expect(t).not.toContain(words.today.title);
  });
  it('练了几天的：今天几分钟、三样各多少、这周七天、一共；学过还没掌握的，两个数一起写', () => {
    set.spent = spent({ [D]: { hear: 540, say: 240, quiz: 300 }, [D - 1]: { hear: 720 } }); set.mem = { ...NEW, items: { 'w:a': item(), 'w:b': item(D - 3) } }; set.learn = used();
    const html = draw(Me), t = text(html);
    expect(t).toContain(`${common.day.today} 18分钟`); for (const [k, s] of [['hear', 540], ['say', 240], ['quiz', 300]] as const) expect(t).toContain(words.time.what[k] + words.spent(s));
    // 12 月 24 日是周四
    expect(html).toContain(`<li class="today" aria-label="${words.time.day(3, 1080)}">`); expect(html).toContain(`<li class="past" aria-label="${words.time.day(2, 720)}">`); expect(html.match(/<li class="later"/g)).toHaveLength(3);
    expect(t).toContain(words.time.total(1800)); expect(t).toContain(towns.fresh(towns.houses.tram.name)); expect(html).not.toContain('btn primary'); expect(html).not.toContain('s-second-');
    expect(t).toContain(words.known(0, 2000) + `${names.learning} 2`); expect(t).toContain(words.known(1, 118)); expect(t).toContain(names.vocab + words.today.words(1, 1)); expect(t).toContain(words.today.clips(1));
  });
  it('试用的头一天：9 分钟，三样 1、不到 1、8；听后回答了三句，「今天练了什么」里有口语', () => {
    const c = (day = D) => ({ from: 'drill' as const, at: NOW, step: 1, due: day + 3, tried: [{ day, ok: true, how: 'self' as const, kind: 'say' as const, pace: 'normal' as const }] });
    set.spent = spent({ [D]: { hear: 46.623, say: 32.735, quiz: 465.451 } }); set.mem = { ...NEW, items: { 'w:a': item() } }; set.learn = { ...fresh(), cards: { 'm:4.2-10/4': c(), 'm:5.2-04/7': c(), 'm:4.2-06/2': c(), 'm:1.4-02/2': c(D - 1) } };
    const t = text(draw(Me)); expect(t).toContain(`${common.day.today} 9分钟`); expect(t).toContain(`${words.time.what.hear}1 分钟${words.time.what.say}不到 1 分钟${words.time.what.quiz}8 分钟`); expect(t).toContain(`${names.speak}${sentences.daily.each(3)}${unitName('4.2')}、${unitName('5.2')}`);
    // 换上这一版的当天：上午说过，那时候还不记开口的时间。不说今天没练
    set.spent = spent({}); set.mem = NEW; const old = text(draw(Me)); expect(old).not.toContain(words.today.none); expect(old).toContain(names.speak + sentences.daily.each(3));
  });
  it('从 V18 升上来：「一共练了」底下说一句以前只记了听对话；没有老时间的不说，图鉴关了也说', () => {
    expect(words.time.old).toBeTruthy(); set.spent = { me: 'a', days: { [D - 1]: { 'a-old': { hear: 65 } } } }; const at = words.time.total(65) + words.time.old;
    expect(text(draw(Me))).toContain(at); set.atlas = false; expect(text(draw(Me))).toContain(at); set.atlas = true;
    set.spent = spent({ [D - 1]: { hear: 65 } }); expect(text(draw(Me))).not.toContain(words.time.old); set.spent = spent({}); expect(text(draw(Me))).not.toContain(words.time.old);
  });
  it('学习进度：单词、句子点进自己的页；对话没有一页列得出是哪几件，点不了，也没有箭头', () => {
    set.learn = used(); const html = draw(Me), rows = [...html.matchAll(/<(a|div) class="li md-got[^"]*"(?: href="#([^"]*)")?>(.*?)<\/\1>/gs)].map(([, tag, to, inside]) => [tag, to, inside.includes('<svg')]);
    expect(rows.slice(0, 2)).toEqual([['a', '/words', true], ['a', '/lines', true]]); expect(rows[2]).toEqual(['div', undefined, false]); expect(rows).toHaveLength(3); expect(text(html)).toContain(`${names.learning} 1`);
  });
  it('学习进度里有变形：练过的才出，动词、形容词各一行，写学到哪种形，点了去各自的页；不写还差多少；开关关了不出', () => {
    const box = (...ids: string[]): FormBox => ({ tries: Object.fromEntries(ids.map((id, i) => [id, [{ day: D, at: NOW + i, ok: true, k: 'tail' as const }]])), seen: {} });
    const rows = (...ids: string[]) => { set.forms = box(...ids); return [...draw(Me).matchAll(/<a class="li md-got" href="#(\/forms\/[^"]*)">(.*?)<\/a>/gs)].map(([, to, inside]) => [to, text(inside), inside.includes('me-bar')]); };
    const verb = ['/forms/verb', forms.title.verb + forms.line('verb', 'masu'), false], adj = ['/forms/adj', forms.title.adj + forms.line('adj', 'a-nai'), false];
    expect(rows()).toEqual([]); expect(rows('読む/type', '読む/masu')).toEqual([verb]); expect(rows('高い/a-nai')).toEqual([adj]); expect(rows('読む/type', '読む/masu', '高い/a-nai')).toEqual([verb, adj]);
    // 跟单词、句子挨着，在对话上面：点得动的在一起
    const html = draw(Me), at = ['href="#/lines"', 'href="#/forms/verb"', 'href="#/forms/adj"', 'class="li md-got flat"'].map((k) => html.indexOf(k)); expect(at.every((n) => n > 0)).toBe(true); expect([...at].sort((a, b) => a - b)).toEqual(at);
    set.formsOn = false; expect(rows('読む/type', '高い/a-nai')).toEqual([]);
  });
  it('学习进度的问号：单词句子、变形、对话各一段，各说各的怎么算；没有变形那两行，不说变形的', () => {
    const says = (shapes: boolean) => [...renderToStaticMarkup(createElement(Help, { shapes })).matchAll(/<p>(.*?)<\/p>/gs)].map(([, x]) => text(x));
    expect(says(true)).toEqual([words.about, forms.how, words.things.how]); expect(says(false)).toEqual([words.about, words.things.how]);
  });
  it('今天没练、以前练过：不放头一回那张画，这周照样看得见；这周也没有，七根柱子不出', () => {
    set.spent = spent({ [D - 1]: { hear: 720 } }); set.learn = { ...used(), clips: {} }; const html = draw(Me); expect(text(html)).toContain(words.today.none); expect(html).not.toContain('s-second-'); expect(text(html)).toContain(words.time.week);
    set.spent = spent({ [D - 9]: { hear: 720 } }); expect(text(draw(Me))).not.toContain(words.time.week);
  });
  it('图鉴关了：只写一共多久，不提房子，也没有去图鉴的', () => {
    set.atlas = false; set.spent = spent({ [D]: { hear: 720 } }); const html = draw(Me); expect(text(html)).toContain(words.time.total(720)); expect(html).not.toContain('/atlas'); expect(html).not.toContain('m-tram');
  });
  it('练习时间的开关关了：跟以前一样，一张季节画、几行入口', () => {
    set.time = false; set.spent = spent({ [D]: { hear: 720 } }); set.learn = used(); const html = draw(Me);
    expect(html).toContain('<img class="me-pic"'); expect(text(html)).not.toContain(words.title); expect(text(html)).not.toContain(words.time.total(720)); expect(html).not.toContain('me-look');
  });
});

describe('登录和同步', () => {
  const look = (c: Partial<Cloud>) => { set.cloud = { state: 'idle', email: 'a@b.co', at: NOW, ...c }; set.learn = used(); return text(draw(Settings)); };
  it('没有云：整块不出', () => { expect(look({ state: 'off' })).not.toContain(cloud.title); });
  it('没登录：说清存到哪；邮箱、发验证码', () => { const t = look({ state: 'out', email: null }); for (const x of [cloud.about, cloud.email, cloud.send]) expect(t).toContain(x); expect(t).not.toContain(cloud.sync); });
  it('登录了：上次什么时候；正在同步；没对上；一次都没对过的不写', () => {
    expect(look({ at: NOW - 5 * 60_000 })).toContain(cloud.last(cloud.ago(5))); expect(look({ at: NOW - 3 * DAY })).toContain(cloud.last(common.day.ago(3)));
    expect(look({ state: 'busy' })).toContain(cloud.going); expect(look({ state: 'waiting' })).toContain(cloud.off);
    const t = look({ at: null }); expect(t).toContain(cloud.on('a@b.co')); expect(t).not.toContain(cloud.last('')); for (const x of [cloud.sync, cloud.leave.title, cloud.drop.title]) expect(t).toContain(x);
  });
});
