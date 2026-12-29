import fs from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import { getClip, getUnit, UNITS } from '../content';
import { addNote, dayNo, toggleLater } from '../engine';
import { lineNote, wordNote } from '../notes';
import { wonIn } from '../pages/known-in';
import { addBare } from '../pages/ReviewOwn';
import { homeOf } from '../play/list';
import { emptyLearn, fixLearn } from '../store/shape';
import type { Learn, Line, Note } from '../types';
import { openOf, topicOf } from './cards';
import { howOf, unitIn } from './group';
import { answer, askKey, keysOf, knowsLine, lineKey, lost, mute, replyKey, reviewed, turnKey } from './index';
import { heapsIn, itemsIn } from './list';
import { isEasy, isPhrase } from './small';

beforeAll(() => { vi.stubGlobal('fetch', async (url: string) => { const p = `site/content/${/([^/]+\.json)/.exec(url)![1]}`; return { ok: fs.existsSync(p), json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) }; }); });

const DAY = 86400000, NOW = 1_767_000_000_000, note = (id: string, clip: string, line: number, x: Partial<Note> = {}): Omit<Note, 'at' | 'again'> => ({ id, kind: 'line', ja: id, zh: '', from: { clip, line, ja: id, zh: '', recording: '' }, ...x });
it('本子里只有收藏的和没过的：练对了的不摆，记录还在，照样到日子来；不再复习的，收藏的还在，没听懂的不列', () => {
  let l = addNote(emptyLearn(), note('l:1.1-01/0', '1.1-01', 0), NOW); l = addNote(l, note('w:袋', '1.1-01', 0, { kind: 'word' }), NOW + 1); l = addNote(l, note('o:1', '', 0, { own: true, place: 5 }), NOW + 2); l = toggleLater(l, '2.1-01', NOW + 3);
  l = answer(answer(l, askKey('1.1-Q1'), { ok: true, how: 'pick', v: 0, pace: 'normal' }, NOW), askKey('1.1-Q2'), { ok: true, how: 'pick', v: 0, pace: 'normal' }, NOW); l = lost(l, '2.1-02', 1, NOW + 9);
  const rows = (x = l) => itemsIn(x).map((y) => [y.line ?? y.key, y.kept, y.missed]); expect(rows()).toEqual([['n:o:1', true, undefined], ['n:w:袋', true, undefined], ['n:l:1.1-01/0', true, undefined], ['c:2.1-01', true, undefined], ['2.1-02/1', false, 'ear']]); expect(keysOf(l)).toContain('q:1.1-Q2');
  // 换一天听懂了：那天还摆着，小签换成「听懂了」；再过一天就不摆了
  const own = answer(l, 'm:2.1-02/1', { ok: true, how: 'self', kind: 'hear', pace: 'normal' }, NOW + DAY), tags = (d: number) => itemsIn(own, NOW + d * DAY).flatMap((x) => (x.line ? [[x.line, x.missed, x.mended]] : [])); expect([tags(1), tags(2)]).toEqual([[['2.1-02/1', 'ear', true]], []]);
  l = mute(mute(l, 'n:w:袋', NOW), 'm:2.1-02/1', NOW); const xs = itemsIn(l); expect(xs.find((x) => x.key === 'n:w:袋')?.off).toBe(true); expect(xs.some((x) => x.key[0] === 'm')).toBe(false);
  expect(heapsIn(xs, 'line').map((h) => [h.scene, h.unit, h.items.map((x) => x.key)])).toEqual([[5, null, ['n:o:1']], [1, '1.1', ['n:l:1.1-01/0']]]); expect([heapsIn(xs, 'word')[0].scene, heapsIn(xs, 'word')[0].unit, heapsIn(xs, 'word')[0].items[0].unit]).toEqual([1, null, '1.1']); expect(heapsIn(xs, 'talk')[0].scene).toBe(2);
});
it('没过的一句一行，排在最前；就是他收藏的那句，还是一行；标题写他听到它的那个地方', () => {
  let l = addNote(emptyLearn(), note('l:9.1-01/0', '9.1-01', 0), NOW + 50); l = lost(l, '1.1-01', 0, NOW); l = lost(l, '1.1-03', 0, NOW + DAY); const pick = { how: 'pick' as const, pace: 'normal' as const };
  l = answer(l, askKey('1.1-Q1'), { ...pick, ok: false, kind: 'yes', v: 5 }, NOW + DAY); expect(heapsIn(itemsIn(l), 'line').map((h) => [h.unit, h.items.map((x) => [x.line, x.missed])])).toEqual([['1.1', [['1.1-03/0', 'ear'], ['1.1-Q1/5', 'wrong'], ['1.1-01/0', 'ear']]], ['9.1', [[undefined, undefined]]]]);
  const own = lost(l, '9.1-01', 0, NOW + 2 * DAY), xs = itemsIn(own).filter((x) => x.unit === '9.1'); expect(xs.map((x) => [x.kept, x.missed, x.line])).toEqual([[true, 'ear', undefined]]);
  // 同一问在便利店也有人问，他是在别处没听懂的：写别处
  const far = lost(emptyLearn(), '4.3-19', 6, NOW), k = askKey('1.1-Q4'); expect(Object.keys(far.cards)).toEqual([k]); expect([itemsIn(far)[0].unit, unitIn(far, k), heapsIn(itemsIn(far), 'line')[0].scene]).toEqual(['4.3', '4.3', 4]);
});
it('东西不多的都开着；收得多的，最近的三件事开着，别的照目录排，只有名字；默认走的那段对话不列', () => {
  let l = emptyLearn(); ['5.3', '2.2', '9.1', '1.4', '4.2', '2.1'].forEach((u, i) => { l = addNote(l, note(`l:${u}-01/0`, `${u}-01`, 0), NOW + i); }); expect(heapsIn(itemsIn(l), 'line').every((h) => h.open)).toBe(true);
  for (let i = 0; i < 30; i++) l = addNote(l, note(`l:2.1-0${1 + (i % 9)}/${i}`, `2.1-0${1 + (i % 9)}`, i + 1), NOW + 9); l = answer(l, 'c:1.1-02', { ok: true, how: 'self', kind: 'talk', pace: 'normal' }, NOW);
  expect(heapsIn(itemsIn(l), 'line').map((h) => [h.unit, h.open])).toEqual([['2.1', true], ['4.2', true], ['1.4', true], ['2.2', false], ['5.3', false], ['9.1', false]]); expect(heapsIn(itemsIn(l), 'talk')).toEqual([]);
});
it('「换你说」里选错的一句：写「没答对」，不写「没说出来」；后来三句里选对了，写「答对了」，自己说出来了，写「说出来了」；自己真没说出来的，才写「没说出来」', () => {
  const k = turnKey('1.1-01', 1), say = (ok: boolean, how: 'pick' | 'self') => ({ ok, how, kind: 'say' as const, ja: '大丈夫です。', pace: 'normal' as const }), tag = (x: Learn, d: number) => itemsIn(x, NOW + d * DAY).map((y) => [y.line, y.missed, !!y.mended]);
  const no = answer(emptyLearn(), k, say(false, 'pick'), NOW); expect(tag(no, 0)).toEqual([['1.1-01/1', 'wrong', false]]); expect(howOf(no, k)).toBe('say');
  expect(tag(answer(no, k, say(true, 'pick'), NOW + DAY), 1)).toEqual([['1.1-01/1', 'wrong', true]]); expect(tag(answer(no, k, say(true, 'self'), NOW + DAY), 1)).toEqual([['1.1-01/1', 'say', true]]);
  // 没过的当天又对了，也一样；同一天先选对、又说出来了，算说出来了；再选错，回到「没答对」
  expect(tag(answer(no, k, say(true, 'pick'), NOW), 0)).toEqual([['1.1-01/1', 'wrong', true]]); expect(tag(answer(no, k, say(true, 'self'), NOW), 0)).toEqual([['1.1-01/1', 'say', true]]);
  for (const d of [0, 1]) for (const hows of [['pick', 'self'], ['self', 'pick']] as const) expect(tag(hows.reduce((x, h) => answer(x, k, say(true, h), NOW + d * DAY), no), d), `${d} ${hows}`).toEqual([['1.1-01/1', 'say', true]]);
  expect(tag(answer(answer(no, k, say(true, 'self'), NOW), k, say(false, 'pick'), NOW), 0)).toEqual([['1.1-01/1', 'wrong', false]]);
  expect(tag(answer(no, k, say(false, 'self'), NOW + DAY), 1)).toEqual([['1.1-01/1', 'say', false]]);
  // 跟「你要怎么说」里一字不差的是同一句：一起排日子，本子里一行
  const both = answer(no, 'm:1.1-Q1/r/0', say(false, 'self'), NOW + DAY); expect(itemsIn(both, NOW + DAY)).toHaveLength(1); expect(both.cards[k].due).toBe(both.cards['m:1.1-Q1/r/0'].due);
});
it('只写了中文的：归在自己加的那堆，在；「不再复习」的记号丢了（从旧版的记录搬过来的），也不拿来考、不连着放', () => {
  const l = addBare(addNote(emptyLearn(), note('o:1', '', 0, { own: true }), NOW), '能不能便宜一点', NOW + 1), [k] = Object.keys(l.cards).filter((x) => x.startsWith('n:z:')), { off, ...card } = l.cards[k], bad = { ...l, cards: { ...l.cards, [k]: card } }; expect(off).toBeTruthy();
  for (const x of [l, bad]) {
    expect(heapsIn(itemsIn(x), 'line').map((h) => [h.scene, h.unit, h.items.map((y) => [y.key, y.off, y.missed])])).toEqual([[null, null, [[k, true, undefined], ['n:o:1', false, undefined]]]]);
    expect(keysOf(x)).toEqual(['n:o:1']);
  }
});

