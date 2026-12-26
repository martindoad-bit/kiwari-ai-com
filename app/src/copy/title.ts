// 【功能】
/** 浏览器标签页上的标题。单独听一段时只写在哪、哪件事：对话的标题常常就是答案 */
import { common } from './common';

export const title = {
  home: common.app,
  /** 标签页窄，写短名 */
  page: (name: string) => `${name} · 波波岛`,
  /** 便利店 · 结账 */
  at: (sign: string, thing: string) => `${sign} · ${thing}`,
  /** 对方常说：便利店 · 结账 */
  of: (what: string, place: string) => `${what}：${place}`,
};
