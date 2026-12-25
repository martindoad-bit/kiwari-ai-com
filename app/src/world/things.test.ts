import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SCENES, UNIT_ORDER } from '../content';
import { tilesOf } from '../pages/place-kit';
import { plain } from './cast';
import { things } from '../copy/things';
import { thing } from './things';

/** 一个汉字算一格，字母、数字、空格算半格 */
const wide = (s: string) => [...s].reduce((n, c) => n + (/[\x20-\x7e]/.test(c) ? .5 : 1), 0);
it('每件事都有短名和小图；名字两到六个字，图真的在', () => {
  expect(Object.keys(things).sort()).toEqual([...UNIT_ORDER].sort());
  for (const u of UNIT_ORDER) { const t = thing(u); expect(wide(t.name), `${u} ${t.name}`).toBeGreaterThanOrEqual(2); expect(wide(t.name), `${u} ${t.name}`).toBeLessThanOrEqual(6); expect(existsSync(new URL(`../../site/art/i-${t.icon}.webp`, import.meta.url)), `${u} ${t.icon}`).toBe(true); }
});
it('同一个地方里，名字和图都不重样', () => {
  for (const s of SCENES) for (const k of ['name', 'icon'] as const) { const xs = tilesOf(s.no).map((u) => thing(u)[k]); expect(new Set(xs).size, `${s.no} ${k} ${xs}`).toBe(xs.length); }
});
it('认得出事：垃圾袋和购物袋、取号和小票、自助机和有人收银、收快递和没收到，各是各的图', () => {
  for (const [a, b] of [['6.7', '1.1'], ['6.7', '0.12'], ['11.1', '1.7'], ['0.8', '5.5'], ['0.8', '1.7'], ['1.3', '1.1'], ['6.2', '6.1'], ['8.1', '5.1']]) expect(thing(a).icon, `${a} ${b}`).not.toBe(thing(b).icon);
});
it('报警、出急事的不放人和玩偶', () => {
  const people = /^(huahua|ting|wen|qiang|caretaker|bear|colleague|driver|friend|otter|sparrow|station|tanuki)\b/;
  for (const u of UNIT_ORDER) if (plain(u)) expect(thing(u).icon, u).not.toMatch(people);
});
