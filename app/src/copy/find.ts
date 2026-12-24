/** 找（/find）：搜到的几块、没找到时、没在搜的时候 */
import { common } from './common';

const { names } = common;
const mb = (kb: number) => { const m = kb / 1024; return `${m < 10 ? Math.max(0.1, Math.round(m * 10) / 10) : Math.round(m)} MB`; };
/** 「听过」跟在日子后面：「昨天听过」「3 天前听过」 */
const heard = (day: string | null) => (day ? `${day}听过` : '听过');

export const find = {
  title: common.tabs.find,
  /** 框上面的一行。框里不放灰字 */
  hint: '日文、中文、听到的读音，都能找',
  clear: '清空',

  /** 找到的分成几块，点一个只看它 */
  tabs: { label: '找到的', all: '全部', lines: '句子', units: '事情', clips: '对话', asks: names.phrases },
  /** 词典里正好有 */
  words: '词和说法',
  /** 读屏：点开看用法 */
  openWord: (ja: string, zh: string) => `${ja}，${zh}，看用法`,
  /** 念一遍句子块里的每一句 */
  playLines: names.playThese,
  stopLines: '停',
  /** 收在后面的 */
  more: { lines: (n: number) => `再看 ${n} 句`, units: (n: number) => `再看 ${n} 件`, clips: common.moreClips, asks: (n: number) => `再看 ${n} 件` },
  found: (lines: number) => `找到 ${lines} 句`,

  /** 一句在哪里。对话里的只写地方，别的再写是哪一页的 */
  at: { ask: names.phrases, reply: '可以这样答', say: names.mine, test: names.quiz },
  heard,
  /** 点了去哪：对话里的，从这句往下放；别的，去它在的那一页 */
  hear: '听这段',
  see: '去看看',
  /** 一样的话在别处也有 */
  also: (n: number) => `另外 ${n} 处也有`,

  /** 一模一样的没有，按读音找了最像的 ／ 中文没有，退一步找有这几个字的 */
  near: (q: string) => `没找到「${q}」，这几句听着像`,
  nearToo: '这几句听着也像',
  part: (q: string, part: string) => `没找到「${q}」，这几句里有「${part}」`,
  /** 对话、哪些事里找到了，只是没有一句正好是它：不说没找到 */
  nearOnly: '这几句听着像',
  none: (q: string) => `没找到「${q}」`,
  /** 只打了一个假名、一个字母 */
  oneMore: '再打一个字',
  failed: '句子没加载出来，看看网络再试',
  wordFailed: common.failed,

  /** 没在搜的时候 */
  sayAbout: '写中文，文桑给两三种说法',
  pick: names.pick,
  play: names.playThese,
  /** 按钮下面：挑好的有几段、多久 */
  picked: (n: number, sec: number) => `${n} 段，${common.about(sec)}`,
  /** 常听的：挑好的一组留着，岛上最上面也有，点一下就放。不说「存」，那是存录音的。名字自己起：「公司、会议室、总机 · 实战」 */
  group: {
    title: names.often,
    save: `放进${names.often}`, saved: '放进去了',
    play: (name: string) => `${names.playThese}：${name}`,
    drop: (name: string) => `从${names.often}里去掉：${name}`,
    anywhere: '全部地方',
    places: (n: number) => `${n} 个地方`,
    units: (signs: string[], n: number) => `${signs.join('、')}里的 ${n} 件事`,
    fresh: '没听过的',
    none: '现在一段也没有',
  },
  /** 挑好的是哪几段，点开看 */
  rows: (n: number) => `看看是哪 ${n} 段`,
  rowsShut: '收起',
  /** 没网，单独挑着存的那几段 */
  picked1: (n: number) => `存着的 ${n} 段`,
  none1: '这样挑，一段也没有',
  heardToo: '听过的也要',
  allLevels: '别的难度也要',
  all: (n: number) => `全部 ${n} 件事`,
  units: (n: number) => `${n} 件`,

  /** 列表里的一行：有几段，听过几段 */
  count: (all: number, done: number) => (done ? `${all} 段，听过 ${done} 段` : `${all} 段`),

  /** 存到手机。用电脑时写电脑 */
  save: {
    phone: { name: names.save, drop: '从手机里删掉', full: (kb: number) => `手机里放不下了，要空出 ${mb(kb)}` },
    pc: { name: '存到电脑', drop: '从电脑里删掉', full: (kb: number) => `电脑里放不下了，要空出 ${mb(kb)}` },
    size: (clips: number, kb: number) => `${clips} 段，${mb(kb)}`,
    /** 挑好的只是这里的一部分时给两个：只存这几段，或者整处都存。大小是照长短估的，写「约」 */
    only: (n: number) => `只存这 ${n} 段`, about: (kb: number) => `约 ${mb(kb)}`,
    whole: (names: string[], n = names.length) => (n > 3 ? `这 ${n} 处都存` : n > 1 ? `${names.join('、')}都存` : `整个${names[0]}都存`),
    start: '存', more: '接着存', stop: '停',
    /** 按钮上，存了一部分 */
    part: (n: number) => `存了 ${n} 段`,
    going: (clips: number, all: number) => `存了 ${clips} 段，共 ${all} 段`,
    done: '没网也能听', doneThese: (n: number) => `这 ${n} 段没网也能听`,
    /** 是连着整个地方一起存的 */
    inside: (names: string[]) => (names.length > 1 ? `${names.join('、')}都存了` : `整个${names[0]}都存了`),
    offline: (clips: number) => (clips ? `没存完，存了 ${clips} 段。连上网接着存` : '没网，连上以后再存'),
  },
};
