/** 浏览器标签页上的标题。单独听一段时只写场景名：标题常常就是答案 */
import { common } from './common';

const { names } = common;

export const title = {
  home: common.app,
  /** 标签页窄，写短名 */
  page: (name: string) => `${name} · 波波岛`,
  search: (q: string) => `${common.tabs.find}「${q}」`,
  /** 播放页：不写是哪一段 */
  play: names.play,
  find: common.tabs.find,
  book: names.book,
  records: names.records,
  settings: names.settings,
  phrases: (place: string) => `${names.phrases}：${place}`,
  mine: (place: string) => `${names.mine}：${place}`,
  quick: (place: string) => `${names.quick}：${place}`,
  quiz: (place: string) => `${names.quiz}：${place}`,
  tell: (place: string) => `${names.tell}：${place}`,
  talk: (place: string) => `${names.talkWen}：${place}`,
};
