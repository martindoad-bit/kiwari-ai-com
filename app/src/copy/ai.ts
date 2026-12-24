/** 文桑：问文桑的弹层，日语怎么说，和到处都用的几句（发出去之前说清、没答上来） */
import type { AiWhy, Preset, To } from '../ai';
import { common } from './common';

const { names } = common;

/** 现成的问题。点了原样发出去，所以是用户在问。who 是说这句话的人 */
const presets: Record<Exclude<Preset, 'others'>, string> = {
  open: '拆开讲讲', why: '为什么这么说', casual: '对熟人怎么说',
  natural: '这样说自然吗', polite: '更客气怎么说', plain: '更随便怎么说',
  use: '平时怎么用', cn: '跟中文的意思一样吗', near: '跟差不多的词怎么分', form: '怎么变成这样的',
  tone: '这是什么口气', join: '前面接什么', who: '对谁都能说吗', else: '还能怎么说',
  mean: '什么意思', when: '什么时候说', reply: '听到了怎么回',
};
/** 旁边就是「再试一次」的按钮，这里不重复 */
const errors: Record<AiWhy, string> = {
  offline: '没连上网，连上以后再问',
  slow: '等了好一会儿，还没回',
  /** 太多人在用，或者服务的额度用完了 */
  busy: '现在问的人多，过一会儿再问',
  broken: '没答上来',
};

export const ai = {
  title: names.askWen,
  name: names.wen,
  /** 名字旁边、头像角上的小牌 */
  badge: 'AI',
  /** 读屏 */
  who: '文桑，AI',
  /** 不放玩偶的地方（看病、出事），头像上写一个字 */
  mark: '文',
  /** 落款 */
  written: 'AI 写的',
  /** 落款，旁边有能听的日文 */
  spoken: 'AI 写的，手机念的',

  presets: { ...presets, others: (who: string) => `${who || '别人'}还会怎么说` } as Record<Exclude<Preset, 'others'>, string> & { others: (who: string) => string },
  presetsLabel: '现成的问题',
  /** 框上面的一行：还没问过 ／ 已经有回答 */
  label: '哪里没听懂，问哪里',
  followUp: '接着问',
  send: '问',
  waiting: '文桑在写…',
  stop: '不等了',
  /** 问过的留着，不想要了 */
  wipe: '清掉问过的',
  /** 从外面看来的一句，回答里有整句的意思 */
  whole: '整句的意思',
  examples: '这么说',
  /** 把整个回答记到手帐 */
  keep: '记下这个回答',
  kept: common.kept,
  /** 改过的一句记进手帐：连着原来说的 */
  was: (why: string, said: string) => `${why}（原来说的：「${said}」）`,
  errors,
  /** 等了几秒还没回 */
  slow: (secs: number) => `等了 ${secs} 秒还没回`,
  retry: '再问一次',

  /** 第一次用时出一次。改了发什么，这里要一起改。设置里也用 */
  consent: {
    title: '会发出去的东西',
    who: '文桑是 AI，会说错。',
    sent: '听的那段对话、你写的、你说的话变成的字，会发给一个在线的 AI 服务（DeepSeek）。',
    notSent: '录音、备注和听过的不会发。',
    ok: '发出去',
    no: '先不发',
  },

  /** 文桑写的一句底下 */
  drill: { label: '这一句', slow: '放慢', compare: '录音对比', practise: '练这句', copy: '复制', copied: '复制好了' },

  /** 日语怎么说 */
  how: {
    title: names.howToSay,
    label: '写中文，文桑给两三种说法',
    whom: '对谁说',
    /** 选了只给这一种，再点一下就是都要 */
    to: { staff: '店员、医生', close: '熟人', boss: '上司、客户' } satisfies Record<To, string>,
    go: '让文桑写几种',
    more: '换几种',
    clear: '清空',
    /** 框里是上次留下的：今天的 ／ 以前的 */
    justNow: '刚才写的',
    last: (day: string) => `上次写的，${day}`,
    /** 问过的几句，点了直接看回答 */
    recent: '最近问过的',
    /** 对话里现成的，有录音 */
    inApp: '对话里有的',
    byWen: '文桑写的',
    waiting: '文桑在写…',
    /** 写在说法旁边：最适合对谁说 */
    fits: { staff: '对店员、医生、窗口', close: '对熟人', boss: '对上司、客户' } satisfies Record<To, string>,
    /** 去这句话本来在的地方（读屏） */
    from: (place: string) => `去听：${place}`,
  },
};
