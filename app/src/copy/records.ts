/** 练习记录（/records） */
import { common } from './common';

const time = (sec: number) => {
  const m = Math.round(sec / 60), h = Math.floor(m / 60);
  return m < 1 ? '不到 1 分钟' : h ? `${h} 小时${m % 60 ? ` ${m % 60} 分钟` : ''}` : `${m} 分钟`;
};

export const records = {
  title: common.names.records,
  /** 最上面一行 */
  total: (clips: number, sec: number) => `一共听了 ${clips} 段，${time(sec)}`,
  /** 一天一行，没有的那几样不写 */
  day: (x: { clips: number; secs: number; notes: number }) => [
    ...(x.clips ? [`听了 ${x.clips} 段（${time(x.secs)}）`] : []), ...(x.notes ? [`记了 ${x.notes} 条`] : []),
  ].join('，'),
  /** 从上一版搬过来的，没有日期 */
  before: (n: number) => `更早听过的 ${n} 段，没有日期`,
  /** 只有上一版的记录，这一版还没听过 */
  fromNow: '以后每天听了几段、多久，都写在这里',
  byDay: '每天',
  byScene: '在哪些场景里',
  clips: (n: number) => `${n} 段`,
  empty: '听过以后，这里写着每天听了几段、多久',
  toListen: '去听一段',
};
