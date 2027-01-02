/** V19 拼出来的几句：是 0 的不写，时间不多报，日子不写错 */
import { expect, it } from 'vitest';
import { cloud, common, due, grade, progress, quiz, sentences, settings, speak, towns, vocab } from '.';

it('练了多久往少里算，还差多久往多里算', () => {
  expect([0, 1, 59, 60, 119, 3600, 3900].map(progress.spent)).toEqual(['0 分钟', '不到 1 分钟', '不到 1 分钟', '1 分钟', '1 分钟', '1 小时', '1 小时 5 分钟']);
  expect([0, 61, 3540, 3541, 7200].map(progress.left)).toEqual(['1 分钟', '2 分钟', '59 分钟', '1 小时', '2 小时']);
  expect(towns.next(2400)).toBe('下一栋还差 40 分钟');
});
it('首页那一条：没练的不写成练了', () => {
  expect(progress.line(1080, 4000, 4)).toBe('今天练了 18 分钟，这周练了 4 天');
  expect(progress.line(30, 900, 1)).toBe('今天练了不到 1 分钟，这周练了 1 天');
  expect([progress.time.total(30), progress.time.total(7200)]).toEqual(['一共练了不到 1 分钟', '一共练了 2 小时']);
  expect(progress.line(0, 3000, 3)).toBe('这周练了 3 天');
  expect(progress.line(0, 0, 0)).toBe('这周还没有练习记录');
  expect(progress.time.day(6, 0)).toBe('周日，0 分钟');
});
it('首页那一条：这周每天都不满一分钟，也算练过，不写没有记录', () => {
  expect([progress.line(30, 30, 0), progress.line(30, 59, 0), progress.line(30, 100, 0)]).toEqual(['今天练了不到 1 分钟', '今天练了不到 1 分钟', '今天练了不到 1 分钟，这周练了 1 分钟']);
  expect([progress.line(0, 40, 0), progress.line(0, 200, 0)]).toEqual(['这周练了不到 1 分钟', '这周练了 3 分钟']);
});
it('哪天再来', () => {
  expect([1, 2, 3, 59, 60, 100, 344, 345, 365].map(quiz.day)).toEqual(['明天', '后天', '3 天后', '59 天后', '约 2 个月后', '约 3 个月后', '约 11 个月后', '约 1 年后', '约 1 年后']);
  expect([quiz.back(1), due.next(3)]).toEqual(['下次复习：明天', '下次复习：3 天后']);
});
it('一组做完的标题：一个都没答对的，不写 0 个；只有一个的，不写「都」', () => {
  expect([[17, 20], [20, 20], [0, 3], [1, 1], [0, 1]].map(([ok, all]) => quiz.over.title(ok, all))).toEqual(['这一组 20 个，17 个一次答对', '20 个都答对了', '这一组做完了', '答对了', '这一组做完了']);
});
it('到日子的太多，排到后面几天的：不分单词、句子', () => expect(due.later(227)).toBe('其余 227 个，已排到后面几天'));
it('声音交给谁、放的是哪个难度：照实写', () => {
  expect([common.mic.sent('Apple'), common.mic.sent('Cloudflare')]).toEqual(['你说的话会交给 Apple 变成文字', '录音会传到 Cloudflare 转成文字，转完不保存']);
  expect(grade.instead(2, 3)).toBe('这里没有难度 2，放的是难度 3');
});
it('清除学习记录：没登录的不提云端，登录着的说清云端的还在', () => {
  const { about, signed } = settings.clearing; for (const x of [about, signed]) for (const w of ['单词、句子', '变形练习', '练习时间', '收藏', '收听记录', '图鉴', '文桑', '搜索历史', '设置', '已下载的对话还在']) expect(x).toContain(w);
  expect(about).not.toMatch(/云端|登录|课程/); expect(signed).toMatch(/退出登录.*云端的还在/);
});
it('恢复备份：合起来的说不会丢，换掉的说找不回来，两边不写混', () => {
  const [kept, gone] = settings.restoring.about('昨天').replace('这份是昨天存的。', '').split('合在一起。');
  expect(kept).toContain('不会丢'); for (const w of ['单词、句子和变形练习的进度', '练习时间', '图鉴']) { expect(kept).toContain(w); expect(gone).not.toContain(w); }
  for (const w of ['对话的进度', '收听记录', '你的句子', '收藏', '设置']) { expect(gone).toContain(w); expect(kept).not.toContain(w); }
  expect(gone).toContain('找不回来'); expect(settings.restoring.about(null)).not.toContain('这份');
});
it('今天的里头，几个是他自己的句子：全是的，不写「其中」', () => {
  expect([due.own.today(5, 15), due.own.today(5, 5)]).toEqual(['其中 5 个来自「你的句子」', '都来自「你的句子」']); expect(due.own.today(1, 2)).toContain(due.own.title);
});
it('口语的五档：两头都说到，跟听对话的不是一套', () => { for (const n of [1, 2, 3, 4, 5] as const) { expect(speak.levels.reply.steps[n]).toMatch(/对方.*你/); expect(speak.levels.reply.steps[n]).not.toBe(grade.steps[n]); } });
it('怎么算已掌握：凭什么说会了、什么时候掉回来，跟裁决 142 对得上；想得久的不打回去，不能写', () => {
  const { about } = progress; for (const w of ['三天', '换着问法', '三个星期', '说对过一次', '答错', '蒙对', common.names.known, common.names.learning]) expect(about).toContain(w); expect(about).not.toMatch(/想了|不顺/); expect(about.length).toBeLessThan(70);
  expect([quiz.told.long(8), quiz.told.slowed, quiz.told.guessed]).toEqual(['因为想了 8 秒以上', '因为慢放过', '蒙对的，不算答对']); expect(quiz.told.guessed.startsWith(quiz.guess)).toBe(true); expect(sentences.quiet).toContain(common.names.known);
});
it('答对了可是想得久的，已掌握的还是已掌握：大字不说他不熟', () => { expect(quiz.shaky).toBe(quiz.over.shaky); expect(quiz.shaky).not.toContain('熟'); expect(vocab.done.wait(4)).toBe('今天学的新词，还有 4 个没做完题'); });
it('几个单词、几个句子：是 0 的那样不写', () => {
  expect([due.title(12, 5), due.title(12, 0), due.title(0, 5)]).toEqual(['今天要复习 12 个单词、5 个句子', '今天要复习 12 个单词', '今天要复习 5 个句子']);
  expect([vocab.entry(10, 23), vocab.entry(0, 23), vocab.entry(0, 0)]).toEqual(['新词 10 个，复习 23 个', '复习 23 个', '今天学完了']);
  expect([sentences.entry(5, 0), sentences.entry(0, 0)]).toEqual(['新句子 5 个', '今天学完了']);
  expect(progress.today.words(10, 0)).toBe('新学 10 个');
  expect([0, 5, 60, 1439].map(cloud.ago)).toEqual(['刚刚', '5 分钟前', '1 小时前', '23 小时前']);
});
