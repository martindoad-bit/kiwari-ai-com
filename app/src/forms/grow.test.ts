import { describe, expect, it } from 'vitest';
import { bookOf } from './book';
import { boxOf, data, empty, hit } from './forms.fixture';
import { canSay, formRow, formRows, formsLine, hitsOf, stateOf, type State } from './grow';
import type { FormTry } from '../store/forms';

const mu = bookOf(data).row.get('読む/te')!, of = (tries: Record<string, FormTry[]>, day = 9): State => stateOf(hitsOf(boxOf(tries), mu, day));
describe('一条规则熟没熟（裁决 146）', () => {
  it('最近五回都对，而且不在同一天；几个词合在一起算', () => {
    expect(of({})).toBe('new'); expect(of({ '読む/te': [hit(1), hit(1), hit(1)], '飲む/te': [hit(2)] })).toBe('on'); expect(of({ '読む/te': [hit(1), hit(1), hit(1)], '飲む/te': [hit(2), hit(2)] })).toBe('done');
    expect(of({ '読む/te': [hit(2), hit(2), hit(2)], '飲む/te': [hit(2), hit(2), hit(2)] })).toBe('on');
  });
  it('照记的时刻排先后：同一天先错后对，错的在前；跨三天连对六回，就是熟了', () => {
    const t = (day: number, n: number, ok = true) => hit(day, ok, 'tail', day * 86400 + n);
    expect(of({ '読む/te': [t(1, 1, false), t(1, 2), t(1, 3)], '飲む/te': [t(2, 1), t(2, 2)], '遊ぶ/te': [t(3, 1)] })).toBe('done'); expect(of({ '読む/te': [t(1, 1), t(1, 2), t(1, 3)], '飲む/te': [t(2, 2), t(2, 3)], '遊ぶ/te': [t(2, 9, false)] })).toBe('on');
    expect(of({ '読む/te': [t(1, 1, false), ...[2, 3, 4, 5, 6].map((n) => t(1, n))] })).toBe('on');
  });
  it('没有时刻的老记录照原来的办法；同一天里老的在前，新的在后', () => { const t = (n: number, ok = true) => hit(2, ok, 'tail', 2 * 86400 + n); expect(of({ '読む/te': [hit(1), hit(2, false)], '飲む/te': [t(1), t(2), t(3), t(4), t(5)] })).toBe('on'); expect(of({ '読む/te': [hit(1), hit(2, false)], '飲む/te': [t(1), t(2), t(3), t(4)], '遊ぶ/te': [hit(3)] })).toBe('done'); expect(of({ '読む/te': [hit(1), hit(2), t(1, false)], '飲む/te': [t(2), t(3)] })).toBe('on'); });
  it('熟了的，今天一口气又对了六回，还是熟的', () => { expect(of({ '読む/te': [hit(1), hit(1), hit(1), hit(2), hit(2)], '飲む/te': Array(6).fill(hit(9)) })).toBe('done'); });
  it('答错就不算，往后五回都对才又熟；同一天补对了的，还是错过', () => {
    const was = { '読む/te': [hit(1), hit(1), hit(1), hit(2), hit(2)] }; expect(of({ ...was, '遊ぶ/te': [hit(3, false)] })).toBe('on'); expect(of({ ...was, '遊ぶ/te': [hit(3, false), hit(3), hit(3), hit(3), hit(3), hit(3)] })).toBe('on');
    expect(of({ ...was, '遊ぶ/te': [hit(3, false), hit(4), hit(4), hit(4), hit(5), hit(5)] })).toBe('done');
  });
  it('放进句子不算，对错都不算；一口气说是他自己判的：说对不算数，说错算错', () => {
    const five = [hit(1), hit(1), hit(1), hit(2), hit(2)]; expect(of({ '読む/te': five.map((h) => ({ ...h, k: 'line' as const })) })).toBe('new'); expect(of({ '読む/te': [hit(1), hit(1), hit(2), hit(2), hit(2, true, 'line')] })).toBe('on'); expect(of({ '読む/te': [...five, hit(3, false, 'line')] })).toBe('done');
    expect(of({ '読む/te': [hit(1, true, 'say'), hit(1), hit(1), hit(2), hit(2)] })).toBe('on'); expect(of({ '読む/te': [hit(1), hit(1), hit(1), hit(2), hit(2), hit(3, false, 'say')] })).toBe('on');
  });
  it('拿掉了的词、别的形、写坏了的、手机调快记成以后的，都不数', () => { expect(of({ '沈む/te': [hit(1)], '読む/ta': [hit(1)], 読む: [hit(1)], '/te': [hit(1)], '飲む/te': [hit(300, false)] })).toBe('new'); });
});
describe('一种形', () => {
  it('没练过、在练、熟了；几条里熟了几条', () => {
    const five = [hit(1), hit(1), hit(1), hit(2), hit(2)], keys = ['買う', '読む', '書く', '泳ぐ', '話す', '行く', '食べる', 'する'];
    expect(formRow(data, empty, 'te', 9)).toMatchObject({ id: 'te', state: 'new', done: 0, all: 9, use: 'new' }); expect(formRow(data, boxOf({ '読む/te': five }), 'te', 9)).toMatchObject({ state: 'on', done: 1, use: 'new' });
    const all = Object.fromEntries(keys.map((k) => [`${k}/te`, five])); expect(formRow(data, boxOf(all), 'te', 9)).toMatchObject({ state: 'on', done: 8, all: 9, use: 'new' });
    const said = five.map((h) => ({ ...h, k: 'line' as const })); expect(formRow(data, boxOf({ ...all, '待つ/te': said }), 'te', 9)).toMatchObject({ state: 'done', done: 9, all: 9, use: 'done' }); expect(formRow(data, empty, '没有', 9)).toBeNull();
  });
  it('用对：不分哪条规则，合在一起看；标准一样；选错了，规则照样熟', () => {
    const l = (day: number, ok = true) => hit(day, ok, 'line'), use = (t: Record<string, FormTry[]>) => formRow(data, boxOf(t), 'te', 9)!.use;
    expect(use({ '読む/te': [l(1), l(2)], '待つ/te': [l(1), l(2)], '行く/te': [l(2)] })).toBe('done'); expect(use({ '読む/te': [l(1), l(2)], '待つ/te': [l(1), l(2)] })).toBe('on'); expect(use({ '読む/te': [l(2), l(2), l(2), l(2), l(2)] })).toBe('on'); expect(use({ '読む/te': [l(1), l(1), l(1), l(2), l(2), l(3, false)] })).toBe('on'); expect(use({ '読む/te': [hit(1)], '読む/ta': [l(1)] })).toBe('new');
  });
  it('只有掺进来的、错点成的句子：不算练过这种形；看过讲解的算', () => { const t = { '読む/te': [hit(1, false, 'line')] }; expect(formRow(data, boxOf(t), 'te', 9)).toMatchObject({ state: 'new', use: 'on' }); expect(formsLine(boxOf(t))).toBeNull(); expect(formRow(data, boxOf(t, { te: 1 }), 'te', 9)).toMatchObject({ state: 'on' }); expect(formsLine(boxOf(t, { te: 1 }))).toBe('te'); });
  it('没有句子的（分三类），用对是 null，也不算一条', () => { expect(formRow(data, empty, 'type', 9)).toMatchObject({ use: null, all: 5 }); });
  it('首页：照学的先后，动词、形容词分开', () => { expect(formRows(data, empty, 'verb', 9).map((f) => f.id).join(' ')).toBe('type masu te ta nai dic can yo ba do pass make'); expect(formRows(data, empty, 'adj', 9).map((f) => f.all)).toEqual([4, 4, 4, 4, 3]); });
});
describe('现在学到哪种形：不用等 forms.json', () => {
  const box = (...keys: string[]) => boxOf(Object.fromEntries(keys.map((k) => { const [w, d] = k.split(' '); return [w, [hit(Number(d))]]; })));
  it('没练过是 null；只看过讲解、只自己说过，不算', () => { expect(formsLine(empty)).toBeNull(); expect(formsLine(boxOf({ '読む/te': [hit(1, true, 'say')] }, { te: 1 }))).toBeNull(); });
  it('接着练过来的最后一种，不因为今天掺了哪几种就跳来跳去', () => { const had = ['読む/type 1', '読む/masu 2', '読む/te 3', '読む/ta 4']; expect(formsLine(box(...had))).toBe('ta'); expect(formsLine(box(...had, '飲む/masu 9'))).toBe('ta'); expect(formsLine(box(...had, '読む/pass 9'))).toBe('ta'); });
  it('只练过て形的，是て形；拿掉了的词也算练过', () => { expect(formsLine(box('読む/te 3'))).toBe('te'); expect(formsLine(box('沈む/te 3', '読む/masu 2'))).toBe('te'); });
  it('动词、形容词：不写就是最近练的', () => { const b = box('読む/type 1', '高い/a-nai 2'); expect([formsLine(b), formsLine(b, 'verb'), formsLine(b, 'adj')]).toEqual(['a-nai', 'type', 'a-nai']); });
});
it('一口气说：基本五种都练过才出', () => { const four = { '読む/masu': [hit(1)], '読む/te': [hit(1)], '読む/ta': [hit(1)], '読む/nai': [hit(1)] }; expect(canSay(boxOf(four))).toBe(false); expect(canSay(boxOf({ ...four, '読む/dic': [hit(1)] }))).toBe(true); });
