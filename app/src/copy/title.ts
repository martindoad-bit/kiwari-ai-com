/** 浏览器标签页上的标题。单独听一段时只写场景名：标题常常就是答案 */
import { common } from './common';

const { names } = common;

export const title = {
  home: 'Kiwari · 生活日语',
  page: (name: string) => `${name} · Kiwari`,
  search: (q: string) => `搜索「${q}」`,
  /** 按选好的场景一段接一段听：不写是哪一段 */
  listen: common.tabs.listen,
  stream: names.stream,
  scenes: names.scenes,
  book: names.book,
  records: names.records,
  settings: names.settings,
  phrases: (place: string) => `${names.phrases}：${place}`,
  quick: (place: string) => `${names.quick}：${place}`,
  quiz: (place: string) => `${names.quiz}：${place}`,
  retell: (place: string) => `${names.retell}：${place}`,
};
