/** 上面那张卡写什么：「今天的复习完成了」「下次复习」得句子、词两样都看过才写 */
import { expect, it } from 'vitest';
import { review as words } from '../copy';
import { cardOf, soonest, type Rest } from './ReviewToday';

const t = words.today, done = { state: 'done', lines: 0, next: 2 } as const, later = { state: 'later', lines: 0, next: 2 } as const;
const all = (title: string | null, small: string | null = null) => ({ title, small });

it('句子做完了、词还有：只说句子的，不说今天的复习完成了；两样都做完才说', () => {
  expect(cardOf(done, null, { left: 11 })).toEqual(all(t.lines, t.nextLines(2)));
  expect(cardOf(done, null, { left: 0 })).toEqual(all(t.done, t.next(2)));
});
it('词还不知道有没有（课程在读、没网读不到）：跟还有词写得一样，哪头都不会说错', () => {
  for (const x of [done, later]) expect(cardOf(x, null, null)).toEqual(cardOf(x, null, { left: 1 }));
  expect(cardOf(done, null, null).title).not.toBe(t.done);
});
it('下次复习写两样里早的那天；没有下次的不写', () => {
  expect(cardOf(done, null, { left: 0, next: 1 }).small).toBe(t.next(1)); expect(cardOf({ ...done, next: 1 }, null, { left: 0, next: 3 }).small).toBe(t.next(1));
  expect(cardOf({ ...done, next: undefined }, null, { left: 0, next: 3 }).small).toBe(t.next(3)); expect(cardOf({ ...done, next: undefined }, null, { left: 0 })).toEqual(all(t.done));
  expect(cardOf({ ...done, next: undefined }, null, { left: 4 })).toEqual(all(t.lines));
});
it('句子没到日子、今天也没复习过：标题就是下次哪天，词还有的说清是句子的', () => {
  expect(cardOf(later, null, { left: 0 })).toEqual(all(t.next(2))); expect(cardOf(later, null, { left: 5 })).toEqual(all(t.nextLines(2)));
});
it('句子还有：照旧写几句，跟词没关系；只剩一段对话的，写是哪段', () => {
  for (const rest of [null, { left: 0 }, { left: 9 }] satisfies Rest[]) {
    expect(cardOf({ state: 'due', lines: 4 }, '买咖啡', rest)).toEqual(all(t.due(4), `${words.tabs.talk}：买咖啡`)); expect(cardOf({ state: 'due', lines: 4 }, null, rest)).toEqual(all(t.due(4)));
    expect(cardOf({ state: 'due', lines: 0 }, '买咖啡', rest)).toEqual(all(`${words.tabs.talk}：买咖啡`));
  }
});
it('词过几天又有：头一个有的那天；看到头都没有，是没有', () => { expect(soonest((d) => (d >= 3 ? 5 : 0), 60)).toBe(3); expect(soonest((d) => (d >= 3 ? 5 : 0), 2)).toBeUndefined(); expect(soonest(() => 0, 60)).toBeUndefined(); });
