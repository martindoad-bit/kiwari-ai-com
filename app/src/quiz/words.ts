// 【系统：答题】
/** 界面上的字，占位的：等【文案】写好了，挪到 src/copy/quiz.ts，这个文件删掉。src/copy/ 里已经有名字的直接拿 */
import { common, play, practice, review } from '../copy';

const { names } = common;
const when = (n: number) => (n <= 1 ? '明天' : n === 2 ? '后天' : `${n} 天后`);

export const words = {
  /** 顶上，名字下面。错了还要再来的不减 */
  left: (n: number) => `还剩 ${n} 个`,

  /* ---------- 答之前 ---------- */
  /** 选的、拼的：底下的按钮 */
  unknown: practice.unknown,
  /** 声音旁边的小按钮：慢一点再放一遍 */
  slow: names.slower,
  /** 刚才答错、又来了的那道，题面上面的小字 */
  again: '刚才没答对的',
  /** 这台手机放不出声音，题面改成了假名。假名下面的小字 */
  read: '放不出声音，看假名答',
  /** 拼句：底下绿的 */
  check: '对答案',
  /** 说：中文上面的小字；不方便出声的时候改成拼句，没有这一句 */
  you: practice.you,
  /** 说：底下绿的，点了出日文、放示范 */
  model: '听示范',
  /** 说：同上，放不出声音的手机 */
  answer: '看答案',
  /** 说：卡下面的一行，点了这回打开 App 都改成拼句；再点变回来 */
  quiet: review.quiet, loud: review.loud,

  /* ---------- 揭晓：选项上面、问的那句话的位置 ---------- */
  right: play.quiz.right, wrong: play.quiz.wrong,
  /** 对了，可是想了 8 秒以上、慢放过、点了「蒙的」 */
  shaky: '对了，还不熟',
  /** 点了「不知道」，没选 */
  unsaid: practice.unknown,
  /** 跟在上面四句后面：几天后再来 */
  back: (n: number) => `${when(n)}再来`,
  /** 答错了，这一组里还要再问一回 */
  soon: '过几题再问一次',
  /** 对了，其实是猜的 */
  guess: '蒙的',
  next: review.next,
  /** 说：三个按钮上面的一行，怎么算说出来了 */
  rule: '意思对就算说出来了，不用一字不差',
  /** 说：自己判。下面的小字是 day */
  say: { 1: names.unsaid, 2: '卡住了', 3: names.saidIt },
  /** 几天后，只有日子。说的三个按钮下面、做完的单子右边 */
  day: when,

  /* ---------- 做完 ---------- */
  over: {
    /** 大标题。ok：头一回就对的 */
    title: (ok: number, all: number) => (ok === all ? `${all} 个都答对了` : `${all} 个里答对 ${ok} 个`),
    /** 标题下面：这一组以外，今天还剩几个 */
    left: (n: number) => `今天还剩 ${n} 个`,
    /** 两份单子的小标题。点一行，出读音、例句，放一遍 */
    wrong: '要再练的', shaky: '答对了，还不熟的',
    /** 不方便出声，这一组又全是要说的、没有能拼的 */
    none: '这一组都要开口说，等方便出声的时候再练',
    leave: names.leave, more: names.again,
  },
  /** 读屏 */
  aria: { tray: '拼好的句子', pool: '可以选的词', right: review.aria.right, wrong: review.aria.wrong },
};
