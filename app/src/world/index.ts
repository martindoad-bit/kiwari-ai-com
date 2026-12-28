/** 波波岛的外壳：名牌、画、头像。别的页面从这里拿 */
import { headOf } from '../engine';
import type { ClipHead, LongHead } from '../types';
import { artOf, SCENE_ART } from './art';

export { Face } from './Face';
export { ScenePic } from './ScenePic';
/** 真出事的：不放玩偶。段落、小节的编号都行 */
export { plain as grave } from './cast';
export { headingOf, mixOf, nameAt, nameOf, pathOf, placeAt, signOf, siteOf, upOf, whereOf } from './names';
const url = (name: string | undefined) => (name ? `./art/${name}.webp` : null);
/** 这个地方的画。没有合适的返回 null；要一定有东西看，用 ScenePic */
export const sceneArt = (no: number): string | null => url(SCENE_ART[no]);
/** 这段对话的画：地点对得上、看不出答案的才有。只要有编号就行 */
export function clipArt(clip: Pick<ClipHead, 'id'>): string | null {
  const h = headOf(clip.id), parts = h && 'units' in h ? (h as LongHead).parts : undefined;
  if (!parts?.length) return url(artOf(clip.id));   // 一句一句新写的长对话没有拼的几段，parts 是空的
  // 长对话是几段接起来的，会换地方：从头到尾都在一处才放
  const xs = new Set(parts.map(artOf));
  return xs.size === 1 ? url([...xs][0]) : null;
}
