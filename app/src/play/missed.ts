/** 按下「没听懂」，说的是哪一句。一律是对方的话：听、跟读、换你说都一样；不出这一段。纯函数，测试在 missed.test.ts */
import type { Line } from '../types';

/** 一句刚开头这么多秒以内，说的是刚才那句：还没听出是什么，不会说没听懂 */
const LAG = 1;
export interface Moment {
  lines: Pick<Line, 'isMe'>[]; line: number;
  phase: 'idle' | 'line' | 'gap' | 'echo' | 'turn' | 'between' | 'rest';
  /** 这一句响了几秒（照听到的算） */
  secs: number;
  /** 是自己放下来的，不是他点过来的 */
  flowed: boolean;
  /** 循环这段：刚放完一遍，又要从头来 */
  again: boolean;
}
/** 这一段的第几句 */
export function missed({ lines, line, phase, secs, flowed, again }: Moment): number {
  // 正听着的那句；才开口的，算前一句。轮到你说的，是你要接的那句
  let i = phase === 'between' && again ? lines.length - 1 : phase === 'turn' || (phase === 'line' && flowed && secs < LAG) ? line - 1 : line;
  // 往回找到对方的；前面没有了（刚换到这一段、你先开口的），是对方的头一句。一段都是你在说的，就是眼前这句
  while (i >= 0 && lines[i].isMe) i--;
  const first = lines.findIndex((l) => !l.isMe); return i >= 0 ? i : first >= 0 ? first : line;
}
