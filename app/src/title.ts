/** 浏览器标签页上写什么：跟着页面变，返回记录里也认得出来 */
import { SCENES, UNITS, unitOf } from './content';

const NAME: Record<string, string> = { scenes: '场景', saved: '收藏', records: '练习记录', settings: '设置' };
const PART: Record<string, string> = { phrases: '常用说法', test: '自测', bank: '题库' };
/** path：当前路径；now：正在练的小节 */
export function titleOf(path: string, now: string | null): string {
  const [where, query] = path.split('?'), [page, id, part] = where.split('/').filter(Boolean);
  const q = page === 'scenes' ? new URLSearchParams(query ?? '').get('q') : null;
  // 单独听的那一段只写小节名：标题常常就是答案
  const unit = UNITS[page === 'go' ? now ?? '' : page === 'unit' ? id ?? '' : page === 'play' ? unitOf(id ?? '') : '']?.name;
  const name = q ? `搜索「${q}」` : unit ? (PART[part ?? ''] && page === 'unit' ? `${PART[part]}：${unit}` : unit) : page === 'scene' ? SCENES.find((s) => s.no === Number(id))?.name : NAME[page ?? ''];
  return name ? `${name} · Kiwari` : 'Kiwari · 生活日语';
}
