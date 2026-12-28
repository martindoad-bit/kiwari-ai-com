import { expect, it } from 'vitest';
// @ts-expect-error 工具是 mjs，没有类型
import { align, audioOf, build, clipFor, load, parse } from './build-course.mjs';

const data = load(), made = build(data);

it('带标记的一句拆成日文、假名、标了读音的写法', () => {
  expect(parse('{昨日|きのう}、 {映画|えいが}を {見|み}ました。')).toEqual({ ja: '昨日、映画を見ました。', kana: 'きのう、えいがをみました。', ruby: '{昨日|きのう}、\u200b{映画|えいが}を\u200b{見|み}ました。' });
  expect(parse('カードで。')).toEqual({ ja: 'カードで。', kana: 'かーどで。' });
});
it('标记不对的拆不开：漏标、括号不配对、读音不是假名', () => {
  for (const x of ['昨日', '3{時|じ}', '{昨日|きのう', '{昨日}', '{昨日|昨日}', ' あ', 'あ  い', '']) expect(() => parse(x), x).toThrow();
});
it('词典里的词照读音对出标记', () => {
  expect(align('書く', 'かく')).toBe('{書|か}く');
  expect(align('買い物', 'かいもの')).toBe('{買|か}い{物|もの}');
  expect(align('QRコード', 'きゅーあーるこーど')).toBe('{QR|きゅーあーる}コード');
  expect(align('書く', 'よむ')).toBeNull();
});
it('录音的文件名照约好的算法来，同形不同音的词不撞', () => {
  expect(audioOf('書く')).toMatch(/^items\/([0-9a-f]{2})\/\1[0-9a-f]{14}\.mp3$/);
  const files = build(data).need.map((n: { file: string }) => n.file); expect(new Set(files).size).toBe(files.length);
  const { words } = made.course; expect(words['入れる'].kana).toBe('いれる'); expect(words['入れる（はいれる）']).toMatchObject({ ja: '入れる', kana: 'はいれる' });
  expect(audioOf('入れる')).not.toBe(audioOf('入れる（はいれる）'));
});
it('1500 词都写得出来，例句是对话里的就跟那一句一字不差', () => {
  expect(made.bad).toEqual([]);
  const words = Object.values(made.course.words) as { layer: number; g: number; ear?: true; ex: { ja: string; clip?: string; line?: number; recording?: string } }[];
  expect([1, 2].map((n) => words.filter((w) => w.layer === n).length)).toEqual([500, 1000]);
  // 只要求听得出：第 ③ 组和第二层
  expect(words.every((w) => Boolean(w.ear) === (w.layer === 2 || w.g === 3))).toBe(true);
  const line = new Map(data.units.flatMap((u: { clips: { id: string; use: string; lines: { ja: string }[] }[] }) => u.clips.flatMap((c) => c.lines.map((l, i) => [`${c.id}/${i}`, { ja: l.ja, use: c.use }] as const))) as [string, { ja: string; use: string }][]);
  const from = words.filter((w) => w.ex.clip); expect(from.length).toBeGreaterThan(800);
  for (const w of from) { const l = line.get(`${w.ex.clip}/${w.ex.line}`)!; expect(l.ja).toBe(w.ex.ja); expect(l.use, `${w.ex.clip} 是自测用的，不拿来当例句`).not.toBe('exam'); expect(w.ex.recording).toBeTruthy(); }
});
it('正文还空着的小节、话题先跳过，目录里也不列；--all 才全列', () => {
  const ids = made.bodies.flat().map((l: { id: string }) => l.id); expect(ids).toContain('1-01');
  expect(made.course.head.lessons.map((l: { id: string }) => l.id)).toEqual(ids);
  expect(made.course.head.topics.map((t: { id: string }) => t.id)).toEqual(made.topics.map((t: { id: string }) => t.id));
  expect(build(data, true).course.head.lessons).toHaveLength(data.lessons.length);
});
it('每一节学完去听哪段都是人挑的：编号写在稿里，第 1、2 组只用前两档难度', () => {
  const lv = new Map<string, number>(data.units.flatMap((u: { clips: { id: string; lv: number }[] }) => u.clips.map((c) => [c.id, c.lv] as const)));
  for (const l of data.lessons as { id: string; clip?: string }[]) { expect(l.clip, `${l.id} 没写`).toBeDefined(); if (l.clip) expect(lv.get(l.clip), `${l.id} ${l.clip}`).toBeLessThanOrEqual(/^[12]/.test(l.id) ? 2 : 3); }
});
it('学完去听的那段：稿里写了用稿里的，写空的就是没有，不给报警、救护车的', () => {
  expect(clipFor({ id: '1-01', words: [], clip: '1.1-01' }, [])).toBe('1.1-01');
  expect(clipFor({ id: '1-01', words: [], clip: '' }, [])).toBeUndefined();
  for (const l of data.lessons) expect(clipFor(l, data.units, data.says) ?? '', l.id).not.toMatch(/^8\.|^6\.10-/);
});
