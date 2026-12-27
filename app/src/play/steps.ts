// 【系统：播放｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/** 一句放完以后接下来做什么。纯函数，测试在 steps.test.ts */
import { tiny } from '../engine';
import type { Clip, Line, Way } from '../types';

/** 听 ／ 跟读（你的话放完，空一会儿照着说） ／ 换你说（你的话不放，停下来等你说，说完放示范） */
export type Mode = 'listen' | 'echo' | 'role';
export const MODES: Mode[] = ['listen', 'echo', 'role'];
/** 怎么放，一共就这三样 */
export interface Play { mode: Mode; /** 每句停一下。跟读、换你说本来就会停，只有「听」用得上 */ stop: boolean; /** 循环这段 */ loop: boolean }
/** 从记录里读出来。以前能拨的每句几遍、每段几遍、段后留空，都不算了 */
export const playOf = (w: Pick<Way, 'gap' | 'mine' | 'loop'>): Play => { const mode: Mode = w.mine !== 'play' ? 'role' : typeof w.gap === 'number' && w.gap > 0 ? 'echo' : 'listen'; return { mode, stop: mode === 'listen' && w.gap === 'wait', loop: w.loop === 'clip' }; };
/** 写进记录。旧版也读得懂 */
export const wayOf = ({ mode, stop, loop }: Play): Way => ({ loop: loop ? 'clip' : 'list', times: 1, gap: mode === 'role' || (mode === 'listen' && stop) ? 'wait' : mode === 'echo' ? 1.5 : 0, mine: mode === 'role' ? 'after' : 'play', next: mode !== 'role' && !stop, laps: 1, rest: 1 });
/** 点「开始听」「接着听」进来的：从头听到尾，不停、不循环 */
export const PLAIN = wayOf({ mode: 'listen', stop: false, loop: false });
/** 放完一段接着放下一段。换你说走完一段停下；每句都停的，段尾也停 */
export const goesOn = (p: Play) => p.mode !== 'role' && !p.stop;

/** 句子之间本来的停顿（秒）；「连着放」里两句之间的 */
const BREATH = 0.4, REST = 1;
/** 段和段之间：够把场合看一眼。一秒看十来个字 */
export const restOf = (scene: string) => Math.min(3.5, Math.max(2, 0.8 + scene.length / 12));
/** 跟着说一遍要空几秒：先反应一下，再照着说。secs 是这句放了多久（算上速度） */
export const roomOf = (secs: number) => Math.max(2, 0.8 + secs * 1.3);
/** 拨在「慢」上：每句后面多停半句那么长 */
const airOf = (secs: number) => Math.min(3, Math.max(0.6, secs / 2));

/** echo：换你说的示范放完，再空几秒跟着说（deck.spoke） */
export interface Cur { line: number; round: number; echo?: true }
export type Act =
  /** model：你刚说过的那句，放一遍示范。echo：示范放完空着跟着说 */
  | { do: 'line'; line: number; round: number; model?: true; echo?: true }
  /** 停一会儿再做 then。echo：空着给你跟着说 */
  | { do: 'hush'; secs: number; as: 'gap' | 'echo'; line: number; then: Act }
  /** 停下来等他点，点了做 then。turn 轮到你说，line 是你的那一句 */
  | { do: 'wait'; as: 'gap' | 'turn'; line: number; then: Act }
  | { do: 'end' };
export interface Ctx {
  play: Play;
  lines: Pick<Line, 'isMe' | 'ja'>[];
  /** 这一句大约几秒（已经算上速度） */
  len(i: number): number;
  /** 拨在「慢」上 */
  slow?: boolean;
  /** 复习的「连着放」：一句两遍，第一遍没字，空一句，第二遍出字 */
  twice?: boolean;
}
/** 你要开口的那几句。光应一声「はい」的不算，不然停个没完；整段里你只会应声的，那就都算 */
export const yours = (lines: Ctx['lines'], i: number) => !!lines[i]?.isMe && (!tiny(lines[i].ja) || lines.every((l) => !l.isMe || tiny(l.ja)));
/** 换你说时停下来等你说的 */
export const isTurn = (c: Pick<Ctx, 'play' | 'lines'>, i: number) => c.play.mode === 'role' && yours(c.lines, i);
/** 跟读时放完空着给你说的：你的那几句。店员的敬语你用不上，不留；一句都不是你说的（广播、一种种问法），就每句都留 */
export const isEcho = (c: Pick<Ctx, 'play' | 'lines'>, i: number) => c.play.mode === 'echo' && (c.lines.some((l) => l.isMe) ? yours(c.lines, i) : !tiny(c.lines[i].ja));

/** 到了第 i 句：放它，或者轮到你说 */
export const enter = (c: Ctx, i: number): Act => (isTurn(c, i) ? { do: 'wait', as: 'turn', line: i, then: { do: 'line', line: i, round: 1, model: true } } : { do: 'line', line: i, round: 1 });
/** 第 i 句过去了，去下一句 */
export const follow = (c: Ctx, i: number): Act => (i + 1 < c.lines.length ? enter(c, i + 1) : { do: 'end' });
/** 第 cur.line 句放完一遍以后 */
export function after(c: Ctx, { line, round, echo }: Cur): Act {
  const then = follow(c, line), secs = c.len(line);
  if (c.twice) return round < 2 ? { do: 'hush', secs: Math.max(REST, secs), as: 'gap', line, then: { do: 'line', line, round: 2 } } : { do: 'hush', secs: REST, as: 'gap', line, then };
  // 示范后面的那几秒只有「换你说」有：半路换成「听」就不空了
  if (isEcho(c, line) || (echo && isTurn(c, line))) return { do: 'hush', secs: roomOf(secs), as: 'echo', line, then };
  if (then.do === 'end') return then;
  if (c.play.stop) return { do: 'wait', as: 'gap', line, then };
  return { do: 'hush', secs: c.slow ? airOf(secs) : BREATH, as: 'gap', line, then };
}
/** 从头放到尾，中间一句都不用停：直接放整段录音，句子之间是原来的停顿 */
export const straight = (c: Pick<Ctx, 'play' | 'slow' | 'twice'>, clip: Pick<Clip, 'track'>) => !!clip.track && c.play.mode === 'listen' && !c.play.stop && !c.slow && !c.twice;
