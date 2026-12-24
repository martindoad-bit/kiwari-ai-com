/** 波波岛的外壳：名牌、画、头像。别的页面从这里拿 */
import { signs } from '../copy/place';
import { headOf } from '../engine';
import type { ClipHead, LongHead } from '../types';
import { artOf, SCENE_ART } from './art';

export { Face, Head } from './Face';
export { ScenePic } from './ScenePic';
/** 看病、出事的：不放人物、玩偶。段落、小节的编号都行 */
export { plain as grave } from './cast';
/** 门口的招牌：便利店、诊所 */
export const signOf = (scene: number): string => signs[scene] ?? '';
const url = (name: string | undefined) => (name ? `./art/${name}.webp` : null);
/** 这个地方的画。没有合适的返回 null；要一定有东西看，用 ScenePic */
export const sceneArt = (no: number): string | null => url(SCENE_ART[no]);
/** 这段对话的画：地点对得上、看不出答案的才有。只要有编号就行 */
export function clipArt(clip: Pick<ClipHead, 'id'>): string | null {
  const h = headOf(clip.id), parts = h && 'units' in h ? (h as LongHead).parts : undefined;
  if (!parts) return url(artOf(clip.id));
  // 长对话是几段接起来的，会换地方：从头到尾都在一处才放
  const xs = new Set(parts.map(artOf));
  return xs.size === 1 ? url([...xs][0]) : null;
}
