import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCENES, UNITS } from '../content';
import { towns } from '../copy';
import pictures from '../data/pictures.json';
import { AREAS, areaOf, FOG, lookOf, OFF_MAP, picUrl, spotOf, TOWNS } from './atlas';
import { pathOf } from './names';

const ART = new URL('../../site/art/', import.meta.url);
const spots = AREAS.flatMap((a) => a.spots), houses = TOWNS.flatMap((t) => t.spots), places = SCENES.map((s) => String(s.no));
/** 用到的图：底图；图块（房子、每一档外观、雾），两条新街的也算 */
const lands = [...AREAS, ...TOWNS].map((a) => a.pic), tiles = [...new Set([FOG, ...spots.flatMap((s) => [s.pic, ...s.levels ?? []]), ...houses.map((h) => h.pic)])];
/** 一张 webp 多宽多高、带不带透明、多大。三种写法都认：VP8X（带透明的）、VP8（不带的）、VP8L（无损的） */
function shape(pic: string): { w: number; h: number; alpha: boolean; bytes: number } {
  const b = readFileSync(new URL(`${pic}.webp`, ART)), kind = b.toString('latin1', 12, 16), bytes = b.length;
  if (kind === 'VP8X') return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1, alpha: (b[20] & 16) > 0, bytes };
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, alpha: false, bytes };
  const n = b.readUInt32LE(21); return { w: (n & 0x3fff) + 1, h: ((n >>> 14) & 0x3fff) + 1, alpha: ((n >>> 28) & 1) > 0, bytes };
}
/** 图块在底图上占的那一块，都是百分比。底图 2:3，正方的图块高是宽的三分之二 */
const boxOf = (s: { x: number; base: number; width: number }) => ({ l: s.x - s.width / 2, r: s.x + s.width / 2, t: s.base - s.width * 2 / 3, b: s.base });

