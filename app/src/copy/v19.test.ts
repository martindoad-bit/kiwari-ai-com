/** V19 拼出来的几句：是 0 的不写，时间不多报，日子不写错 */
import { expect, it } from 'vitest';
import { cloud, due, progress, quiz, sentences, towns, vocab } from '.';

it('练了多久往少里算，还差多久往多里算', () => {
  expect([0, 1, 59, 60, 119, 3600, 3900].map(progress.spent)).toEqual(['0 分钟', '不到 1 分钟', '不到 1 分钟', '1 分钟', '1 分钟', '1 小时', '1 小时 5 分钟']);
  expect([0, 61, 3540, 3541, 7200].map(progress.left)).toEqual(['1 分钟', '2 分钟', '59 分钟', '1 小时', '2 小时']);
  expect(towns.next(2400)).toBe('下一栋还差 40 分钟');
});
it('首页那一条：没练的不写成练了', () => {
  expect(progress.line(1080, 4)).toBe('今天练了 18 分钟，这周练了 4 天');
  expect(progress.line(30, 1)).toBe('今天练了不到 1 分钟，这周练了 1 天');
  expect([progress.time.total(30), progress.time.total(7200)]).toEqual(['一共练了不到 1 分钟', '一共练了 2 小时']);
  expect(progress.line(0, 3)).toBe('这周练了 3 天');
  expect(progress.line(0, 0)).toBe('这周还没有练习记录');
  expect(progress.time.day(6, 0)).toBe('周日，0 分钟');
});
it('哪天再来', () => {
  expect([1, 3, 59, 60, 100, 344, 345, 365].map(quiz.when)).toEqual(['明天', '3 天后', '59 天后', '约 2 个月后', '约 3 个月后', '约 11 个月后', '约 1 年后', '约 1 年后']);
  expect(quiz.back(1)).toBe('下次复习：明天');
});
it('几个单词、几个句子：是 0 的那样不写', () => {
  expect([due.title(12, 5), due.title(12, 0), due.title(0, 5)]).toEqual(['今天要复习 12 个单词、5 个句子', '今天要复习 12 个单词', '今天要复习 5 个句子']);
  expect([vocab.entry(10, 23), vocab.entry(0, 23), vocab.entry(0, 0)]).toEqual(['新词 10 个，复习 23 个', '复习 23 个', '今天的都学完了']);
  expect(sentences.entry(5, 0)).toBe('新句子 5 个');
  expect(progress.today.words(10, 0)).toBe('新学 10 个');
  expect([0, 5, 60, 1439].map(cloud.ago)).toEqual(['刚刚', '5 分钟前', '1 小时前', '23 小时前']);
});
