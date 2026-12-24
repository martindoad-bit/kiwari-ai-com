/** 一句放完以后接下来做什么。纯函数，测试在 steps.test.ts。开关的意思见 docs/产品设计.md 第 5 节 */
import { tiny } from '../engine';
import type { Clip, Line, Way, WayName } from '../types';

export const WAYS: Record<WayName, Way> = {
  flow: { loop: 'list', times: 1, gap: 0, mine: 'play', next: true, laps: 1, rest: 1 },
  stop: { loop: 'list', times: 1, gap: 'wait', mine: 'play', next: false, laps: 1, rest: 1 },
  echo: { loop: 'list', times: 1, gap: 1.5, mine: 'play', next: false, laps: 1, rest: 1 },
  role: { loop: 'list', times: 1, gap: 'wait', mine: 'after', next: false, laps: 1, rest: 1 },
};
/** 现在的开关正好是四种里的哪一种。只看一句一句怎么放；循环、每段几遍、放完停不停、段间停多久，哪种放法都能配 */
export const wayName = (w: Way): WayName | null => (Object.keys(WAYS) as WayName[]).find((k) => { const x = WAYS[k]; return x.times === w.times && x.gap === w.gap && (x.mine === 'play') === (w.mine === 'play'); }) ?? null;

/** 句子之间本来的停顿（秒），开着放慢时长一点：停顿能帮上忙，声音还不变形；同一句两遍之间，够在脑子里过一遍 */
export const BREATH = 0.4, SLOW_BREATH = 0.8, AGAIN = 1;
/** 段和段之间停几秒。2：照场合的字数给，一秒看八个字，2.5 到 5 秒 */
export const restOf = (way: Pick<Way, 'rest'>, scene: string) => (way.rest === 0 ? 0.4 : way.rest === 1 ? 2 : Math.min(5, Math.max(2.5, 1 + scene.length / 8)));
/** 句后留空几秒：先反应一下，再照着说一遍。secs 是这句放了多久（算上倍速）。短 ／ 中 ／ 长 */
export const roomOf = (gap: 1 | 1.5 | 2, secs: number) => (gap === 1 ? Math.max(1.2, 0.5 + secs) : gap === 1.5 ? Math.max(2, 0.8 + secs * 1.3) : Math.max(3, 1 + secs * 1.8));

export interface Cur { line: number; round: number }
export type Act =
  /** model：你刚说过的那句，放一遍示范 */
  | { do: 'line'; line: number; round: number; model?: true }
  /** 停一会儿再做 then。turn 轮到你说，line 是你的那一句 */
  | { do: 'hush'; secs: number; as: 'gap' | 'turn'; line: number; then: Act }
  /** 停下来等他点，点了做 then */
  | { do: 'wait'; as: 'gap' | 'turn'; line: number; then: Act }
  | { do: 'end' };
export interface Ctx {
  way: Way;
  lines: Pick<Line, 'isMe' | 'ja'>[];
  /** 这一句大约几秒（已经算上倍速） */
  len(i: number): number;
  /** 只放这几句（从第几句到第几句） */
  range: [number, number] | null;
  /** 开着「放慢」 */
  slow?: boolean;
}
/** 你的话不放、停下来等你说的那些。光应一声「はい」的照放，不然停个没完 */
export const isTurn = ({ way, lines }: Pick<Ctx, 'way' | 'lines'>, i: number) => way.mine !== 'play' && !!lines[i]?.isMe && (!tiny(lines[i].ja) || lines.every((l) => !l.isMe || tiny(l.ja)));

/** 到了第 i 句：放它，或者轮到你说 */
export function enter(c: Ctx, i: number): Act {
  if (!isTurn(c, i)) return { do: 'line', line: i, round: 1 };
  // 说完放一遍示范：示范是「你」的那句真的放出来，放完照平常往下走（after 里认得出它是刚轮到过的）
  const { gap, mine } = c.way, then: Act = mine === 'after' ? { do: 'line', line: i, round: 1, model: true } : follow(c, i);
  return gap === 'wait' ? { do: 'wait', as: 'turn', line: i, then } : { do: 'hush', secs: roomOf(gap || 1.5, c.len(i)), as: 'turn', line: i, then };
}
/** 第 i 句（连同它的几遍、留空）都过去了，去下一句 */
function follow(c: Ctx, i: number): Act {
  if (c.range && i >= c.range[1]) return enterSafe(c, c.range[0], i);
  if (i + 1 < c.lines.length) return enterSafe(c, i + 1, i);
  return c.way.loop === 'clip' ? enterSafe(c, 0, i) : { do: 'end' };
}
/** 循环里全是「轮到你」时别没完没了地往下想：隔一层再算 */
const enterSafe = (c: Ctx, to: number, from: number): Act => (isTurn(c, to) && to <= from ? { do: 'line', line: to, round: 1 } : enter(c, to));

/** 第 cur.line 句放完一遍以后 */
export function after(c: Ctx, cur: Cur): Act {
  const { way } = c, { line, round } = cur, breath = c.slow ? SLOW_BREATH : BREATH;
  // 接话时，留空只留给轮到你的那几句；跟读时，光应一声的不用跟
  const gap = way.mine !== 'play' || !way.gap || way.gap === 'wait' || tiny(c.lines[line].ja) ? 0 : roomOf(way.gap, c.len(line));
  // 循环的正好是你的那句：还是先让你说，再放示范
  if (way.loop === 'line') return { do: 'hush', secs: Math.max(gap, AGAIN), as: 'gap', line, then: isTurn(c, line) ? enter(c, line) : { do: 'line', line, round: 1 } };
  if (round < way.times && !isTurn(c, line)) return { do: 'hush', secs: Math.max(gap, AGAIN), as: 'gap', line, then: { do: 'line', line, round: round + 1 } };
  const then = follow(c, line);
  if (then.do === 'end' && !(way.gap === 'wait' && way.next)) return gap > breath ? { do: 'hush', secs: gap, as: 'gap', line, then } : then;
  if (way.gap === 'wait' && way.mine === 'play') return { do: 'wait', as: 'gap', line, then };
  return { do: 'hush', secs: Math.max(gap, breath), as: 'gap', line, then };
}
/** 从头放到尾，中间一句都不用停：直接放整段录音，句子之间是原来的停顿 */
export const straight = (c: Pick<Ctx, 'way' | 'range'>, clip: Pick<Clip, 'track'>) => !!clip.track && !c.range && c.way.times === 1 && c.way.gap === 0 && c.way.mine === 'play' && c.way.loop !== 'line';
