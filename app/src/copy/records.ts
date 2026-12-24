/** 听过的（/records） */
import { common } from './common';

const { names } = common;
const time = (sec: number) => {
  const m = Math.round(sec / 60), h = Math.floor(m / 60);
  return m < 1 ? '不到 1 分钟' : h ? `${h} 小时${m % 60 ? ` ${m % 60} 分钟` : ''}` : `${m} 分钟`;
};

export const records = {
  title: names.records,
  /** 标题下面一行，今天听过才有 */
  today: (clips: number, sec: number) => (clips ? `今天听了 ${clips} 段，${time(sec)}` : `今天听了 ${time(sec)}`),
  tabs: { label: names.records, all: '全部', later: names.later, sure: '会了的' },
  /** 最上面一组：放到一半走开的 */
  half: '没听完的',
  stopped: (line: number) => `停在第 ${line} 句`,
  /** 从「没听完的」里去掉。只是不列在这儿，对话还在 */
  take: '去掉', takeFor: (title: string) => `从没听完的里去掉：${title}`,
  /** 会了的不会再放出来，点了放回来；又点一下，还算会了 */
  putBack: common.putBack, sure: '会了',
  /** 很早以前听过，没留下日子的 */
  before: '以前听过的',
  play: names.playThese,
  empty: '听过的对话，按日子列在这里',
  toHome: common.toHome,
};
