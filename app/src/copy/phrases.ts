/** 对方会怎么说、你要说的（/unit/5.3/phrases） */
import type { Show } from '../types';
import { common } from './common';

const { names } = common;

/** 内容里写的是「问你要不要袋子」，小标题只要那件事：「要不要袋子」。「让你刷卡」「说只能付现金」这些原样留着 */
export const askName = (intent: string): string => (/^问你.*，让你/.test(intent) ? intent : intent.replace(/^问(?:你(?!的)|(?=[是你那他]))|^告诉你/, ''));
/** 是在问的写「种问法」，是在告诉他、让他做什么的写「种说法」 */
const kind = (intent: string) => (/问(?!诊|一下)/.test(intent) ? '问法' : '说法');

export const phrases = {
  title: names.phrases,
  /** 一件事有几种：「11 种问法」 */
  ways: (n: number, intent: string) => `${n} 种${kind(intent)}`,
  /** 点开一件以后，耳朵抓得住的是哪个词。写念法，不写汉字（句子里那个词垫了底色） */
  shared: (all: number, n: number, read: string) => (n === all ? `${all} 种里都有「${read}」` : `${n} 种有「${read}」，另外 ${all - n} 种没有`),
  /** 几种说法不是一个意思的，说一声 */
  kinds: { diff: '每句说的事不一样', both: '有的意思正相反' },
  /** 会答反的：这一句答「はい」等于什么。同一件事分成两堆时，也是每堆的小标题 */
  yes: (means: string) => `答「はい」＝${means}`,
  /** 「不要」「没带」「还没取」这样的，答「はい」跟平常反着 */
  isNo: (means: string) => /^(不|没(?!事|变)|还没)/.test(means),
  /** 分堆以后，答「はい」说不清的那几句 */
  restWays: '别的问法',
  /** 没有录音的 */
  phone: '手机念的',
  /** 眼前这几句 */
  play: (n: number) => `${names.playThese}（${n} 句）`,
  /** 底下的大按钮：上面每件事各有一个「听这些」，这个是把它们都放一遍 */
  playAll: (n: number) => `全部听（${n} 句）`,
  quick: names.quick,
  replies: '可以这样答',
  /** 「怎么答」里，配着这一句的那句下面 */
  moreReplies: (n: number) => `还能这样答（${n} 句）`,
  mine: names.mine,
  mineCount: (n: number) => `${n} 句`,
  /** 你要说的，最下面一行：去「日语怎么说」 */
  notHere: { ask: '没有想说的那句？', go: names.howToSay },
  /** 几件事一起时，顶上写什么 */
  several: (name: string, n: number) => `「${name}」等 ${n} 件事`,
  /** 广播、机器：没有人问话，只有几个词 */
  words: names.words,
  wordsCount: (n: number) => `${n} 个词`,
  /** 哪些对话里有人这么问 */
  heardIn: '对话里也有人这么说',
  more: (n: number) => `再看 ${n} 句`,
  /** 几件事的列表（读屏） */
  list: '在这里会碰到的',
  empty: '这里没有人问话',
  toQuiz: `去${names.quiz}`,

  /** 字给到哪：跟播放页同一个开关 */
  show: { label: '字', none: '盖着', ja: '日文', zh: '日文和中文', cn: '中文' } satisfies Record<Show | 'label', string>,
  covered: (n: number) => `第 ${n} 句，盖着`,

  /** 点了一句才出来的 */
  tools: {
    label: '这一句',
    open: '掀开',
    shut: '盖上',
    answer: '怎么答',
  },
};
