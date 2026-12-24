/** 由时间算行号、倍速、停止点。都是纯函数，测试在 timing.test.ts */
import { common } from '../copy';
import type { Clip, Pace } from '../types';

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

/** 慢、平常、快各是几倍。全 App 只有这一处写着 */
export const SPEED: Record<Pace, number> = { slow: 0.85, normal: 1, fast: 1.2 };
/** 再慢，促音和长音就糊了；再快，机器念的听着就不像人了 */
const SLOWEST = 0.7, FASTEST = 1.3;
/** 场合里写着对方说得快、说得慢的，在他拨的速度上再乘一点。你说的那几句不乘 */
export const factorOf = (clip: Pick<Clip, 'pace'> | null | undefined, isMe = false) => (isMe || !clip ? 1 : clip.pace === 1 ? 1.1 : clip.pace === -1 ? 0.85 : 1);
export const paced = (factor: number, pace: Pace) => Math.min(FASTEST, Math.max(SLOWEST, SPEED[pace] * factor));
/** 这一句放几倍。别的页面要「照现在的速度」放，用 audio/pace.ts 的 rateNow() */
export const rateOf = (clip: Pick<Clip, 'pace'> | null | undefined, isMe: boolean, pace: Pace) => paced(factorOf(clip, isMe), pace);
/** 「没听懂」的慢放：平常的八成。本来就拨在「慢」上的，再慢一点；拨在「快」上的，也从平常往下慢 */
export const slowly = (rate: number) => Math.max(SLOWEST, Math.min(rate, 1) * 0.8);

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
