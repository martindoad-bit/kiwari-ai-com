/** 浏览器标签页上写什么：跟着页面变，返回记录里也认得出来。文字在 copy/title.ts */
import { SCENES, UNITS, unitOf } from './content';
import { title } from './copy';
import { headOf, isLong } from './engine';
import { sceneNoOf } from './queue';

const sceneName = (no: number) => SCENES.find((s) => s.no === no)?.name;
/** 一段对话在哪：小场景的名字，长对话是大场景的。单独听的时候只写这个，标题常常就是答案 */
export const placeOf = (clip: string): string | undefined => (isLong(clip) ? (headOf(clip) ? sceneName(sceneNoOf(clip)) : undefined) : UNITS[unitOf(clip)]?.name);

const PAGES: Record<string, string> = { listen: title.listen, stream: title.stream, scenes: title.scenes, book: title.book, records: title.records, settings: title.settings };
const PARTS: Record<string, (place: string) => string> = { phrases: title.phrases, quick: title.quick, test: title.quiz, bank: title.quiz };
export function titleOf(path: string): string {
  const [where, query] = path.split('?'), [page = '', id = '', part = ''] = where.split('/').filter(Boolean);
  const one = (place: string | undefined, f?: (place: string) => string) => place && (f ? f(place) : place);
  const q = page === 'scenes' ? new URLSearchParams(query ?? '').get('q') : null;
  const name = q ? title.search(q) : page === 'unit' ? one(UNITS[id]?.name, PARTS[part]) : page === 'play' ? one(placeOf(id), part === 'say' ? title.retell : undefined) : page === 'scene' ? sceneName(Number(id)) : PAGES[page];
  return name ? title.page(name) : title.home;
}
