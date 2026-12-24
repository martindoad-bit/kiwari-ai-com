/** 场景页、搜索、场景内页 */
import { common } from './common';

export const scenes = {
  title: common.names.scenes,
  recent: '最近听的',
  /** 最后一栏里只有「基本功」一个场景，栏名写它什么时候用得上 */
  shelfAnywhere: '哪里都用得上',
  /** 场景内页的主按钮：首页也换成它 */
  start: '听这个场景',
  /** 列表里的一行：有几段，听过几段 */
  count: (all: number, heard: number) => (heard ? `${all} 段，听过 ${heard} 段` : `${all} 段`),
  /** 主按钮下面：点了放的是哪些 */
  level: (name: string, all: number, heard: number) => (heard ? `「${name}」的 ${all} 段，听过 ${heard} 段` : `「${name}」的 ${all} 段`),
  /** 想听的那个难度，这里没有 */
  noLevel: (want: string, got: string) => `这里没有「${want}」，先放「${got}」的`,

  search: {
    label: '搜索场景和句子',
    placeholder: '想办的事，或听到的一句话',
    clear: '清空',
    places: common.names.scenes,
    clips: '对话',
    lines: '句子',
    /** 一句在哪里：对话里的不写 */
    inPhrases: common.names.phrases,
    inQuiz: '题里的一句',
    openLine: (ja: string) => `打开：${ja}`,
    found: (places: number, lines: number) => `找到 ${places} 个场景，${lines} 句`,
    none: (q: string) => `没找到「${q}」，换个短一点的词试试`,
    oneMore: '再打一个字，就能搜句子',
    linesFailed: '句子没加载出来，看看网络再试',
  },
};
