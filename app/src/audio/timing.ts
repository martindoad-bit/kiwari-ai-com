/** 由时间算行号、倍速、停止点。都是纯函数，测试在 timing.test.ts */
import { common } from '../copy';
import type { Clip } from '../types';

/**
 * 整段录音里，每一句开始之前都有一段空白。实测 1697 段、9195 句：
 * 上一句的声音最晚在 starts 之前 0.356 秒结束，这一句的声音最早在 starts 之后 0.066 秒开始。
 * 下面几个数都落在这段空白里，两边都留了余量。
 */
/** 提前这么多秒算作下一句：换行号、换倍速 */
export const LEAD = 0.08;
/** 从某一句放起时，提前这么多秒 */
export const SEEK = 0.05;
/** 只放一句时，在下一句开始之前这么多秒停 */
export const STOP = 0.2;

/**
 * 这一句该用的倍速：对方的话快的 1.18、慢的 0.8、平常的 1（基础档 0.88），自己的示范永远 1，再乘用户的倍速。
 * slow：没听懂以后放慢再听，对方的话再乘 0.85，最慢 0.68（再慢声音就糊了）。
 */
export const rateOf = (clip: Pick<Clip, 'pace' | 'lv'>, isMe: boolean, speed: number, slow = false) => {
  const pace = isMe ? 1 : clip.pace === 1 ? 1.18 : clip.pace === -1 ? 0.8 : clip.lv === 1 ? 0.88 : 1;
  return (slow && !isMe ? Math.max(0.68, pace * 0.85) : pace) * speed;
};

/** 一句的「放慢」：再慢两成，到 0.72 为止；本来就慢的，也至少再慢一点。听着最合适的是每秒五六拍，「常见」乘 0.8 正好 */
export const slower = (rate: number) => Math.max(FLOOR, Math.min(rate * 0.88, Math.max(0.72, rate * 0.8)));
/** 倍速、放慢、本来就慢，几样乘在一起也不低于这个：再慢，促音和长音就糊了 */
export const FLOOR = 0.6;

/** 放到第 t 秒时是第几句 */
export function lineAt(starts: number[], t: number): number {
  let i = 0;
  while (i + 1 < starts.length && t >= starts[i + 1] - LEAD) i++;
  return i;
}
/** 行号限制在范围内 */
export const clampLine = (starts: number[], i: number) => Math.max(0, Math.min(starts.length - 1, Math.trunc(i) || 0));
/** 从第 i 句放起，该跳到第几秒 */
export const seekOf = (starts: number[], i: number) => (i <= 0 ? 0 : Math.max(0, starts[clampLine(starts, i)] - SEEK));
/** 只放第 i 句，该停在第几秒；最后一句放到录音结束，是 null */
export const stopOf = (starts: number[], i: number) => (i + 1 < starts.length ? starts[i + 1] - STOP : null);
/** 第 t 秒之后，下一次要换行号或停下的时间；后面没有了是 null。页面在后台时按它定时 */
export function nextEdge(starts: number[], t: number, stop: number | null): number | null {
  const next = starts[lineAt(starts, t) + 1];
  const edge = next === undefined ? null : next - LEAD;
  if (stop === null) return edge;
  return edge === null ? stop : Math.min(edge, stop);
}

/** 录音格式：Safari 先用 mp4，别的先用 webm；录得了还要放得了 */
export function pickMime(can: (type: string) => boolean, apple: boolean): string | null {
  const webm = ['audio/webm;codecs=opus', 'audio/webm'], mp4 = ['audio/mp4'];
  return [...(apple ? [...mp4, ...webm] : [...webm, ...mp4]), 'audio/ogg;codecs=opus'].find(can) ?? null;
}
/** 麦克风打不开时的说明，按浏览器给的错误名 */
export function micMessage(name: string): string {
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return common.mic.none;
  if (name === 'NotReadableError' || name === 'AbortError') return common.mic.busy;
  return common.mic.denied;
}
