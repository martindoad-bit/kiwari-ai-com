import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Unit, Word } from '../types';
import { rubyParts } from '../ui/text';
import { bitsOf, lineOf, rubyFrom } from './home';

const dir = new URL('../../site/content/', import.meta.url), json = <T,>(f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as T;
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => json<Unit>(f)), words = json<Record<string, Word>>('words.json');

describe('从整句假名量出每块汉字的读音', () => {
  it('量得出的标上', () => {
    expect(rubyFrom('火曜はお休みです。', 'かようはおやすみです。')).toBe('{火曜|かよう}はお{休|やす}みです。');
    expect(rubyFrom('切手は1枚110円です。', 'きってはいちまいひゃくじゅうえんです。')).toBe('{切手|きって}は{1枚110円|いちまいひゃくじゅうえん}です。');
  });
  it('有两种切法的不猜；全是假名的不用标；对不上的不标', () => {
    expect(rubyFrom('母はは', 'はははは')).not.toMatch(/undefined/);
    expect(rubyFrom('こちらです', 'こちらです')).toBeNull();
    expect(rubyFrom('明日です', 'きょうでした')).toBeNull();
  });
  it('题库里的句子：标出来的读音连起来就是原来的假名', () => {
    let all = 0, got = 0;
    for (const u of units) for (const b of u.bank) {
      if (!b.kana || !/[\u4e00-\u9fff]/.test(b.audio)) continue;
      all++; const r = rubyFrom(b.audio, b.kana); if (!r) continue; got++;
      expect(rubyParts(r).map((x) => (typeof x === 'string' ? x : x[0])).join('')).toBe(b.audio);
    }
    expect(got / all).toBeGreaterThan(0.95);
  });
});
describe('能点的词', () => {
  it('问法、答法、你要说的、题里的句子，有汉字、片假名的大多点得开', () => {
    const ps = units.flatMap((u) => [...u.asks.flatMap((a) => [...a.variants.filter((v) => !v.off), ...a.replies]), ...u.say, ...u.tests.map((t) => t.listen), ...u.bank.filter((b) => b.mode !== '看').map((b) => ({ ja: b.audio, ruby: b.ruby, kana: b.kana ?? b.read, zh: b.zh }))]).filter((p) => /[\u4e00-\u9fffァ-ヶ]/.test(p.ja));
    const on = ps.filter((p) => lineOf(p, false, words).w!.length);
    expect(on.length / ps.length).toBeGreaterThan(0.8);
    for (const p of on) for (const [s, e, k] of lineOf(p, false, words).w!) { expect(words[k]).toBeTruthy(); expect(e).toBeGreaterThan(s); expect(e).toBeLessThanOrEqual(p.ja.length); }
  });
  it('说明里括起来的日文认得出', () => {
    expect(bitsOf('「頭」是开头。「来月の頭」就是下个月头几天。')).toEqual([{ s: '頭', ja: true }, { s: '是开头。' }, { s: '来月の頭', ja: true }, { s: '就是下个月头几天。' }]);
  });
});
