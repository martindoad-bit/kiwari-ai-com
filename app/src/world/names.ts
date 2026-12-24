/**
 * 地名、事名全从这里拿，别处不自己拼（names.test.ts 会查）。
 * 一件事只摆在一个地方（data/places.json），也只有一个叫法。
 */
import { soloIn, UNITS, unitOf } from '../content';
import { common } from '../copy';
import { signs } from '../copy/place';
import { title } from '../copy/title';
import { headOf, isLong } from '../engine';
import { thing } from './things';

/** 门口的招牌：便利店、诊所。没有这个地方的是空的 */
export const signOf = (scene: number): string => signs[scene] ?? '';
/** 这件事在哪个地方 */
export const siteOf = (unit: string): string => (UNITS[unit] ? signOf(UNITS[unit].scene) : '');
/** 去这个地方的地址。只有一件事的，直接到那件事 */
export const pathOf = (scene: number): string => { const u = soloIn(scene); return u ? `/unit/${u}` : `/scene/${scene}`; };
/** 一件事那一页，返回去哪：它那个地方；直接进来的，回首页 */
export const upOf = (unit: string): string => { const no = UNITS[unit]?.scene; return no === undefined || soloIn(no) ? '/' : `/scene/${no}`; };
/** 一件事的全名：「便利店 · 结账」。两个一样的只写一遍：「邮局」 */
export function nameOf(unit: string): string {
  const at = siteOf(unit), name = thing(unit).name; return at && name && at !== name ? title.at(at, name) : name;
}
/** 一件事那一页的名牌。平常只写事名，他刚从那个地方进来；从首页直接进来的写全名，跟他点的那一格对得上 */
export const headingOf = (unit: string): string => (UNITS[unit] && soloIn(UNITS[unit].scene) ? nameOf(unit) : thing(unit).name);
/** 长对话会连着办几件，只写地方。对不上的是空的 */
const longAt = (clip: string): string => { const h = headOf(clip); return h && 'units' in h ? signOf(h.scene) : ''; };
/** 一段对话在哪、是哪件事 */
export const whereOf = (clip: string): string => (isLong(clip) ? longAt(clip) : nameOf(unitOf(clip)));
/** 只要地方：「邮局」「便利店」 */
export const placeAt = (clip: string): string => (isLong(clip) ? longAt(clip) : siteOf(unitOf(clip)));
/** 归到了哪件事的写全名，只归到一个地方的写招牌 */
export const nameAt = (scene: number, unit?: string | null): string => (unit ? nameOf(unit) : signOf(scene));
/** 整个地方轮着放：「便利店 · 随便听听」 */
export const mixOf = (scene: number): string => title.at(signOf(scene), common.names.mix);
