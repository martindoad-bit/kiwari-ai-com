/** 浏览器标签页上写什么：跟着页面变，返回记录里也认得出来。文字在 copy/title.ts */
import { SCENES, UNITS, unitOf } from './content';
import { place, title } from './copy';
import { headOf, isLong, sceneNoOf } from './engine';

/** 大场景写名牌：诊所、便利店 */
const sceneName = (no: number): string | undefined => (SCENES.some((s) => s.no === no) ? place.signs[no] : undefined);
/** 一段对话在哪：那件事的名字，长对话写名牌。单独听的时候只写这个，标题常常就是答案 */
export const placeOf = (clip: string): string | undefined => (isLong(clip) ? (headOf(clip) ? sceneName(sceneNoOf(clip)) : undefined) : UNITS[unitOf(clip)]?.name);

const PAGES: Record<string, string> = { play: title.play, find: title.find, book: title.book, records: title.records, settings: title.settings };
const PARTS: Record<string, (place: string) => string> = { phrases: title.phrases, quick: title.quick, test: title.quiz, bank: title.quiz };
export function titleOf(path: string): string {
  const [where, query] = path.split('?'), [page = '', id = '', part = ''] = where.split('/').filter(Boolean);
  const one = (at: string | undefined, f?: (place: string) => string) => at && (f ? f(at) : at);
  const q = page === 'find' ? new URLSearchParams(query ?? '').get('q') : null;
  const name = q ? title.search(q) : page === 'unit' ? one(UNITS[id]?.name, part === 'phrases' && new URLSearchParams(query ?? '').get('ask') === 'say' ? title.mine : PARTS[part]) : page === 'play' && id ? one(placeOf(id)) : page === 'tell' ? one(placeOf(id), title.tell) : page === 'talk' ? one(placeOf(id), title.talk) : page === 'scene' ? sceneName(Number(id)) : PAGES[page];
  return name ? title.page(name) : title.home;
}
