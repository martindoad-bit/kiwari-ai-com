import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import type { Topic } from '../src/course';
// @ts-expect-error 工具是 mjs，没有类型
import { align, audioOf, build, clipFor, justTopics, load, parse } from './build-course.mjs';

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
it('「听差别」先用自己配的那条，没有才用对话里的；别处照旧先用对话里的', () => {
  type Say = { ja: string; recording?: string }; type Made = { need: { ja: string; kana: string; file: string }[]; bodies: { id: string; hear: { say: Say; vs: Say }[]; ex: Say[]; say: Say[] }[][] };
  // 1-01 第 2 题的两句，对话里都有现成的；给后一句另配一条
  const ja = 'お願いします。', own = audioOf(ja), run = (has: string[], also: { ja: string }[] = []): Made => build({ ...data, cast: { also }, has: (f: string) => has.includes(f) });
  const pair = (m: Made) => m.bodies.flat().find((l) => l.id === '1-01')!.hear[1], listed = (m: Made) => m.need.filter((n) => n.ja === ja);
  const none = run([]), mine = run([own], [{ ja }]), talk = pair(none).vs.recording;
  expect(pair(none).vs.ja).toBe(ja); expect(talk).toBeTruthy(); expect(talk).not.toBe(own);
  expect(pair(mine).vs.recording).toBe(own); expect(pair(mine).say.recording).toBe(pair(none).say.recording);
  // 全配齐了：听差别两句都用自己的，别处对话里有的还是对话里的
  const all = build({ ...data, has: () => true }) as Made, rest = (m: Made) => m.bodies.flat().flatMap((l) => [...l.ex, ...l.say]);
  for (const l of all.bodies.flat()) for (const h of l.hear) for (const x of [h.say, h.vs]) expect(x.recording, `${l.id} ${x.ja}`).toBe(audioOf(x.ja));
  const before = rest(none), after = rest(all); expect(before.some((x) => x.recording)).toBe(true);
  before.forEach((x, i) => { if (x.recording) expect(after[i].recording, x.ja).toBe(x.recording); });
  // 单子：录音那边说了要另配的才列，配好就不列；没说的，对话里有就不用配
  expect(listed(none)).toEqual([]); expect(listed(mine)).toEqual([]);
  expect(listed(run([], [{ ja }]))).toMatchObject([{ ja, kana: 'おねがいします。', file: own }]); expect(pair(run([], [{ ja }])).vs.recording).toBe(talk);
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
it('例句可以只换中文：日文、录音、出处还是对话里那一句的', () => {
  const ref = '7.1-03/0', run = (ex: unknown) => build({ ...data, src: { ...data.src, words: { ...data.src.words, 乗る: { ex } } } }).course.words['乗る'].ex;
  const plain = run(ref), mine = run({ at: ref, zh: '我要上车！' });
  expect(plain.recording).toBeTruthy(); expect(mine).toEqual({ ...plain, zh: '我要上车！' });
  expect(build({ ...data, src: { ...data.src, words: { ...data.src.words, 乗る: { ex: { at: '9.9-99/0', zh: '没有' } } } } }).bad.join()).toMatch(/乗る 例句没有这一句 9\.9-99\/0/);
  // 同一句日文在不同的词下面，中文写得一样
  const zh = new Map<string, string>(), two: string[] = [];
  for (const [id, w] of Object.entries(made.course.words) as [string, { ex: { ja: string; zh: string } }][]) { const was = zh.get(w.ex.ja); if (was && was !== w.ex.zh) two.push(`${id} ${w.ex.ja} ${was}／${w.ex.zh}`); zh.set(w.ex.ja, w.ex.zh); }
  expect(two).toEqual([]);
});
it('话题的反问句带上了，没写的就没有；没有录音的也列进单子', () => {
  type T = { id: string; back?: { ja: string; zh: string; kana: string; recording?: string } }; const topics = made.topics as T[], files = new Set(made.need.map((n: { file: string }) => n.file));
  for (const t of data.topics as T[]) { const x = topics.find((y) => y.id === t.id)!; if (!t.back) { expect('back' in x, t.id).toBe(false); continue; } expect(x.back!.zh).toBe(t.back.zh); expect(x.back!.recording || files.has(audioOf(x.back!.ja)), t.id).toBeTruthy(); }
  expect(topics.filter((t) => !t.back).map((t) => t.id)).toEqual(['unwell', 'invite']);
});
it('话题：每一轮、连起来的那段、难度都写出来了；老页面还在用的 asks、model 就是每一轮的提示和示范', () => {
  const topics = made.topics as Topic[]; expect(topics).toHaveLength(30); expect(topics.map((t) => t.lv)).toEqual([...topics.map((t) => t.lv)].sort());
  for (const t of topics) {
    expect(t.turns.length, t.id).toBeGreaterThanOrEqual(2); expect(t.whole.length, t.id).toBeGreaterThanOrEqual(3); expect(t.asks, t.id).toEqual(t.turns.map((r) => r.tip)); expect(t.model, t.id).toEqual(t.turns.map((r) => r.me));
    for (const x of [...t.turns.flatMap((r) => [r.them, r.me, ...r.alt]), ...t.whole]) { expect(x.zh, x.ja).toBeTruthy(); expect(x.kana, x.ja).toMatch(/^[ぁ-ゖー、。？]+$/); }
  }
});
it('话题的录音：对方和自己在单子里分开写，对话里现成的不算配好，免得一个人说着说着换了声音', () => {
  const run = (has: string[]) => build({ ...justTopics(data), has: (f: string) => has.includes(f) }) as { need: { ja: string; who: string; file: string }[]; topics: Topic[] };
  const none = run([]), who = new Map(none.need.map((n) => [n.ja, n.who])), t = none.topics[0], talk = none.topics.flatMap((x) => x.turns.flatMap((r) => [r.me, ...r.alt])).filter((x) => x.recording);
  expect(who.get(t.turns[0].them.ja)).toBe(`${t.id}/them`); expect(who.get(t.turns[0].me.ja)).toBe(t.id); expect(who.get(t.whole[0].ja)).toBe(t.id);
  expect(talk.length).toBeGreaterThan(0); for (const x of talk) expect(who.has(x.ja), x.ja).toBe(true);
  const own = run([audioOf(talk[0].ja)]); expect(own.need.some((n) => n.ja === talk[0].ja)).toBe(false); expect(own.topics.flatMap((x) => x.turns.flatMap((r) => [r.me, ...r.alt])).find((x) => x.ja === talk[0].ja)!.recording).toBe(audioOf(talk[0].ja));
});
it('--topics 只写话题那一份，跟全生成的一字不差', () => {
  const out = mkdtempSync(path.join(tmpdir(), 'topics-')); try {
    execFileSync(process.execPath, [path.join(import.meta.dirname, 'build-course.mjs'), '--topics', '--out', out]);
    expect(readdirSync(out)).toEqual(['topics.json']); expect(JSON.parse(readFileSync(path.join(out, 'topics.json'), 'utf8'))).toEqual(JSON.parse(JSON.stringify(made.topics)));
  } finally { rmSync(out, { recursive: true, force: true }); }
}, 30_000);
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
it('目录里也带着学完去听哪段，跟正文里的一样；没有的不写', () => {
  type L = { id: string; clip?: string }; const head = made.course.head.lessons as L[], body = made.bodies.flat() as L[];
  expect(head.map((l) => [l.id, l.clip])).toEqual(body.map((l) => [l.id, l.clip])); expect(head.some((l) => l.clip)).toBe(true);
  const none = build({ ...data, lessons: data.lessons.map((l: L) => (l.id === '1-01' ? { ...l, clip: '' } : l)) }).course.head.lessons as L[]; expect('clip' in none[0]).toBe(false); expect(none[1].clip).toBe(head[1].clip);
});
it('学完去听的那段：稿里写了用稿里的，写空的就是没有，不给报警、救护车的', () => {
  expect(clipFor({ id: '1-01', words: [], clip: '1.1-01' }, [])).toBe('1.1-01');
  expect(clipFor({ id: '1-01', words: [], clip: '' }, [])).toBeUndefined();
  for (const l of data.lessons) expect(clipFor(l, data.units, data.says) ?? '', l.id).not.toMatch(/^8\.|^6\.10-/);
});
