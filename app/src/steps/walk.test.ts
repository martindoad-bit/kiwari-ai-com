import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dayNo } from '../engine/day';
import type { Learn, Unit } from '../types';
import { askName, askSaid } from '../copy/phrases';
import { ALSO, LOOSE } from './clash';
import { alike } from './options';
import { also, bringBack, choicesFor, otherWay, SIZE, PALS, speaksFor, spread, turnsFor, waysFor } from './walk';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), asked = units.filter((u) => u.asks.length);
const at = (id: string) => units.find((u) => u.id === id)!;
const heads = JSON.parse(readFileSync(new URL('asks.json', dir), 'utf8')) as { id: string; unit: string; intent: string }[];
const more = (u: Unit) => heads.filter((a) => a.unit !== u.id && a.unit.split('.')[0] === u.id.split('.')[0]);
const tried = (x: Record<string, [v: number, ok: boolean][]>, how: 'pick' | 'self' = 'pick') => ({ cards: Object.fromEntries(Object.entries(x).map(([k, xs]) => [k, { from: 'drill', at: 1, step: 0, due: 1, tried: xs.map(([v, ok], i) => ({ day: i + 1, ok, how, v, pace: 'normal' })) }])), blooms: {}, done: {} }) as unknown as Learn;
const NEW = tried({}), SEEDS = ['a', 'b', 'c', 'd'];

describe('一组八句', () => {
  it('每件事都凑得出：不重样，挨着的不是同一问，都有录音', () => {
    for (const u of asked) for (const s of SEEDS) {
      const xs = turnsFor(NEW, u, s), all = u.asks.reduce((n, a) => n + waysFor(NEW, a, s).length, 0);
      expect(xs.length, u.id).toBe(Math.min(SIZE, all));
      expect(new Set(xs.map((x) => `${x.ask}/${x.v}`)).size).toBe(xs.length);
      if (u.asks.length > 2) for (let i = 1; i < xs.length; i++) expect(xs[i].ask, `${u.id} ${s}`).not.toBe(xs[i - 1].ask);
      for (const x of xs) { const v = u.asks.find((a) => a.id === x.ask)!.variants[x.v]; expect(!!v.recording && !v.off && !LOOSE.has(`${x.ask}/${x.v}`)).toBe(true); }
    }
  });
  it('六问的先每问一句；头一回放容易的说法', () => {
    const u = at('1.1'); for (const s of SEEDS) { const xs = turnsFor(NEW, u, s); expect(new Set(xs.map((x) => x.ask)).size).toBe(6); for (const a of u.asks) expect(a.variants[xs.find((x) => x.ask === a.id)!.v].lv).toBe(Math.min(...a.variants.filter((v) => !v.off).map((v) => v.lv))); }
  });
  it('上次没过的先问，换个没听过的说法', () => {
    const l = tried({ 'q:1.1-Q4': [[0, false]], 'q:1.1-Q1': [[0, true]] }); for (const s of SEEDS) { const [x] = turnsFor(l, at('1.1'), s); expect(x.ask).toBe('1.1-Q4'); expect(x.v).not.toBe(0); }
  });
  it('上回那天错过的，后来补对了，隔天也先来；今天才补对的不算', () => {
    const on = (day: number) => ({ ...NEW, cards: { 'q:1.1-Q4': { tried: [false, true].map((ok) => ({ day, ok, how: 'pick', kind: 'intent', v: 0, pace: 'normal' })) } } }) as unknown as Learn, today = dayNo(Date.now());
    for (const s of SEEDS) { expect(turnsFor(on(today - 1), at('1.1'), s)[0].ask).toBe('1.1-Q4'); expect(turnsFor(on(today), at('1.1'), s)[0].ask).not.toBe('1.1-Q4'); }
  });
  it('从哪一问进来，就从哪一问开头，后面再来两回', () => {
    for (const s of SEEDS) { const xs = turnsFor(NEW, at('1.1'), s, '1.1-Q3'); expect(xs).toHaveLength(8); expect(xs[0].ask).toBe('1.1-Q3'); expect(xs.filter((x) => x.ask === '1.1-Q3')).toHaveLength(3); }
    expect(turnsFor(NEW, at('1.1'), 'a', '没有这一问')).toHaveLength(8);
  });
  it('换个说法：不是刚才那句，也不是这一组里放过的', () => {
    const a = at('1.1').asks[0]; for (const s of SEEDS) expect([0, 1, 2]).not.toContain(otherWay(NEW, a, 0, [0, 1, 2], s)); expect(otherWay(NEW, { ...a, variants: a.variants.slice(0, 1) }, 0, [0], 'a')).toBe(0);
  });
  it('同一样东西隔开', () => { expect(spread(['a', 'a', 'a', 'b', 'c', 'd'], (x) => x)).toEqual(['a', 'b', 'c', 'a', 'd', 'a']); });
});

