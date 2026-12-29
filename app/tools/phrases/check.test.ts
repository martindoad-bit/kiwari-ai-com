import { expect, it } from 'vitest';
// @ts-expect-error 工具是 mjs，没有类型
import { build, load, parse, slice } from '../build-phrases.mjs';
// @ts-expect-error 工具是 mjs，没有类型
import { check, quiz } from './check.mjs';

interface Draft { id: string; side: string; at: string; where: string; zh: string; not: string[]; gap: string[]; blocks: string; back?: { ok: string; ng: string[] } }
const data = load();
/** 改一份稿的副本再查 */
const after = (id: string, f: (l: Draft) => void) => { const groups = structuredClone(data.groups) as { lines: Draft[] }[]; f(groups.flatMap((g) => g.lines).find((l) => l.id === id)!); return (check({ ...data, groups }) as { bad: string[] }).bad.join('\n'); };

it('现在的稿没有错，两边各 100 句', () => {
  expect(check(data).bad).toEqual([]);
  const { data: d } = build(data), lines = Object.values(d.lines) as { side: string }[];
  expect(lines.filter((l) => l.side === 'them')).toHaveLength(100); expect(lines.filter((l) => l.side === 'me')).toHaveLength(100);
});
it('日文、读音、录音照原句，一个字不改', () => {
  const { data: d } = build(data);
  for (const x of (data.groups as { lines: Draft[] }[]).flatMap((g) => g.lines)) {
    const l = d.lines[`s:${x.id}`], from = data.at.get(x.at);
    expect([l.ja, l.ruby, l.kana, l.recording]).toEqual([from.ja, from.ruby, from.kana, from.recording]);
    expect(l.blocks.join('')).toBe(l.ja); expect(l.gap.opts[0]).toBe(l.gap.ja); expect(l.gap.opts).toHaveLength(4);
  }
});
it('查得出：编号重了、自测的对话、没有录音的句子、同一句用了两回、说话的人写反了', () => {
  expect(after('1-02', (l) => { l.id = '1-01'; })).toMatch(/编号重了/);
  expect(after('1-01', (l) => { l.at = '99.1-Q1/0'; })).toMatch(/没有这一句/);
  expect(after('8-09', (l) => { l.at = '1.5-say/0'; })).toMatch(/没有录音/);
  expect(after('1-02', (l) => { l.at = '0.1-Q1/r1'; })).toMatch(/跟 1-01 是同一句/);
  expect(after('2-01', (l) => { l.side = 'me'; })).toMatch(/side 写反了/);
});
it('查得出：看标点、看长短就猜得到，中文一样，场合里有日文', () => {
  expect(after('2-01', (l) => { l.not[0] = '您要筷子。'; })).toMatch(/标点跟对的不一样/);
  expect(after('2-01', (l) => { l.not[0] = '您要不要一次性的筷子和勺子？'; })).toMatch(/长短差太多/);
  expect(after('2-02', (l) => { l.zh = '您要袋子吗？'; })).toMatch(/中文跟 2-01 一样/);
  expect(after('2-01', (l) => { l.where = '店员说「袋は」。'; })).toMatch(/里有日文/);
});
it('查得出：挖空读音一样、拆块拼不回去、他说的写了该怎么回', () => {
  expect(after('10-06', (l) => { l.gap[1] = '{良|い}い'; })).toMatch(/读音一样/);
  expect(after('10-06', (l) => { l.gap[1] = '良い'; })).toMatch(/读音没标好/);
  expect(after('9-10', (l) => { l.gap[0] = '左'; })).toMatch(/切在读音中间/);
  expect(after('2-01', (l) => { l.blocks = '袋は|ですか？|ご利用'; })).toMatch(/拼不回原句/);
  expect(after('1-01', (l) => { l.back = { ok: '1.1-Q1/r0', ng: ['1.1-Q1/r1', '1.1-Q1/r2'] }; })).toMatch(/不写该怎么回/);
});
it('盲做的三种题分开出，不露别的题的答案；共用场合和选项的几句，不听最多蒙对一句', () => {
  const { lines } = build(data).data as { lines: Record<string, { ja: string; zh: string; side: string }> };
  const sheet = (kind: string) => quiz(lines, kind) as { id: string; text: string; opts: string[] }[];
  expect(sheet('意思')).toHaveLength(100); expect(sheet('挖空')).toHaveLength(200);
  for (const q of sheet('意思')) expect(q.text + q.opts.join('')).not.toMatch(/[ぁ-ゖァ-ヶ]/);
  for (const q of sheet('回法')) expect(q.text).not.toMatch(/[ぁ-ゖァ-ヶ]/);
  for (const q of sheet('挖空')) { expect(q.text).toContain('＿＿'); expect(q.text).not.toContain(lines[`s:${q.id}`].zh); }
  expect(check(data).top.意思).toBeLessThanOrEqual(55);
});
it('取一截带着读音', () => {
  const l = { ja: '3番の通路', ruby: '{3番|さんばん}の​{通路|つうろ}' };
  expect(slice(l, 'の通路')).toEqual({ ja: 'の通路', kana: 'のつうろ', marked: 'の{通路|つうろ}' });
  expect(parse('お{箸|はし}')).toEqual({ ja: 'お箸', kana: 'おはし', marked: 'お{箸|はし}' });
});