/* ---------- 没懂过的一句，到哪去了 ---------- */
const on = (d: number) => NOW + d * DAY, pace = 'normal' as const;
it('没懂过的一句，只有两个去处：答对了同一问的别的说法，它还在本子里；它自己过了、这一问开了花、换着说法两天没再错，离开本子的同时就在「会了的」里', async () => {
  const k = askKey('1.1-Q1'), pick = (v: number, ok: boolean, kind: 'intent' | 'yes' = 'yes') => ({ ok, how: 'pick' as const, kind, v, pace }), rows = (l: Learn) => itemsIn(l).map((x) => x.line), won = (l: Learn) => wonIn(l).map((x) => [x.at, x.how, x.day - dayNo(NOW)]);
  const l = answer(lost(emptyLearn(), '1.1-03', 0, NOW), k, pick(5, true), NOW); expect([rows(l), won(l)]).toEqual([['1.1-03/0'], []]); expect(itemsIn(l)[0]).toMatchObject({ missed: 'ear' }); expect(itemsIn(l)[0].mended).toBeUndefined();
  // 第二天又答对了别的说法，还在；它自己听懂了，拿走，进「会了的」
  const next = answer(l, k, pick(6, true), on(1)); expect([rows(next), won(next)]).toEqual([['1.1-03/0'], []]); const own = answer(next, k, { ok: true, how: 'self', kind: 'hear', at: '1.1-03/0', pace }, on(4)); expect([rows(own), won(own)]).toEqual([[], [['1.1-03/0', 'ear', 4]]]);
  // 别处拿走的也一样：两天没再错；开了花
  const two = answer(next, k, pick(4, true), on(4)); expect([rows(two), won(two)]).toEqual([[], [['1.1-03/0', 'ear', 4]]]); const bloomed = { ...next, blooms: { '1.1-Q1': dayNo(on(3)) } }; expect([rows(bloomed), won(bloomed)]).toEqual([[], [['1.1-03/0', 'ear', 3]]]);
  // 当天就是这一句又对了：还在本子里，小签换掉；没答对的，后来写「答对了」
  const same = answer(lost(emptyLearn(), '1.1-03', 0, NOW), k, { ok: true, how: 'self', kind: 'hear', at: '1.1-03/0', pace }, NOW); expect(itemsIn(same)[0]).toMatchObject({ line: '1.1-03/0', mended: true }); const wrong = answer(answer(emptyLearn(), k, pick(4, false), NOW), k, pick(4, true), on(1)); expect(won(wrong)).toEqual([['1.1-Q1/4', 'wrong', 1]]);
  // 练得再多，早先没懂的那句也不会因为记录太长丢了
  let many = lost(emptyLearn(), '1.1-03', 0, NOW); for (let i = 0; i < 90; i++) many = answer(many, k, pick(4 + (i % 3), i % 2 === 0), on(1 + Math.floor(i / 3))); expect(many.cards[k].tried.length).toBeLessThan(50); expect(rows(many)).toContain('1.1-03/0');
  // 自己点「不再复习」的，不摆了
  expect(rows(mute(l, k, NOW))).toEqual([]);
});
it('词按了「不认识」，后来在一句话里听懂了、认识了，小签照最后一回', () => {
  const key = 'n:w:袋', word = (ok: boolean) => ({ ok, how: 'self' as const, kind: 'word' as const, pace }), hear = { ok: true, how: 'self' as const, kind: 'hear' as const, pace }, tag = (l: Learn) => { const x = itemsIn(l).find((y) => y.key === key)!; return [x.missed, !!x.mended]; };
  const no = answer(addNote(emptyLearn(), note('w:袋', '1.1-01', 0, { kind: 'word' }), NOW), key, word(false), on(1)); expect(tag(no)).toEqual(['word', false]);
  for (const yes of [word(true), hear]) { expect(tag(answer(no, key, yes, on(1)))).toEqual(['word', true]); const later = answer(no, key, yes, on(2)); expect(tag(later)).toEqual([undefined, false]); expect(openOf(later, key)).toEqual([]); }
});
it('选对不等于说得出口：没说出来的那句，选对多少天都还是「没说出来」，自己说出来了才拿走；不开花；「换你说」照样认选对过', () => {
  const key = lineKey('1.4-say', 0), ja = '返品できますか。', say = (l: Learn, ok: boolean, how: 'pick' | 'self', d: number) => answer(l, key, { ok, how, kind: 'say', ja, pace }, on(d)), tag = (l: Learn, d: number) => itemsIn(l, on(d)).map((x) => [x.missed, !!x.mended]);
  let l = say(emptyLearn(), false, 'self', 0); l = say(l, true, 'pick', 0); expect(tag(l, 0)).toEqual([['say', false]]); for (const d of [1, 4, 11, 32]) { l = say(l, true, 'pick', d); expect(tag(l, d), String(d)).toEqual([['say', false]]); } expect(wonIn(l)).toEqual([]);
  expect(tag(say(l, false, 'pick', 33), 33)).toEqual([['say', false]]); const own = say(l, true, 'self', 92); expect(tag(own, 92)).toEqual([['say', true]]); expect(tag(own, 93)).toEqual([]);
  // 只是选错过的，选对了就算
  const w = say(emptyLearn(), false, 'pick', 0); expect(tag(w, 0)).toEqual([['wrong', false]]); expect(tag(say(w, true, 'pick', 1), 1)).toEqual([['wrong', true]]);
  const q = askKey('1.1-Q1'); expect([1, 4, 11, 32].reduce((s, d) => answer(s, q, { ok: true, how: 'pick', kind: 'say', v: 1, pace }, on(d)), emptyLearn()).blooms).toEqual({});
});
it('一字不差的几句算同一句：在「怎么答」里没说出来，收藏的那句说出来了，也算；日子一起排', async () => {
  const u = await getUnit('1.1'), k = lineKey('1.1-Q3/r', u.asks.find((a) => a.id === '1.1-Q3')!.replies.findIndex((p) => p.ja === '現金で。')), c = u.clips.flatMap((x) => x.lines.map((y, n) => ({ x, y, n }))).find(({ y }) => y.isMe && y.ja === '現金で。')!, say = { how: 'self' as const, kind: 'say' as const, pace, ja: '現金で。' };
  let l = answer(emptyLearn(), k, { ...say, ok: false }, NOW); l = addNote(l, lineNote(c.x.id, c.n, c.y), NOW); const n = `n:l:${c.x.id}/${c.n}`; expect(topicOf(l, n)).toBe(topicOf(l, k)); expect(itemsIn(l)).toHaveLength(1);
  l = answer(l, n, { ...say, ok: true }, on(1)); expect(openOf(l, k)).toEqual([]); expect([l.cards[k].due, l.cards[k].step]).toEqual([l.cards[n].due, l.cards[n].step]);
  // 听没听懂，跟会不会说，还是两样
  const both = lost(answer(emptyLearn(), k, { ...say, ok: true }, NOW), c.x.id, c.n, NOW, c.y); expect([howOf(both, k), howOf(both, lineKey(c.x.id, c.n))]).toEqual(['say', 'ear']);
});
it('长对话（1.L1、1.L51）里的句子跟短的一样：没听懂的、收藏的、没说出来的进得了本子，认得出是哪件事；听懂了就进「会了的」', async () => {
  const at = async (id: string, f: (l: Line) => boolean) => { const c = (await getClip(id))!, i = c.lines.findIndex(f); expect(i, id).toBeGreaterThanOrEqual(0); return { id, i, l: c.lines[i], unit: homeOf(id), scene: UNITS[homeOf(id)].scene }; };
  for (const id of ['1.L1', '1.L51', '7.L53']) {
    const x = await at(id, (l) => !l.isMe && !l.q && !isPhrase(l.ja)), l = lost(emptyLearn(), id, x.i, NOW, x.l), k = lineKey(id, x.i); expect(Object.keys(l.cards)).toEqual([k]); expect(itemsIn(l, NOW).map((y) => [y.line, y.unit, y.scene, y.missed]), id).toEqual([[`${id}/${x.i}`, x.unit, x.scene, 'ear']]);
    const after = reviewed(l, { id: `l:${id}/${x.i}`, k: 'mean' }, 3, on(1)); expect(itemsIn(after, on(2))).toEqual([]); expect(wonIn(after).map((w) => w.at)).toEqual([`${id}/${x.i}`]);
    // 收藏的一句、一个词：归到那件事，不归「手动添加」
    const w = x.l.w!.at(-1)!, kept = addNote(addNote(emptyLearn(), lineNote(id, x.i, x.l), NOW), wordNote(id, x.i, x.l, w[2], { read: null, zh: '' } as never), NOW); expect(itemsIn(kept, NOW).map((y) => [y.unit, y.scene]), id).toEqual([[x.unit, x.scene], [x.unit, x.scene]]);
    const m = await at(id, (y) => y.isMe && !isEasy(y.ja)), said = answer(emptyLearn(), turnKey(id, m.i), { ok: false, how: 'self', kind: 'say', ja: m.l.ja, pace }, NOW); expect(itemsIn(said, NOW).map((y) => [y.unit, y.missed]), id).toEqual([[m.unit, 'say']]);
  }
  // 对得上某一问的：记在那一问上，写的还是长对话那件事。撤了的当没有；整段收藏的只写地方
  const q = await at('1.L1', (l) => !l.isMe && typeof l.q === 'string'), l = lost(emptyLearn(), q.id, q.i, NOW, q.l); expect(Object.keys(l.cards)).toEqual([askKey(q.l.q as string)]); expect(itemsIn(l, NOW).map((y) => [y.unit, y.scene])).toEqual([[q.unit, q.scene]]);
  expect(itemsIn(lost(emptyLearn(), '1.L99', 1, NOW), NOW)).toEqual([]); expect(itemsIn(toggleLater(emptyLearn(), '1.L51', NOW), NOW).map((y) => [y.unit, y.scene, y.tab])).toEqual([[null, 1, 'talk']]);
});
it('用一个月：没懂过的每一句，不在本子里，就在「会了的」里，一句都不丢', async () => {
  let n = 11; const rnd = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }, owed = new Set<string>(), units = await Promise.all(['1.1', '2.1', '5.2', '4.3'].map(getUnit)); let l = emptyLearn();
  for (let d = 0; d < 30; d++) {
    const u = units[d % 4], now = on(d);
    for (const c of [u.clips[d % u.clips.length], u.clips[(d * 3 + 1) % u.clips.length]]) for (const [i, y] of c.lines.entries()) if (!y.isMe && rnd() < 0.15) { l = lost(l, c.id, i, now, y); owed.add(`${c.id}/${i}`); }
    for (const at of [...owed]) if (rnd() < 0.2) l = reviewed(l, { id: `l:${at}`, k: rnd() < 0.5 ? 'mean' : 'gap' }, rnd() < 0.7 ? 3 : 1, now);
    for (const a of u.asks) if (rnd() < 0.5) { const v = Math.floor(rnd() * a.variants.length), ok = rnd() < 0.8; l = answer(l, askKey(a.id), { ok, how: 'pick', kind: rnd() < 0.5 ? 'intent' : 'reply', v, pace }, now); if (!ok) owed.add(`${a.id}/${v}`); }
    l = fixLearn(JSON.parse(JSON.stringify(l))); const here = new Set([...itemsIn(l, now).map((x) => x.line), ...wonIn(l).map((x) => x.at)]); expect([...owed].filter((x) => !here.has(x)), `第 ${d} 天`).toEqual([]);
  }
  expect(owed.size).toBeGreaterThan(40); expect(Object.keys(l.blooms).length).toBeGreaterThan(0);
});
it('「换你说」：以前哪天选对过、说出来过，这次盖住；今天才选对的、只选错过的，还是三句里选', () => {
  const k = turnKey('1.1-01', 1), say = (ok: boolean, how: 'pick' | 'self' = 'pick') => ({ ok, how, kind: 'say' as const, ja: '大丈夫です。', pace }); expect(k).toBe(lineKey('1.1-01', 1)); const yes = answer(emptyLearn(), k, say(true), NOW), knows = (l: Learn, d: number, clip = '1.1-01', line = 1, ja?: string) => knowsLine(l, clip, line, on(d), ja);
  expect([knows(emptyLearn(), 0), knows(yes, 0), knows(yes, 1), knows(yes, 9)]).toEqual([false, false, true, true]); expect(knows(answer(emptyLearn(), k, say(false), NOW), 1)).toBe(false); expect(knows(answer(emptyLearn(), k, say(true, 'self'), NOW), 1)).toBe(true);
  // 一字不差的别处那句：给了日文就认得
  expect(knows(yes, 1, '1.1-03', 1, '大丈夫です')).toBe(true); expect(knows(yes, 1, '1.1-03', 1, '現金で。')).toBe(false); expect(knows(answer(emptyLearn(), replyKey('1.1-Q1', 0), say(true, 'self'), NOW), 1, '1.1-01', 1, '大丈夫です。')).toBe(true);
  // 听懂了，不等于说得出
  expect(knows(answer(emptyLearn(), k, { ok: true, how: 'self', kind: 'hear', ja: '大丈夫です。', pace }, NOW), 1)).toBe(false);
  // 收藏过、说出来过的那句也算
  const n: Omit<Note, 'at' | 'again'> = { id: 'l:1.1-01/1', kind: 'line', ja: '大丈夫です。', zh: '', from: { clip: '1.1-01', line: 1, ja: '大丈夫です。', zh: '', recording: '' } }; expect(knows(answer(addNote(emptyLearn(), n, NOW), 'n:l:1.1-01/1', { ok: true, how: 'self', kind: 'say', pace }, on(1)), 2, '1.1-01', 1, '大丈夫です。')).toBe(true);
});
