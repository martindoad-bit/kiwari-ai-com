/** 从一句台词里切出一截，读音跟着走。纯函数，测试在 cut.test.ts */
import { BREAK, chunksOf } from '../ui/text';
import { pickNote, type NewNote } from '../notes';
import type { Clip, Line, Pick1, Say } from '../types';

type Text = Pick<Line, 'ja' | 'ruby'>;
/** 第 s 到第 e 个字。read：这一截的读音；切在一块汉字中间、不知道怎么念的，是 null */
export function cut(l: Text, s: number, e: number): Text & { read: string | null } {
  let pos = 0, ruby = '', read: string | null = '';
  for (const chunk of chunksOf(l.ruby ?? l.ja)) {
    if (ruby && pos < e) ruby += BREAK;
    for (const p of chunk) {
      const text = typeof p === 'string' ? p : p.base, a = Math.max(s, pos), b = Math.min(e, pos + text.length), bit = b > a ? text.slice(a - pos, b - pos) : '';
      pos += text.length;
      if (!bit) continue;
      if (typeof p !== 'string' && bit === text) { ruby += `{${p.base}|${p.read}}`; if (read !== null) read += p.read; continue; }
      ruby += bit;
      if (typeof p !== 'string' || /[\u4e00-\u9fff々0-9]/.test(bit)) read = null; else if (read !== null) read += bit;
    }
  }
  return { ja: l.ja.slice(s, e), ...(ruby.includes('{') || ruby.includes(BREAK) ? { ruby } : {}), read };
}
/** 编辑挑的几条。写法不是那个词本身的（「〜ててください」挂在「待つ」上），按说法记，不占那个词的位置 */
export const picksOf = (clip: Pick<Clip, 'picks'>): Pick1[] => (clip.picks ?? []).map((p) => (p.w && p.w !== p.base ? { ...p, w: undefined } : p));
/** 跟这一截搭着的 */
export const picksAt = (clip: Pick<Clip, 'picks'>, line: number, s: number, e: number): Pick1[] => picksOf(clip).filter((p) => p.line === line && p.s < e && s < p.s + p.ja.length);
/** 比写法时不看「〜」、空格、大小写 */
export const bare = (s: string) => s.replace(/[〜~\s]/g, '').toLowerCase();
/** 编辑挑的跟说法表里的是不是同一个。有的只是搭着：「〜を控える」挂在「〜てください」上，意思不能用表里的 */
export const sameSay = (p: Pick1, g?: Say) => !!g && bare(g.ja) === bare(p.base);
/** 记编辑挑的一条：记句子里的那一截，中文也是这一截的，两边才对得上 */
export const noteOf = (clip: Clip, p: Pick1): NewNote => { const l = clip.lines[p.line]; return pickNote(clip.id, l, p, cut(l, p.s, p.s + p.ja.length)); };
