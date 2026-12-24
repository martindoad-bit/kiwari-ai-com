import { describe, expect, it } from 'vitest';
import { addNote, dayNo, dropNote, editNote } from '../engine';
import { getLearn, update } from '../store';
import { emptyLearn } from '../store/shape';
import type { Learn, Note } from '../types';
import { dropPack, inOrder, lineNote, lineOfNote, notesIn, packOf, pagesOf, savePack, type Page } from '../notes';
import { csvOf, dayLabel, findNotes, hintOf, madeId, pickNotes, placesOf, soundsOf, sourceOf, textOf, undrop } from './book-kit';

const NOW = new Date(2026, 11, 24, 21).getTime(), DAY = 86400000;
const note = (id: string, clip: string, line: number, at: number, x: Partial<Note> = {}): Note => ({ id, kind: 'word', ja: id.slice(2), zh: '', from: { clip, line, ja: '原句', zh: '', recording: 'a.mp3' }, at, again: 0, ...x });
const own = (id: string, at: number, x: Partial<Note> = {}): Note => ({ id, kind: 'say', ja: 'やばい', zh: '糟了', own: true, from: { clip: '', line: 0, ja: '', zh: '', recording: '' }, at, again: 0, ...x });

describe('手帐', () => {
  it('哪天：早上 4 点换天，7 天以前写日期，跨年写年份', () => {
    const t = dayNo(NOW);
    expect([0, 1, 2, 3, 7, 8].map((n) => dayLabel(t - n, t))).toEqual(['今天', '昨天', '前天', '3 天前', '7 天前', '12 月 16 日']);
    expect(dayLabel(dayNo(new Date(2026, 11, 24, 2).getTime()), t)).toBe('昨天');
    expect(dayLabel(dayNo(new Date(2025, 10, 3, 12).getTime()), t)).toBe('2025 年 11 月 3 日');
  });
  const xs = [note('w:a', '5.3-01', 6, NOW), note('w:b', '5.3-01', 2, NOW - 1000), note('w:c', '1.1-01', 0, NOW - 500), own('o:1', NOW - 200), note('w:d', '5.3-01', 1, NOW - DAY), own('o:2', NOW - DAY), note('l:e', '5.3-02', 0, 0), own('o:3', NOW - 100)];
  const look = (ps: Page[]) => ps.map((p) => [p.where, p.parts.map((x) => `${x.key}:${x.notes.map((n) => n.id).join()}`)]);
  it('最近记的在前：一天一页；同一天从同一段记的放一起，照对话里的先后；没留日子的在最后', () => {
    expect(look(pagesOf(xs)).map((x) => x[1])).toEqual([['5.3-01:w:b,w:a', 'out:o:3,o:1', '1.1-01:w:c'], ['5.3-01:w:d', 'out:o:2'], ['5.3-02:l:e']]);
    expect(pagesOf(xs).at(-1)!.day).toBe(0);
    expect(inOrder(xs).map((n) => n.id).join()).toBe('w:b,w:a,o:3,o:1,w:c,w:d,o:2,l:e');
  });
  it('按地方：照目录的先后，外面听来的在后面，撤掉的地方也不丢', () => {
    expect(look(pagesOf([...xs, note('w:x', '99.9-01', 0, NOW)], 'place'))).toEqual([[1, ['1.1-01:w:c']], [5, ['5.3-01:w:d,w:b,w:a', '5.3-02:l:e']], ['out', ['out:o:3,o:1,o:2']], [null, ['99.9-:w:x']]]);
    expect(placesOf(xs)).toEqual([{ where: 5, n: 4 }, { where: 1, n: 1 }, { where: 'out', n: 3 }]);
    expect(pickNotes(xs, 'word', 5).map((n) => n.id).join()).toBe('w:a,w:b,w:d,l:e'); expect(pickNotes(xs, 'say', 'out')).toHaveLength(3); expect(pickNotes(xs, 'all', undefined)).toBe(xs);
  });
  it('从对话、长对话、问法、题里记的，都知道回哪去', () => {
    const at = (clip: string) => sourceOf({ clip, line: 2 });
    expect(at('5.3-01')).toMatchObject({ to: '/play/5.3-01/2', clip: true, scene: '看病' });
    expect(at('5.L1')).toMatchObject({ to: '/play/5.L1/2', clip: true, scene: '看病' });
    expect(at('1.1-Q1')).toMatchObject({ to: '/unit/1.1/phrases?at=1.1-Q1%2F2', clip: false, scene: '买东西' });
    expect(at('1.1-T3').to).toBe('/unit/1.1/test?at=T3');
    expect(at('0.3-001').to).toBe('/unit/0.3/bank?at=001');
    expect(at('9.99-01')).toMatchObject({ name: '', to: null });
  });
  it('找：日文、读音、中文、备注、在哪儿都行，片假名平假名不分，几个词要都有', () => {
    const xs = [note('w:飲み込む', '5.3-01', 2, NOW, { read: 'のみこむ', zh: '咽下去', mine: '牙医也问过' }), note('g:toku', '1.1-01', 0, NOW, { kind: 'say', ja: '〜といて', zh: '先……好放着' }), own('o:1', NOW, { where: '站台广播' })];
    const ids = (q: string) => findNotes(xs, q).map((n) => n.id).join();
    for (const q of ['ノミコ', '咽', '牙医', '看病', '诊所']) expect(ids(q)).toBe('w:飲み込む');
    expect(ids('〜といて')).toBe('g:toku'); expect(ids('诊所 といて')).toBe(''); expect(ids(' ')).toBe('w:飲み込む,g:toku,o:1'); expect(ids('广播')).toBe('o:1'); expect(ids('外面')).toBe('o:1');
  });
  it('自己加的归到一个地方：按地方看、数数都算在那里，没归的还是「外面听来的」', () => {
    const ys = [...xs, own('o:4', NOW, { place: 5 }), own('s:x', NOW, { place: 0 }), own('s:y', NOW)];
    expect(placesOf(ys)).toEqual([{ where: 5, n: 5 }, { where: 1, n: 1 }, { where: 0, n: 1 }, { where: 'out', n: 3 }, { where: 'how', n: 1 }]);
    expect(pickNotes(ys, 'say', 5).map((n) => n.id)).toEqual(['o:4']); expect(findNotes(ys, '诊所 やばい').map((n) => n.id)).toEqual(['o:4']);
    expect(look(pagesOf(ys, 'place')).find((x) => x[0] === 5)![1]).toContain('5:o:4');
  });
  it('盖住日文时的说明：分得清两种说法；写着答案的地方盖掉，盖不干净的不写', () => {
    const tip = (why: string | undefined, ja = '熱があります', base?: string) => hintOf({ why, ja, ...(base ? { base } : {}) });
    expect([tip('前台问症状，说短一点'), tip('跟医生从头说\n\n问过文桑：熱が……')]).toEqual(['前台问症状，说短一点', '跟医生从头说']);
    expect(tip('对方弄错了，「いえ」后面直接说对的那个')).toBe('对方弄错了，「…」后面直接说对的那个'); expect(tip('改札就是检票口', '改札')).toBe('「…」就是检票口');
    expect([tip('便利店会问。袋に入れる＝装袋。', '袋'), tip('长'.repeat(90)), tip(undefined)]).toEqual(['', '', '']);
  });
  it('送去播放页：没再挑过的写短的；挑过的一条一条写，照眼前的先后', () => {
    expect(madeId(xs, { kind: 'all', at: undefined, all: true })).toBe('book'); expect(madeId(xs, { kind: 'say', at: undefined, all: true })).toBe('book/say'); expect(madeId(xs, { kind: 'all', at: 5, all: true })).toBe('book/scene/5');
    expect(madeId(xs, { kind: 'all', at: undefined, pack: 'p:1', all: true })).toBe('book/pack/p%3A1'); expect(madeId(xs.slice(0, 1), { kind: 'word', at: undefined, pack: 'p:1', all: true })).toBe('book/ids/w%3Aa');
    expect(madeId([note('l:5.3-01/2', '5.3-01', 2, NOW), own('o:1', NOW), note('s:a,b', '1.1-01', 0, NOW)], { kind: 'line', at: 5, all: true })).toBe('book/ids/l%3A5.3-01%2F2,o%3A1,s%3Aa%2Cb');
  });
  it('放几句：同一句只算一遍；没有录音的，手机有日语声音才算', () => {
    const ys = [...xs, note('w:z', '1.1-02', 0, NOW, { from: { clip: '1.1-02', line: 0, ja: '', zh: '', recording: 'b.mp3' } }), own('o:9', NOW, { ja: 'まじ' })];
    expect([soundsOf(ys, true), soundsOf(ys, false)]).toEqual([{ lines: 4, mute: 2 }, { lines: 2, mute: 2 }]);
    // 有录音的放原句；没有的放这一条本身，手机照读音念
    expect(lineOfNote(ys[0])).toMatchObject({ ja: '原句', recording: 'a.mp3', isMe: false, note: 'w:a' });
    expect(lineOfNote(own('s:要る', NOW, { ja: '要る', read: 'いる', ruby: '{要|い}る' }))).toMatchObject({ ja: '要る', kana: 'いる', ruby: '{要|い}る', recording: '', isMe: true, note: 's:要る' });
  });
  it('从手帐送去放的一句，再点「记下来」不会多出一条；删掉了还能原样放回来', () => {
    const mine = own('o:7', NOW, { kind: 'line', ja: 'お待たせしました', where: '邮局', place: 11 }); update((l) => ({ ...l, book: [mine, note('w:q', '1.1-Q1', 3, NOW)] }));
    const [a, b] = getLearn().book.map(lineOfNote);
    expect(lineNote('book/ids/o%3A7', 0, a)).toEqual(mine);
    update((l) => dropNote(l, 'o:7', NOW)); expect(lineNote('book/ids/o%3A7', 0, a)).toEqual(mine);
    // 记的是问法里的一个词：整句算那句问法的，不算那个词的
    expect(lineNote('book', 1, b)).toMatchObject({ id: 'l:1.1-Q1/3', kind: 'line', ja: '原句', from: { clip: '1.1-Q1', line: 3 } });
  });
  it('自己凑的一组：存、改、拆；拿掉的一条放回来，还在组里', () => {
    let l: Learn = { ...emptyLearn(), book: [note('w:a', '5.3-01', 1, NOW), own('o:1', NOW)] };
    const p = { id: 'p:1', name: '明天看病', notes: ['o:1', 'w:a', 'w:没有'], at: 1 };
    l = savePack(savePack(l, p), { ...p, id: 'p:2', name: '上班', at: 2 }); expect(l.packs.map((x) => x.name)).toEqual(['上班', '明天看病']);
    expect(notesIn(l, p).map((n) => n.id)).toEqual(['w:a', 'o:1']);
    const less = dropNote(l, 'o:1', NOW); expect(notesIn(less, packOf(less, 'p:1')!).map((n) => n.id)).toEqual(['w:a']); expect(notesIn(undrop(less, l.book[1], NOW), p)).toHaveLength(2);
    l = savePack(l, { ...p, name: '看牙' }); expect(l.packs.map((x) => x.name)).toEqual(['上班', '看牙']);
    l = dropPack(l, 'p:1'); expect(l.packs.map((x) => x.id)).toEqual(['p:2']); expect(l.book).toHaveLength(2);
  });
  it('复制：一条一行，句子不再写一遍原句，备注里的换行去掉，AI 写的带着', () => {
    const xs = [note('w:薬', '5.3-01', 9, NOW, { read: 'くすり', zh: '药', mine: '第一行\n第二行' }), note('l:x', '5.3-01', 1, NOW, { kind: 'line', ja: 'はい。', read: 'はい。', zh: '好。' }), own('o:1', NOW, { where: '站台', ai: true })];
    expect(textOf(xs)).toBe('薬（くすり）　药　原句：原句　备注：第一行 第二行\nはい。　好。\nやばい　糟了　听到的地方：站台　AI 写的');
  });
  it('Anki 的文件：开头几行、BOM、逗号引号换行、「#」开头、尖括号', () => {
    const s = csvOf([note('w:薬', '5.3-01', 9, NOW, { read: 'くすり', zh: '药, "吃的"', why: '第一行\n第二行' }), own('o:1', NOW, { ja: '#1 <b>', zh: '' })]), rows = s.split('\n');
    expect(s.startsWith('\ufeff#separator:Comma\n#html:true\n#tags column:8\n#deck:波波岛手帐\n#日文,背面,读音,中文,说明,原句,地方,标签\n')).toBe(true);
    expect(rows[5]).toBe('薬,"くすり<br>药, ""吃的""<br>第一行<br>第二行<br>原句：原句",くすり,"药, ""吃的""",第一行<br>第二行,原句,诊所,诊所 词');
    expect(rows[6]).toBe('"#1 &lt;b&gt;",,,,,,外面听来的,外面听来的 说法'); expect(rows).toHaveLength(8);
  });
  it('拿掉再放回来：日子、备注、又听到几次、今天记了几条都跟原来一样', () => {
    const base = addNote(addNote(emptyLearn(), note('w:a', '5.3-01', 1, 0), NOW - DAY), note('w:b', '5.3-01', 2, 0), NOW), l = editNote(editNote(base, 'w:a', { again: 3, mine: '备注' }), 'w:b', { again: 1 });
    for (const id of ['w:a', 'w:b']) { const n = l.book.find((x) => x.id === id)!, back = undrop(dropNote(l, id, NOW + 5), n, NOW + 9); expect(back).toEqual(l); expect(undrop(back, n, NOW)).toBe(back); }
  });
});