describe('图鉴的地图', () => {
  it('三片街区，每片六处；每一处都是 App 里真有的地方，一个地方只摆一处', () => {
    expect(AREAS.map((a) => a.id)).toEqual(['riverside', 'harbor', 'business']);
    for (const a of AREAS) expect(a.spots.length, a.id).toBe(6);
    for (const s of spots) expect(places, s.place).toContain(s.place);
    expect(new Set(spots.map((s) => s.place)).size).toBe(spots.length);
  });
  it('v4 的实装地点和图一一对应，便利店在樱川左上', () => {
    const rows = AREAS.map((area) => area.spots.map((s) => [s.place, s.pic.slice(2)].join(':')));
    expect(rows).toEqual([
      ['1:store-1', '2:diner', '15:salon', '17:pharmacy', '9:izakaya', '16:bank'],
      ['6:home', '3:park', '5:clinic', '18:post', '12:agency', '8:police'],
      ['4:station', '11:civic', '7:office', '10:phonebooth', '13:meeting', '14:switchboard'],
    ]);
    const shop = spotOf('1')!;
    expect(shop.x).toBeLessThan(50);
    expect(shop.base).toBe(Math.min(...AREAS[0].spots.map(s => s.base)));
  });
  it('App 里的每个地方，要么在地图上，要么写明不上地图；不会两边都在', () => {
    for (const p of OFF_MAP) { expect(places, p).toContain(p); expect(spotOf(p), p).toBeUndefined(); expect(areaOf(p), p).toBeUndefined(); }
    expect([...spots.map((s) => s.place), ...OFF_MAP].sort()).toEqual([...places].sort());
  });
  it('地方的号就是页面认的那个：查得到是哪一处、哪一片，点了有那一页', () => {
    for (const a of AREAS) for (const s of a.spots) {
      expect(spotOf(s.place), s.place).toBe(s); expect(areaOf(s.place), s.place).toBe(a); expect(String(Number(s.place)), s.place).toBe(s.place);
      const to = pathOf(Number(s.place)), unit = /^\/unit\/(.+)$/.exec(to)?.[1];
      expect(unit ? !!UNITS[unit] : to === `/scene/${s.place}`, `${s.place} ${to}`).toBe(true);
    }
    expect(spotOf('99')).toBeUndefined(); expect(spotOf('constructor')).toBeUndefined();
  });
  it('两条新街：各五栋，照盖的先后；不是地方，按地方查不到；每一栋都有名字和样子，写了的也都有房子', () => {
    expect(TOWNS.map((t) => [t.id, t.pic, ...t.spots.map((h) => h.id)])).toEqual([
      ['snow', 'm-snow', 'tram', 'hotel', 'cafe', 'cable', 'souvenir'],
      ['fuji', 'm-fuji', 'onsen', 'matcha', 'dango', 'kimono', 'florist'],
    ]);
    for (const h of houses) { expect(h.pic).toBe(`m-${h.id}`); expect(h).not.toHaveProperty('place'); expect(spotOf(h.id), h.id).toBeUndefined(); expect(areaOf(h.id), h.id).toBeUndefined(); }
    expect(houses.map((h) => h.id).sort()).toEqual(Object.keys(towns.houses).sort()); expect(TOWNS.map((t) => t.id)).toEqual(Object.keys(towns.names));
  });
  it('新街的五栋跟樱川的前五处站在同一个地方，一样大；第六块空着', () => {
    const old = AREAS[0].spots.map((s) => [s.x, s.base]);
    for (const t of TOWNS) { expect(t.spots.map((h) => [h.x, h.base]), t.id).toEqual(old.slice(0, 5)); for (const h of t.spots) expect(h.width, h.id).toBe(spotOf('2')!.width); }
  });
  it('数字都是百分比；图块整个落在底图里，同一片的互相不压着', () => {
    for (const a of [...AREAS, ...TOWNS]) {
      for (const s of a.spots) {
        for (const n of [s.x, s.base, s.width]) { expect(n, s.pic).toBeGreaterThan(0); expect(n, s.pic).toBeLessThan(100); }
        const { l, r, t, b } = boxOf(s); expect(Math.min(l, t), s.pic).toBeGreaterThanOrEqual(0); expect(Math.max(r, b), s.pic).toBeLessThanOrEqual(100);
      }
      for (const x of a.spots) for (const y of a.spots) if (x !== y) { const p = boxOf(x), q = boxOf(y); expect(p.r <= q.l || q.r <= p.l || p.b <= q.t || q.b <= p.t, `${x.pic} ${y.pic}`).toBe(true); }
    }
  });
  it('便利店有三档外观，别处只有一种：没写档的，一星到三星都是那一张；没来过的都是雾', () => {
    const many = spots.filter((s) => s.levels); expect(many.map((s) => s.place)).toEqual(['1']);
    const shop = many[0]; expect(new Set(shop.levels).size).toBe(3); expect(shop.pic).toBe(shop.levels![0]);
    expect(([0, 1, 2, 3] as const).map((n) => lookOf(shop, n))).toEqual([FOG, ...shop.levels!]);
    const one = spotOf('4')!; expect(([0, 1, 2, 3] as const).map((n) => lookOf(one, n))).toEqual([FOG, one.pic, one.pic, one.pic]);
    expect(tiles.filter((t) => t === FOG).length).toBe(1); expect(spots.some((s) => s.pic === FOG || s.levels?.includes(FOG))).toBe(false);
  });
  it('用到的图都有，名字都是 m- 开头；art 里 m- 开头的也都用着', () => {
    for (const p of [...lands, ...tiles]) expect(p, p).toMatch(/^m-[a-z0-9-]+$/);
    expect(new Set([...lands, ...tiles]).size).toBe(lands.length + tiles.length);
    expect(readdirSync(ART).filter((f) => f.startsWith('m-')).sort()).toEqual([...lands, ...tiles].map((p) => `${p}.webp`).sort());
    expect(picUrl(FOG)).toBe('./art/m-fog.webp');
  });
  it('底图是 2:3、不透明，不超过 200 KB；图块是正方的、透明底，不超过 30 KB', () => {
    for (const p of lands) { const s = shape(p); expect(s.w * 3, p).toBe(s.h * 2); expect(s.alpha, p).toBe(false); expect(s.w, p).toBeGreaterThanOrEqual(800); expect(s.bytes, p).toBeLessThanOrEqual(200_000); }
    for (const p of tiles) { const s = shape(p); expect(s.w, p).toBe(s.h); expect(s.alpha, p).toBe(true); expect(s.w, p).toBeGreaterThanOrEqual(240); expect(s.bytes, p).toBeLessThanOrEqual(30_000); }
  });
  it('这些图用到才下：不在「存到手机」每次都带的那一批里', () => {
    expect(pictures.filter((f) => f.startsWith('m-'))).toEqual([]);
  });
  it('图鉴的小图 i-atlas：跟别的 i- 一样 264 见方、透明底；是固定的小图，断网也带着', () => {
    const s = shape('i-atlas'); expect([s.w, s.h, s.alpha]).toEqual([264, 264, true]); expect(s.bytes).toBeLessThanOrEqual(36_000);
    expect(pictures).toContain('i-atlas.webp');
  });
});
