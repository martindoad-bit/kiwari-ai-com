// 【功能】
/** 地方、一件事两页。每件事的短名在 things.ts */
import { common } from './common';

/** 名牌：门口挂的招牌。大场景的号 → 名牌 */
export const signs: Record<number, string> = {
  0: '寺子屋', 1: '便利店', 2: '定食屋', 3: '街坊', 4: '车站', 5: '诊所', 6: '家里', 7: '公司', 8: '交番', 9: '居酒屋', 10: '电话亭', 11: '役所', 12: '不动产', 13: '会议室', 14: '公司电话', 15: '理发店',
  // 自己开门的（data/places.json）
  16: '银行', 17: '药店', 18: '邮局',
};

export const place = {
  /** 【提示】没网，这里又一段都没下载 */
  off: '这里没下载，有网再来',
  /** 只有题的事，绿的大按钮：点了就是练，跟别处一个叫法 */
  start: common.names.drill,
  /** 问的都会了，又隔了几天 */
  tryNew: '试 5 个新句子',
  clips: '对话',
  long: '长对话',
  /** 绿键底下那条「简单 ／ 稍难」（读屏） */
  level: '对话难度',
  /** 读屏：旁边有樱花的 */
  doneOf: (name: string) => `${name}，${common.names.known}`,
};