describe('没过的再来', () => {
  const run = (s: string, i: number, fine = '') => bringBack([...s], i, () => s[i], (x) => x, (x) => fine.includes(x)).join('');
  it('隔三句以上', () => { expect(run('abcdefgh', 1)).toBe('abcdebfgh'); });
  it('后面本来就有它：太近的往后挪，够远的不动', () => { expect(run('abacdefg', 0)).toBe('abcdaefg'); expect(run('abcdefab', 0)).toBe('abcdefab'); });
  it('后面有已经过了的，拿掉一句，还是那么长', () => { expect(run('abcdefab', 2, 'ab')).toBe('abcdefca'); });
  it('一句都说不出来的，一组也不会没完没了', () => { let xs = [...'abcdefgh']; for (let i = 0; i < 8; i++) xs = bringBack(xs, i, () => xs[i], (x) => x, () => false); expect(xs).toHaveLength(11); });
  it('快到头了：没排着的不来，排着的挪到最后，隔不出两句的也不来', () => { expect(run('abcdefgh', 6)).toBe('abcdefgh'); expect(run('abcdefgh', 4)).toBe('abcdefghe'); expect(run('abcdefeg', 4)).toBe('abcdefge'); expect(run('abcdefgf', 5)).toBe('abcdefg'); });
});

describe('三个选项', () => {
  it('真的每一句：三个不重样，一个对；错的说得通的不摆', () => {
    const bad: string[] = []; let n = 0;
    for (const u of asked) for (const a of u.asks) for (const v of waysFor(NEW, a, 'x')) for (const s of SEEDS) {
      n++; const t = { ask: a.id, v }, xs = choicesFor(u, t, s + v, more(u)), wrong = xs.filter((x) => !x.right);
      if (xs.length !== 3 || wrong.length !== 2 || new Set(xs.map((x) => x.text)).size !== 3) bad.push(`${a.id}/${v} ${xs.map((x) => x.text).join('｜')}`);
      if (u.asks.length > 1) for (const w of wrong) { const b = u.asks.find((x) => askSaid(x.intent) === w.text); if (b && also(u, t, b)) bad.push(`${a.id}/${v} 也说得通：${w.text}`); }
      for (const w of wrong) if (alike(askName(w.text), askName(xs.find((x) => x.right)!.text))) bad.push(`${a.id}/${v} 太像：${w.text}`);
    }
    expect(bad).toEqual([]); expect(n).toBeGreaterThan(7000);
  });
  it('同一句话挂在两问下面的，不会一起出', () => {
    const u = at('1.1'), i = u.asks[5].variants.findIndex((v) => v.ja.includes('あちらの精算機')); for (const s of 'abcdefghij') expect(choicesFor(u, { ask: '1.1-Q6', v: i }, s).map((x) => x.text)).not.toContain('让你刷卡、按屏幕');
  });
  it('都是在问的先挑：听语气选不出来', () => { for (const s of 'abcdefghij') expect(choicesFor(at('1.1'), { ask: '1.1-Q1', v: 0 }, s).filter((x) => x.text.startsWith('让你'))).toEqual([]); });
  it('写成整句，接在「这句话是什么意思？」后面念得通（裁决 118）：「告诉你」「问你」都留着', () => { for (const s of 'abcdefghijkl') { for (const x of choicesFor(at('5.4'), { ask: '5.4-Q1', v: 0 }, s)) expect(x.text).toMatch(/^告诉你/); expect(choicesFor(at('1.1'), { ask: '1.1-Q1', v: 0 }, s).find((x) => x.right)!.text).toBe('问你要不要袋子'); } });
  it('开头不露馅：对的是「告诉你」，错的不会两个都是「问你」；反过来也是', () => {
    const asks = (x: string) => /^问|问你|接着问|提问/.test(x), bad: string[] = [];
    for (const u of asked) if (u.asks.length > 1) for (const a of u.asks) for (const v of waysFor(NEW, a, 'x')) for (const s of SEEDS) { const xs = choicesFor(u, { ask: a.id, v }, s + v, more(u)), r = asks(xs.find((x) => x.right)!.text); if (xs.every((x) => x.right || asks(x.text) !== r)) bad.push(`${a.id}/${v} ${xs.map((x) => x.text).join('｜')}`); }
    expect(bad).toEqual([]);
  });
  it('借来的（PALS）都还在，都是同一个地方别的事里的', () => { const ids = new Set(heads.map((a) => a.id)), place = (x: string) => x.split('.')[0]; expect(Object.entries(PALS).filter(([k, xs]) => !ids.has(k) || xs.some((x) => !ids.has(x) || place(x) !== place(k) || x.split('-')[0] === k.split('-')[0]))).toEqual([]); });
  it('两个都对的不摆：今天不回来了／人现在不在，下个月哪天来不了／哪天能来', () => { for (const s of 'abcdefghijkl') { for (const v of [0, 1, 2, 3]) expect(choicesFor(at('14.2'), { ask: '14.2-Q2', v }, s, more(at('14.2'))).map((x) => x.of)).not.toContain('14.2-Q1'); expect(choicesFor(at('7.8'), { ask: '7.8-Q3', v: 2 }, s, more(at('7.8'))).map((x) => x.of)).not.toContain('7.8-Q1'); } });
  it('只有一问的，选这句的意思', () => { const xs = choicesFor(at('0.1'), { ask: '0.1-Q1', v: 3 }, 'a'); expect(xs.find((x) => x.right)!.text).toBe('听得见吗？'); });
  it('表里写的，内容里都有', () => {
    const ok = (k: string) => { const [q, v] = k.split('/'), a = asked.flatMap((u) => u.asks).find((x) => x.id === q); return !!a && (v === undefined || (!!a.variants[Number(v)] && !a.variants[Number(v)].off)); };
    expect([...Object.entries(ALSO).flatMap(([k, xs]) => [k, ...xs]), ...LOOSE].filter((k) => !ok(k))).toEqual([]);
  });
});

