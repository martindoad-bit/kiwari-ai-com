/**
 * 图鉴的地图：三片街区，每片六处。只是一张位置表，没有界面上的字（街区、地方叫什么在 src/copy/）。
 * 图是 site/art/m-名字.webp，由 tools/make-atlas.py 从 GPT 的美术包（art-bobo-island-v4）压出来。
 * 数字是占底图宽、高的百分比，底图按 2:3 整张显示：x 房子正中；base 图块底边离底图上边多远；width 图块的宽。图块是正方的，高跟宽一样长。
 * 页面照这样摆就对：width: W%; left: X%; bottom: (100 - base)%; translate: -50% 0; aspect-ratio: 1。
 * 这张表只管摆放，不照它排学习目录。
 */
export interface Spot {
  /** 地方的号：跟 /scene/1、SCENES 的 no、下载和挑地方用的是同一个，写成字 */
  place: string;
  /** 图名，不带路径和后缀：m-station。有几档外观的，这是头一档 */
  pic: string;
  x: number; base: number; width: number;
  /** 有几档外观的才有：一星、二星、三星各用哪张 */
  levels?: [string, string, string];
}
export interface Area { id: 'riverside' | 'harbor' | 'business'; /** 底图，2:3 */ pic: string; spots: Spot[] }

const at = (place: number, pic: string, x: number, base: number, width = 28): Spot => ({ place: String(place), pic: `m-${pic}`, x, base, width });
/** 和 v4 的 districts.json 同序。只认实装的地方，按行从左到右排布。 */
const ROWS = [42.5, 64, 85.5];
export const AREAS: Area[] = [
  { id: 'riverside', pic: 'm-riverside', spots: [
    { ...at(1, 'store-1', 25, ROWS[0], 29), levels: ['m-store-1', 'm-store-2', 'm-store-3'] }, at(2, 'diner', 72.5, ROWS[0]),
    at(15, 'salon', 25, ROWS[1]), at(17, 'pharmacy', 72.5, ROWS[1]),
    at(9, 'izakaya', 25, ROWS[2]), at(16, 'bank', 72.5, ROWS[2]),
  ] },
  { id: 'harbor', pic: 'm-harbor', spots: [
    at(6, 'home', 27, ROWS[0]), at(3, 'park', 74, ROWS[0]),
    at(5, 'clinic', 27, ROWS[1]), at(18, 'post', 74, ROWS[1]),
    at(12, 'agency', 27, ROWS[2]), at(8, 'police', 74, ROWS[2]),
  ] },
  { id: 'business', pic: 'm-business', spots: [
    at(4, 'station', 25, ROWS[0]), at(11, 'civic', 72.5, ROWS[0]),
    at(7, 'office', 25, ROWS[1]), at(10, 'phonebooth', 72.5, ROWS[1]),
    at(13, 'meeting', 25, ROWS[2]), at(14, 'switchboard', 72.5, ROWS[2]),
  ] },
];
/** v4 的横向浓雾在正方图块正中，上下留透明。一处一张，雾下不放房子。 */
export const FOG = 'm-fog';
/** 不上地图的地方：寺子屋（基本功）不是一处街上的房子 */
export const OFF_MAP: string[] = ['0'];

const all = AREAS.flatMap((a) => a.spots.map((s) => [s.place, { area: a, spot: s }] as const)), by = new Map(all);
/** 这个地方在地图上的位置。不上地图的没有 */
export const spotOf = (place: string): Spot | undefined => by.get(place)?.spot;
/** 这个地方在哪片街区 */
export const areaOf = (place: string): Area | undefined => by.get(place)?.area;
/** 得了几颗星，用哪张图。0 是还没来过：一团雾。只有一种外观的，一星到三星都是它 */
export const lookOf = (spot: Spot, stars: 0 | 1 | 2 | 3): string => (stars ? spot.levels?.[stars - 1] ?? spot.pic : FOG);
/** 图的地址。按地址取，不要 import：import 进来的会被打进包里，装 App 的时候就全下了 */
export const picUrl = (pic: string): string => `./art/${pic}.webp`;
