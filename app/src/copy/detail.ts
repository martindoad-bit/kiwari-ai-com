// 【学习】
/**
 * 听力题（/detail/5.L1）：一段长对话放完，三道选择题，问哪天、带什么、答应没有。不做也行。
 * 名字在 common.names.detail；播放页上进来的按钮是 play.end.detail。题面和选项在 content/details.json。
 * 别处已经有的叫法直接用，这里不再写：不知道（practice.unknown）；答对了、没答对（play.quiz）；都答对了（review.allRight.read）。
 * 联着网却没读出来的，用 common.failed 和 common.retry。
 */
import { common } from './common';
import { lines } from './lines';

export const detail = {
  /** 【功能】顶上的标题。对话的标题可能就是答案，不写在这里 */
  title: common.names.detail,
  /** 【功能】读屏：现在是第几题 */
  at: (n: number) => `第 ${n} 题`,
  /** 选完以后，有答案的那一句上面的小标题。下面是那句的日文和中文，点了再放 */
  line: '答案在这一句',
  /** 【功能】那一句旁边的小按钮：回播放页，从那一句接着放 */
  from: lines.tools.from,
  /** 【功能】绿的按钮：还有题 ／ 最后一题，点了出下面那一页 */
  next: '下一题', last: '看结果',

  /* ---------- 答完 ---------- */
  /** 标题。三道都对的，用 review.allRight.read */
  done: '答完了',
  /** 选错的、点了「不知道」的几道，小标题。点「不知道」的不算答错，所以不写「没答对」（docs/裁决.md 117）。每道写题面、答案和那一句 */
  missed: '没选对的题',
  /** 【功能】again 用在两处，都是从头放这段对话：答题的时候没听清，想把整段再听一遍；答完以后底下的按钮。
   *  onward 是答完以后，绿的，接着放下一段对话。写明是听：刚做完题，光写「下一段」不知道是什么。后面没有了的，不出 onward */
  again: '再听一遍对话', onward: '听下一段',

  /** 【提示】没网，题还没读到 */
  off: '没网，听力题打不开，连上再做',
};