describe('练说', () => {
  const ids = (l: Learn, u: string, s: string, can = false) => speaksFor(l, at(u), s, can).map((x) => x.key), say = (xs: string[], ok: boolean) => tried(Object.fromEntries(xs.map((k) => [k, [[0, ok]]])), 'self');
  it('每件有人问话的事都练得了，都有示范；一句一条，不重样', () => {
    for (const u of asked) { const xs = speaksFor(NEW, u, 'a'); expect(xs.length, u.id).toBeGreaterThan(2); expect(xs.length).toBeLessThanOrEqual(SIZE); expect(new Set(xs.map((x) => x.key)).size).toBe(xs.length); for (const x of xs) { expect(x.key).toMatch(/^m:.+(-say|-Q\d+\/r)\/\d+$/); expect(!!x.p.recording && (!x.them || !!x.them.recording), `${u.id} ${x.p.ja}`).toBe(true); } }
  });
  it('结账没有「你要说的」：用怎么答，对方先开口', () => { const xs = speaksFor(NEW, at('1.1'), 'a'); expect(xs).toHaveLength(8); expect(xs.every((x) => x.them && x.key.startsWith('m:1.1-Q'))).toBe(true); });
  it('「はい」不练；「3 号是吧」前面问的也得有 3 号；不拿会答反的那句来问', () => { for (const s of SEEDS) for (const x of speaksFor(NEW, at('1.1'), s)) { expect(x.p.ja).not.toBe('はい。'); if (/3/.test(x.p.zh)) expect(x.them!.zh).toMatch(/3/); if (x.p.ja === 'アプリで。') expect('yes' in x.them!).toBe(false); } });
  it('有「你要说的」：先说那几句', () => { expect(ids(NEW, '1.7', 'a').filter((k) => k.startsWith('m:1.7-say/'))).toHaveLength(6); });
  it('上次没说出来的先来，最多两句；没说过的接着', () => {
    expect(ids(say(['m:1.7-say/3'], false), '1.7', 'b')[0]).toBe('m:1.7-say/3');
    const first = ids(NEW, '8.1', 'a'), next = ids(say(first, false), '8.1', 'b'); expect(next.slice(0, 3).filter((k) => first.includes(k))).toHaveLength(2); expect(next.filter((k) => first.includes(k))).toHaveLength(2);
  });
  it('再来一组：没说过的还有，就不重复上一组', () => { for (const u of ['8.1', '10.1', '1.1']) { const first = ids(NEW, u, 'a'), next = ids(say(first, true), u, 'b'), all = speaksFor(NEW, at(u), 'a', false, 99).length; expect(next.filter((k) => first.includes(k)).length, u).toBe(Math.max(0, SIZE * 2 - all)); } });
  it('没有录音的：手机念得出才练', () => {
    const quiet = (can: boolean) => speaksFor(NEW, at('8.1'), 'a', can, 99).filter((x) => !x.p.recording); expect(quiet(false)).toEqual([]); expect(quiet(true).map((x) => x.p.ja)).toContain('救急車をお願いします。');
  });
  it('同一句，下回换一种问法', () => { const k = 'm:2.1-Q1/r/0', them = (l: Learn) => speaksFor(l, at('2.1'), 'a', false, 99).find((x) => x.key === k)!.them!.ja; expect(them(say([k], true))).not.toBe(them(NEW)); });
});
