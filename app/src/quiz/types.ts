// 【系统：答题】一道题长什么样、一组怎么走完。单词、句子、复习共用。不认识它们，全靠传进来。先读 docs/系统.md、docs/练到哪了.md「答题」。
import type { Grade } from '../store';

/** 一句、一个词：ja 没有标记；ruby 是 {漢字|かな}；recording 没有就由手机念 */
export interface Saying { ja: string; zh: string; kana: string; ruby?: string; recording?: string }
/** 1 不会（点了「蒙对的」也是，裁决 139）2 模糊 3 会 4 太简单（4 只在学新词点「认识」的时候用，这里不打） */
export type { Grade };

/**
 * 四选一里的一个。日文和中文都给的：问的时候只出日文，揭晓了才出中文。
 * full：ja 只给了假名（中国人看见汉字就猜中了），这是带汉字的写法，揭晓以后四个都换上，汉字上面一定标读音：好跟刚才的假名对上
 */
export interface Opt { ja?: string; ruby?: string; full?: { ja: string; ruby?: string }; zh?: string; right?: true }

/**
 * 一道题。题面是 hear、text、zh 里有的那几样，都给就都出：
 *   只有 hear　听一声，字盖着。放不出来的手机改出假名（不出汉字：看见汉字就懂了，不是听懂的）。hear 跟挖了空的 text 一起给的，不出假名，出 right 的中文（judge.ts 的 unheard）
 *   text　　　看着日文。考读音的别带 ruby，带了就把答案标出来了。要挖空的，在 ja、ruby 里把那一截写成 BLANK
 *   zh　　　　看着中文；跟 text 一起给的，是小字的提示
 */
export interface Q {
  id: string;
  /** 哪种问法，记进学习记录。换了问法要换一个 */
  k: string;
  form: 'pick' | 'build' | 'say';
  /** 问的那句话：「这个词是什么意思？」 */
  ask: string;
  hear?: Saying; text?: Saying; zh?: string;
  /** 场合：开口之前就知道的 */
  where?: string;
  /** pick：先后照给的出，这里不打乱。say 的没有 blocks，就带上它：不方便出声的时候改成选。两样都没有的，跳过去 */
  opts?: Opt[];
  /** build：拼起来是 right.ja（标点不算），可以多几块用不上的。照原来的先后给就行，这里打乱。say 的也带上：不方便出声的时候改成拼句 */
  blocks?: string[];
  /** 对的那一样，揭晓时出它、放它 */
  right: Saying;
  note?: string; ex?: Saying;
}

/** 挖掉的那一截，写在 text 的 ja、ruby 里 */
export const BLANK = '＿＿';
/** 一组几题 */
export const GROUP = 20;

/** 「不方便出声」不用传：全 App 就一份，在 ./quiet.ts，页面上点的、答题里点的是同一个 */
export interface RunProps {
  title: string;
  /** 这一组。开始以后不再看它：答着答着，上面重算出来的不管。多于 GROUP 的不出 */
  qs: Q[];
  /** 这一组里答错了的，换个问法。没有别的问法就原样还回来 */
  again(q: Q): Q;
  /** 这么答，几天后再来。只算，不记（记忆曲线的 gap） */
  gap(q: Q, g: Grade): number;
  /** 记下来。一道题只叫一回，记头一回答的：1 当场叫；2、3 等他离开这题再叫，他点了「蒙对的」就改成 1 */
  onGrade(q: Q, g: Grade): void;
  /** 做完了，再来一组：叫了以后换一份 qs（或者换 key）。没有的不出这个按钮 */
  onMore?(): void;
  /** 这一组以外，今天还剩几个。还有的，做完以后「再来一组」是绿的；没有了，「结束练习」是绿的 */
  left?: number;
  /**
   * 这一组里的哪几个，开始之前今天已经错过一回：学新词时说「认识」、当场考却没对的。写 Q 的 id（w:会社），不带头的认不出。
   * 它明天就来，所以三样都答对了，做完那页也列进「需要再练」，不算一次答对。不在这一组里的，写了也不列：这里没有它的字
   */
  missed?: readonly string[];
  /** 汉字上面标读音（设置里的「显示假名」）。不写就标 */
  kana?: boolean;
  onClose(): void;
}
