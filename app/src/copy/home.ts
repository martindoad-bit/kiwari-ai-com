/** 首页，第一次打开，换场景、换难度 */
import { common } from './common';

const { names } = common;

export const home = {
  /** 第一次打开：六张图 */
  first: {
    title: '最近会遇到哪件事？',
    about: '选一件，听听那种时候的日语对话',
    others: '看别的场景',
  },
  /** 选了事情以后。每行的名字和说明在 common.levels，跟「换难度」的弹层一样 */
  firstLevel: {
    title: '想听哪种？',
    /** 选完就出声，在电车上要先知道 */
    about: '选了就开始放，随时能换',
  },

  start: '开始听',
  stream: names.stream,
  streamAbout: '一段接一段放，锁屏也不停',

  /** 大卡片上的两个字能点（读屏） */
  changePlace: (name: string) => `换场景，现在是「${name}」`,
  changeLevel: (name: string) => `换难度，现在是「${name}」`,
  /** 这个范围里有几段 */
  count: (all: number, heard: number) => (!heard ? `${all} 段` : heard >= all ? `${all} 段，都听过了` : `${all} 段，听过 ${heard} 段`),

  /** 下面最多两行，有才出。when 是「昨天」「前天」「3 天前」「前几天」 */
  later: (n: number) => `${names.later}的 ${n} 段`,
  /** 点了去泛听，放完一轮从头再来，所以不说「听一遍」 */
  notes: (when: string, n: number) => `听${/^\d/.test(when) ? ' ' : ''}${when}记的 ${n} 条`,
  sayAgain: (when: string, n: number) => `${when}${names.retell}过的 ${n} 段，再说一遍`,

  placeSheet: {
    title: '换场景',
    recent: '最近听的',
    all: '全部场景',
    /** 点开一个场景以后：整个都要，还是只要里面一种 */
    whole: (name: string) => `整个「${name}」`,
    only: '或者只听一种',
    /** 价格、片假名这些没有对话 */
    noClips: '只有题，没有对话',
  },
  levelSheet: {
    title: '换难度',
    /** 听一小段这个难度的（读屏） */
    sample: (name: string) => `听一句「${name}」的`,
    none: '这里没有',
  },
  /** 换了场景，原来的难度那里没有 */
  levelMoved: (want: string, now: string) => `这里没有「${want}」，换成了「${now}」`,
};
