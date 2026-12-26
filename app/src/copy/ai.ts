// 【功能】
/** 文桑：问文桑的弹层，搜索里的「问文桑怎么说」，和到处都用的几句（第一次发出去之前、没答上来） */
import type { AiWhy, Preset, To } from '../ai';
import { common } from './common';

const { names } = common;

/** 【学习】现成的问题。点了原样发出去，所以是用户在问 */
const presets: Record<Exclude<Preset, 'others'>, string> = {
  open: '拆开讲讲', why: '为什么这么说', casual: '对熟人怎么说',
  natural: '这样说自然吗', polite: '更客气怎么说', plain: '更随便怎么说',
  use: '平时怎么用', cn: '跟中文的意思一样吗', near: '跟差不多的词怎么分', form: '怎么变成这样的',
  tone: '这是什么口气', join: '前面接什么', who: '对谁都能说吗', else: '还能怎么说',
  mean: '什么意思', when: '什么时候说', reply: '听到了怎么回',
};
/** 【提示】旁边就是「再试一次」。跟文桑说话、让他看看的时候也用，所以不写「问」 */
const errors: Record<AiWhy, string> = {
  offline: '没连上文桑，看看网络',
  slow: '文桑太久没回答',
  busy: '现在人多，过一会儿再试',
  broken: '没答上来',
};

export const ai = {
  title: names.askWen,
  name: names.wen,
  /** 名字旁边的小牌。文桑写的都看得见它 */
  badge: 'AI',
  /** 读屏 */
  who: '文桑，AI',
  /** 不放图的地方（看病、出事），头像上写一个字 */
  mark: '文',
  written: 'AI 生成',

  /** who 是说这句话的人 */
  presets: { ...presets, others: (who: string) => `${who || '别人'}还会怎么说` } as Record<Exclude<Preset, 'others'>, string> & { others: (who: string) => string },
  /** 读屏 */
  presetsLabel: '常见问题',
  label: '想问的问题',
  send: '提问',
  waiting: '文桑在写…',
  stop: '停止',
  /** 整个回答收起来 ／ 收了 */
  keep: names.keep,
  kept: names.kept,
  /** 改过的一句，收藏时连着原来说的 */
  was: (why: string, said: string) => `${why}（原来说的：「${said}」）`,
  errors,
  retry: common.retry,

  /** 【提示】第一次发出去之前说一次。发什么改了，这句要一起改。设置里也用 */
  consent: { title: names.wen, about: '文桑是 AI，会说错。你写的、说的，和正在听的对话，会发给 DeepSeek。', ok: '继续', no: '取消' },

  /** 【学习】最适合对谁说 */
  fits: { staff: '对店员、医生', close: '对熟人', boss: '对上司、客户' } satisfies Record<To, string>,
};
