/** 哪个地方、哪件事、哪段对话配哪张画。改图只改这里。图在 site/art/，由 tools/make-art.py 从 GPT 画的图里压出来 */
import { UNITS } from '../content';

/** 大场景 → 画。电话亭是街边那座玻璃亭子，公司电话是办公桌上那部座机（原来顶着的 p-call、p-desk 不用了，图还留着） */
export const SCENE_ART: Record<number, string> = {
  0: 'p-temple', 1: 's-streets-tokyo', 2: 'p-diner', 3: 'p-street', 4: 'p-station', 5: 'p-clinic', 6: 'p-home', 7: 'p-work', 8: 'p-police', 9: 'p-izakaya', 10: 'p-phonebooth', 11: 'p-window', 12: 'p-rent', 13: 'p-meeting', 14: 'p-switchboard', 15: 'p-hair', 16: 'p-bank', 17: 'p-pharmacy', 18: 'p-post',
};
/** 一件事那一页最上面的画，画的就是这件事。没写的看它的对话多半在哪；再没有就是那个地方的画 */
export const UNIT_ART: Record<string, string> = { '1.1': 's-first-tokyo', '2.2': 's-locals-meal', '3.1': 's-locals-greeting', '4.3': 'p-taxi', '6.1': 's-locals-delivery', '6.3': 'p-post', '7.4': 's-locals-sick' };
/** 有人物的画里都是谁（头像的名字）。放这几张的对话，气泡旁边的脸也得是他们（在家打电话的，电话那头的人不在画里），world.test.ts 会查 */
export const PEOPLE: Record<string, string[]> = { 's-first-tokyo': ['huahua', 'ting'], 's-second-tokyo': ['huahua', 'ting'], 's-locals-meal': ['huahua', 'qiang'], 's-locals-greeting': ['huahua', 'caretaker'], 's-locals-delivery': ['huahua', 'puppy'], 's-locals-clinic': ['huahua', 'doctor'], 's-locals-sick': ['huahua'] };
/** 画压成一条横的时候，留哪一截（从上往下的百分比）。没写的取中间 */
export const FOCUS: Record<string, number> = { 's-first-tokyo': 52, 's-second-tokyo': 54, 's-locals-meal': 42, 's-locals-greeting': 40, 's-locals-delivery': 42, 's-locals-clinic': 40, 's-locals-sick': 38, 's-streets-tokyo': 60, 'p-store': 62, 'p-post': 45, 'p-bank': 55, 'p-pharmacy': 38, 'p-supermarket': 40, 'p-selfcheckout': 60, 'p-cafe': 35, 'p-platform': 65, 'p-taxi': 55, 'p-exam-room': 60, 'p-front-door': 35, 'p-phonebooth': 55, 'p-switchboard': 85, 'p-diner-out': 88, 'p-station': 8, 'p-street': 20, 'p-diner': 45, 'p-izakaya': 55, 'p-police': 45, 'p-window': 45, 'p-hair': 60, 'p-meeting': 55, 'p-temple': 12, 'p-home': 80 };

/**
 * 画 → 哪些对话用它。小节后面：空着 = 整节；「-07 -08」= 除了这几段；「01 04」= 只有这几段。没写到的不放画。
 * 听之前就看得到，所以：地点要对得上（超市的不放便利店，公交车不放电车）；看不出答案（问满不满座的不放空桌子，等车的不放停着的车，看厨房的不放厨房）；
 * 话里带着早晚的（公司里的招呼）不放天色不对的。电话里说的不放，只有发烧在家打的那几段、在公司座位上接电话的（14.3，画的就是桌上那部座机）放。
 * 有人物的（s-）：场合里已经写了买的是饭团和茶、管理员在扫地、发烧在家打电话，画里才能有。都是白天，晚上的不放。
 * 听之前只给场合：诊室不放捂着嗓子的花酱（s-locals-clinic 留着没用），用 p-exam-room。
 * 新画的这几张都是大白天、没有人：超市收银、自助收银区、站台（没有车）、出租车后座、咖啡店、诊室、玄关。场合里写了晚上、傍晚、下班后、下雨的不放（咖啡店看不见天，不管）；
 * 便利店里的自助机不放超市那张；地铁站台不放；说前面堵车的不放空路；排长队、找座位的不放空的收银台、空凳子；牙科不放诊室。
 * 玄关换下了原来顶着的那栋住宅（p-home）：话里说了「这么晚打扰」「晚上好」的那三段还留在 p-home，没动。
 */
