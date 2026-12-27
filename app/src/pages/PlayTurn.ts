/** 播放页「换你说」轮到你（裁决 111、117）的几样判断：这会儿摆什么、大键能不能点、记不记。纯函数，测试在 PlayTurn.test.ts。声音归 play/deck.ts，摆出来的在 play/Turn.tsx。只在内存里，不存 */
import type { TurnPick } from '../steps/turn-pick';

/** 轮到你的一句，这一趟里的情形 */
export interface Turn {
  /** 三句。undefined 还没备好；null 凑不齐（或者没读到），照老样子：只有中文，说完了再点 */ pick: TurnPick | null | undefined;
  /** 以前哪天选对过：盖住，自己说 */ knows: boolean;
  /** 盖住的时候点了「提示」 */ hint: boolean;
  /** 选了第几个；UNKNOWN 点了「不知道」。null 还没选 */ picked: number | null;
  /** 对错亮过了，揭开了 */ open: boolean;
  /** 还没选，这一句就已经放给他听过了（点了「说完了」「下一句」、自己点开的） */ heard: boolean;
}
/** 「不知道」：等于没选对，照记，可是不写「没答对」（裁决 117） */
export const UNKNOWN = -1;
export const NEW: Omit<Turn, 'pick' | 'knows'> = { hint: false, picked: null, open: false, heard: false };

/** wait 三句马上就来 ／ ask 等他选 ／ cover 盖住，自己说，旁边有「提示」 ／ mark 选了，对错正亮着 ／ told 揭开了 */
export type Stage = 'wait' | 'ask' | 'cover' | 'mark' | 'told';
/** 这会儿在哪一步。null：这一句照老样子，什么都不多摆。turn 正等着他；on 正放着这一句的示范、空着跟着说 */
export function stageOf(x: Turn | null | undefined, at: { turn: boolean; on: boolean }): Stage | null {
  if (!x || x.pick === null || !(at.turn || at.on)) return null;
  if (x.picked !== null) return x.open ? 'told' : 'mark';
  return !at.turn ? null : x.pick === undefined ? 'wait' : x.knows && !x.hint ? 'cover' : 'ask';
}
/** 得先选：「说完了」不给点 */
export const mustPick = (s: Stage | null) => s === 'wait' || s === 'ask';
/** 选了记不记。这一句刚放给他听过才选对的，不是凭据：记了，明天就盖住了。选错的总是记 */
export const counts = (x: Pick<Turn, 'heard'>, ok: boolean) => !ok || !x.heard;