const USE: Record<string, Record<string, string>> = {
  's-first-tokyo': { '1.1': '01 16' }, 's-second-tokyo': { '1.1': '05 15' }, 's-locals-meal': { '2.2': '01' }, 's-locals-greeting': { '3.1': '01' }, 's-locals-delivery': { '6.1': '02 17' }, 's-locals-sick': { '7.4': '01 11', '3.7': '12' },
  'p-post': { '6.3': '02 05 07 08', '0.1': '27' }, 'p-bank': { '11.6': '-09', '11.8': '-03', '0.1': '28', '0.8': '01 08' }, 'p-pharmacy': { '1.6': '03 04 05 07 09 10 12 13', '5.6': '-14', '0.1': '10', '0.2': '06 13', '0.8': '05' },
  'p-store': { '6.3': '01 03 04 06', '1.1': '-01 -05 -07 -08 -14 -15 -16 -35 -36 -37 -38 -39 -40 -41 -42 -43 -44 -45 -46 -48', '1.2': '', '1.4': '01 07 10 11', '1.8': '', '0.1': '15 21', '0.2': '01', '11.9': '03' },
  'p-supermarket': { '1.1': '08 36 37 39 41 46 48', '1.4': '05 12 13', '1.9': '10' }, 'p-selfcheckout': { '1.3': '-01 -02 -05 -11' },
  'p-diner-out': { '2.1': '01 02 09 12 18 19 20 22 23 24 30', '2.3': '07' },
  'p-diner': { '2.2': '04 08 09 11 14 17 18 23', '2.3': '06 08 12 13', '2.7': '01 02 04 10', '2.8': '01 05 08', '0.1': '16', '0.2': '04', '3.4': '04' },
  'p-cafe': { '2.4': '' },
  'p-izakaya': { '2.6': '', '2.7': '03 07', '2.8': '11', '3.2': '01 02 03 05 06 13 14 16', '3.8': '09', '9.1': '-19', '9.2': '-05 -12 -15', '9.3': '-04 -06 -08 -11' },
  'p-station': { '4.2': '-03 -05 -07 -12 -19 -20', '4.6': '02 06 08', '4.9': '-04 -08', '0.1': '12 20', '0.2': '12 17' },
  'p-train': { '4.4': '01 02 03 05 06 07 08 09 11 13 15 16 23', '4.6': '01 03', '3.9': '04 05 13 14' },
  'p-platform': { '4.2': '03 05 07 12', '4.5': '-03 -08 -18 -20', '4.6': '05 13', '0.4': '08' }, 'p-taxi': { '4.3': '02 04 09 13 15 16 17', '0.1': '33' },
  'p-street': { '4.1': '02 05 10 12 15 16' },
  'p-clinic': { '5.2': '', '5.5': '', '0.1': '17 22', '0.2': '03', '0.8': '03 04 09' },
  'p-exam-room': { '5.3': '-12', '5.4': '-08' },
  'p-window': { '11.1': '', '11.2': '', '11.3': '', '11.4': '-07 -09', '11.5': '-01', '11.9': '-03 -05', '0.1': '04 23', '0.2': '07 10', '0.8': '06 10 11 12 14' },
  'p-home': { '6.1': '12', '6.5': '07 12' },
  'p-front-door': { '6.1': '-02 -03 -10 -11 -12 -17', '6.5': '01 02 03 04 05 06 09 11 13', '6.8': '05 11', '6.9': '01 06', '0.1': '34' },
  'p-entry': { '3.1': '03 06 17 31 36', '6.1': '03 10 11', '6.7': '01 02 05 10 11', '6.9': '07' },
  'p-work': { '7.1': '07 09 10 12 15 21 27 30 33 35 41 42 44', '7.2': '-01 -05 -13 -15 -17', '7.3': '-01 -09 -11 -13 -14', '7.4': '03 04 05 08 09 13', '7.5': '02 06 07 08 11 14', '7.9': '01 06 07 10' },
  'p-meeting': { '7.6': '-08 -14 -28 -30', '7.9': '05', '3.4': '09', '3.5': '10', '13.2': '-04 -05 -14 -21 -22 -24 -25 -27', '13.3': '-04 -08', '13.4': '-04 -08', '13.5': '-08', '13.6': '-07', '13.7': '01 02 04 06 08 09 10 11' },
  'p-switchboard': { '14.3': '-15' },
  'p-police': { '8.4': '03 06 07 09 10 11', '8.6': '09' },
  'p-rent': { '12.2': '01 02 03 04 07', '12.4': '04 07' },
  'p-hair': { '15.1': '', '3.4': '02 24 27', '3.5': '04', '0.1': '26' },
};
/**
 * 一句一句新写的长对话（x.L51 起）→ 画。规矩跟上面一样，从头到尾都在那儿才放；没写到的不放，页面上是小图（things.ts 的 LONG_ICON）。
 * 没放的为什么：没有这种店的画（家电店、百货店、眼镜店、洗衣店、桌上带铁板的大阪烧店、中介的店里、打工的休息室）；电话里说的；中途换地方的（4.L52；6.L51 进了门就一间一间看东西，不是在玄关说的）；坐吧台的，画里只有桌椅（2.L52）；天色对不上的：
 * 车站、诊室的画是大白天，不给晚上的车站（3.L52 4.L53）、下班后的诊室（5.L51 5.L52）；公寓门口、办公室的画是傍晚，不给早上的门口（6.L53）、下午三点和上午的公司（7.L51 9.L51 9.L52）。避难所、救急（8）没有画，也不拿别处顶。
 */
export const LONG_ART: Record<string, string> = {
  '5.L53': 'p-exam-room', '7.L52': 'p-work', '11.L51': 'p-window', '11.L52': 'p-window', '11.L53': 'p-window',
  '12.L51': 'p-rent', '13.L51': 'p-meeting', '13.L52': 'p-meeting', '14.L51': 'p-switchboard', '15.L51': 'p-hair',
};
const whole = new Map<string, { art: string; but: Set<string> }>(), one = new Map<string, string>();
for (const [art, units] of Object.entries(USE)) for (const [unit, list] of Object.entries(units)) {
  const xs = list.split(' ').filter(Boolean);
  if (!xs.length || xs[0].startsWith('-')) whole.set(unit, { art, but: new Set(xs.map((x) => `${unit}${x}`)) }); else for (const n of xs) one.set(`${unit}-${n}`, art);
}
/** 一段短对话的画，新写的长对话也在这儿查 */
export const artOf = (id: string): string | undefined => { if (id.includes('.L')) return LONG_ART[id]; const w = whole.get(id.split('-')[0]); return one.get(id) ?? (w && !w.but.has(id) ? w.art : undefined); };
/** 一件事那一页的画：单独写了的；三分之一以上的对话都在同一处的，用那一处；不然就是整个地方的 */
export function unitArtOf(unit: string): string | undefined {
  if (UNIT_ART[unit]) return UNIT_ART[unit];
  const h = UNITS[unit], n = new Map<string, number>(); if (!h) return undefined;
  for (const c of h.clips) { const a = artOf(c.id); if (a) n.set(a, (n.get(a) ?? 0) + 1); }
  const [top] = [...n].sort((a, b) => b[1] - a[1]);
  return top && top[1] * 3 >= h.clips.length ? top[0] : SCENE_ART[h.scene];
}
/** 自查用：写到的每一段 */
export const written = { one, whole };
