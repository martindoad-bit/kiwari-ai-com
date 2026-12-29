import fs from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import leads from '../data/leads.json';
import { YES } from '../data/quiz';
import { getClip, getUnit, LONGS, UNITS } from '../content';
import { askSaid, review as words } from '../copy';
import { addNote, dayNo, toggleLater } from '../engine';
import { emptyLearn } from '../store/shape';
import type { Learn, Note } from '../types';
import { LOOSE } from '../steps/clash';
import { kindsLeft, kindsOf } from '../steps/kinds';
import { also, apart } from '../steps/walk';
import { answer, askKey, clipKey, lineKey, lost, noteKey, put, replyKey, turnKey } from './index';
import { homeUnit } from './group';
import { homeOf } from '../play/list';
import { SOLE } from './sole';
import { formsOf, lineOf, nearby, priceIn, show, voiceAt, wayFor, type Shown } from './show';

beforeAll(() => { vi.stubGlobal('fetch', async (url: string) => { const p = `site/content/${/([^/]+\.json)/.exec(url)![1]}`; return { ok: fs.existsSync(p), json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) }; }); });
const DAY = 86400000, NOW = new Date(2026, 0, 5, 20).getTime(), on = (d: number) => NOW + d * DAY, say = { ok: true, how: 'self' as const, pace: 'normal' as const }, pick = (v = 0) => ({ ...say, how: 'pick' as const, v }), hear = { ...say, kind: 'hear' as const };
const note = (id: string, kind: Note['kind'], ja: string, clip = '', line = 0, x: Partial<Note> = {}): Omit<Note, 'at' | 'again'> => ({ id, kind, ja, zh: '中', from: { clip, line, ja, zh: '中', recording: clip ? 'a.mp3' : '' }, ...x });
const as = <H extends Shown['how']>(x: Shown | null, how: H) => { expect(x?.how).toBe(how); return x as Extract<Shown, { how: H }>; };
/** 收藏对话里的一句 */
const kept = async (clip: string, line: number, l = emptyLearn()) => { const x = (await getUnit(clip.split('-')[0])).clips.find((c) => c.id === clip)!.lines[line]; return addNote(l, note(`l:${clip}/${line}`, 'line', x.ja, clip, line, { from: { clip, line, ja: x.ja, zh: x.zh, recording: x.recording } }), NOW); };

describe('一张卡怎么来', () => {
  it('对方说的：头一次放原来那句，选对方在说什么；第二次换个说法，换着考；再往后更绕', async () => {
    const k = noteKey('l:1.1-01/0'); let l = await kept('1.1-01', 0); const ask = (await getUnit('1.1')).asks[0], a = as(await show(k, {}, l), 'pick'); expect([a.kind, a.opts.length, a.opts.filter((o) => o.right).map((o) => o.text)]).toEqual(['intent', 3, [askSaid(ask.intent)]]);
    expect([a.said.ja, a.same, a.reply?.ja, a.scene, a.unit, a.to]).toEqual(['いらっしゃいませー。袋ご利用ですかー？', true, '大丈夫です。', 1, '1.1', { clip: '1.1-01', line: 0 }]);
    l = answer(l, k, { ...pick(), kind: 'intent', v: a.v, at: lineOf(a) }, on(1)); const b = as(await show(k, {}, l), 'pick'); expect(b.same).toBe(false); expect(b.yes).toBeDefined();
    // 头一次见过原来那句了，这回就换着考：你不要袋子，答はい还是いえ
    expect([b.kind, b.opts.map((o) => o.text).sort()]).toEqual(['yes', ['いえ', 'はい'].sort()]); expect(YES[ask.id].map((x) => x[0])).toContain(b.q); expect(ask.variants[b.v!].lv).toBe(1);
    // 每次都是没听过的说法；到了第三关给更绕的
    l = answer(l, k, pick(b.v), on(4)); const c = as(await show(k, {}, l), 'pick'); expect(c.v).not.toBe(b.v); expect(ask.variants[c.v!].lv).toBe(3);
  });
  it('一组里没过又回来的：换个说法；放过的不再放，实在没有别的了，才还是它', async () => {
    const k = askKey('1.1-Q1'); let l = [0, 1, 4, 11].reduce((s, d) => answer(s, k, pick(d), on(d)), emptyLearn()); l = answer(l, k, { ...pick(5), ok: false }, on(32));
    const vs = (await getUnit('1.1')).asks[0].variants, of = (xs: number[]) => xs.map((v) => vs[v].ja.replace(/[\s\u200b、。？?！!・…ー〜～]/g, '')), x = as(await show(k, { back: true, heard: of([5, 0]) }, l), 'pick'); expect([5, 0]).not.toContain(x.v); expect(x.said.ja).toBe(vs[x.v!].ja);
    const all = of(vs.map((_, i) => i)); expect(await show(k, { back: true, heard: all }, l)).not.toBeNull(); expect(await show(k, { heard: all }, l)).toBeNull();
  });
  it('上次没听懂的是哪一句，下回先还是那一句、那种考法；听懂了，再换说法', async () => {
    const k = askKey('1.1-Q1'), t = { how: 'pick' as const, pace: 'normal' as const }; let l = answer(emptyLearn(), k, { ...t, ok: true, kind: 'intent', v: 0 }, NOW); l = answer(l, k, { ...t, ok: false, kind: 'yes', v: 4 }, on(3)); l = answer(l, k, { ...t, ok: true, kind: 'yes', v: 6 }, on(3));
    const x = as(await show(k, { now: on(4) }, l), 'pick'); expect([x.v, x.kind]).toEqual([4, 'yes']); l = answer(l, k, { ...t, ok: true, kind: 'yes', v: 4 }, on(4)); expect((await show(k, { now: on(7) }, l) as typeof x).v).not.toBe(4);
    // 对话里的那句，换着说法考的时候也一样
    l = lost(l, '1.1-03', 0, on(5)); const y = as(await show(k, { now: on(6) }, l), 'pick'); expect([lineOf(y), y.kind, y.said.ja]).toEqual(['1.1-03/0', 'intent', (await voiceAt('1.1-03/0'))!.p.ja]);
    // 选错了，下回还是它，还是选
    const no = answer(emptyLearn(), k, { ...t, ok: false, kind: 'intent', at: '1.1-03/0' }, on(6)), z = as(await show(k, { now: on(7) }, no), 'pick'); expect([lineOf(z), z.kind]).toEqual(['1.1-03/0', 'intent']);
  });
  it('没听懂的一句：头一次还是那句；以后跟练过的一样', async () => {
    let l = lost(emptyLearn(), '1.1-03', 0, NOW); const k = askKey('1.1-Q1'), a = as(await show(k, {}, l), 'pick'); expect([a.same, a.to]).toEqual([true, { clip: '1.1-03', line: 0 }]);
    l = answer(l, k, hear, on(1)); as(await show(k, {}, l), 'pick');
    // 不属于哪一问的
    expect(as(await show(lineKey('2.1-08', 2), {}, lost(emptyLearn(), '2.1-08', 2, NOW)), 'ear').same).toBe(true);
  });
  it('没说出来的一问：回来就是让他说这一句；说出来一天，下回对方换个问法，他说的还是这一句', async () => {
    const k = replyKey('1.1-Q1', 100), ja = (x: Shown | null) => { const y = as(x, 'say'); return [y.them!.ja, y.said.ja]; }; let l = answer(emptyLearn(), k, { ...say, ok: false, v: 0 }, NOW);
    const first = ja(await show(k, {}, l)); expect(first[1]).toBe('大丈夫です。'); 
    // 连着两回没说出来，对方换个问法；他说的还是这一句
    const two = answer(l, k, { ...say, ok: false }, on(1)), other = ja(await show(k, {}, two)); expect(other[0]).not.toBe(first[0]); expect(other[1]).toBe(first[1]);
    const seen = [first]; for (const d of [2, 5, 12]) { l = answer(l, k, say, on(d)); seen.push(ja(await show(k, {}, l))); } expect(new Set(seen.map(String)).size).toBeGreaterThan(2); expect(new Set(seen.map((x) => x[1]))).toEqual(new Set(['大丈夫です。']));
  });
  it('换问法，不换他说的：配得上这句答法才换；各说各的事只配自己的答法', async () => {
    const f = async (id: string, i: number, v: number) => { const a = (await getUnit(id.split('-')[0])).asks.find((x) => x.id === id)!, r = a.replies[i]; return formsOf(a, { said: { ...r, recording: r.recording! }, them: { ...a.variants[v], recording: a.variants[v].recording! }, v }); };
    for (const [id, i] of [['1.2-Q2', 0], ['1.1-Q1', 0], ['3.6-Q2', 0]] as const) { const xs = await f(id, i, 0); expect(new Set(xs.map((x) => x.said.ja)).size, id).toBe(1); for (const x of xs) if (/筷子/.test(x.said.zh)) expect(x.them!.zh).toMatch(/筷子/); }
    for (const id of Object.keys(UNITS)) for (const a of (await getUnit(id)).asks) if (a.kind) for (const [v, y] of a.variants.entries()) if (!y.off && y.reply?.recording) expect(formsOf(a, { said: { ...y.reply, recording: y.reply.recording }, v }), a.id).toHaveLength(1);
  }, 60000);
  it('他要说的话：对方先问一句；每一条都找得到', async () => {
    const x = as(await show(lineKey('5.3-say', 1), {}, emptyLearn()), 'say'); expect(x.them?.ja).toBe('今日はどうされました？');
    for (const [id, at] of Object.entries(leads as Record<string, string>)) { const y = as(await show(`m:${id}`, {}, emptyLearn()), 'say'); expect(y.them?.recording, `${id} ${at}`).toBeTruthy(); }
  }, 60000);
  it('「怎么答」里的一句，对方先说的只用人看过的：有问法带着它的用那种，没有的看表，表里说接不上的就不放', async () => {
    const them = async (k: string) => as(await show(`m:${k}`, {}, emptyLearn()), 'say').them?.ja, of = async (id: string, v: number) => (await getUnit(id.split('-')[0])).asks.find((a) => a.id === id)!.variants[v].ja;
    expect(await them('2.6-Q3/r/1')).toBe(await of('2.6-Q3', 0)); expect(await them('1.2-Q3/r/2')).toBe(await of('1.2-Q3', 1)); expect(await them('1.1-Q5/r/1')).toBeUndefined();
  });
  it('没听懂，对方换个说法：带着这一问里另一句；说的不是一回事的、只有一种说法的没有', async () => {
    const x = await show(askKey('4.3-Q1'), {}, emptyLearn()) as Extract<Shown, { how: 'pick' | 'ear' }>, vs = (await getUnit('4.3')).asks[0].variants; expect(x.soft!.v).not.toBe(x.v); expect([x.soft!.ja, x.soft!.recording]).toEqual([vs[x.soft!.v].ja, vs[x.soft!.v].recording]);
    const y = await show(askKey('8.3-Q2'), {}, emptyLearn()) as typeof x; expect(y.said.ja).toBeTruthy(); expect(y.soft).toBeUndefined();
  });
  it('一句数字答对过，21 天里不再考那个数；过了还考得到', async () => {
    const id = '10.1-Q5', k = askKey(id), u = await getUnit('10.1'), v = 2; expect(kindsOf(u, id, v)).toContain('number');
    let l = answer(emptyLearn(), k, { ok: true, how: 'pick', kind: 'number', v, pace: 'normal' }, NOW); for (const d of [1, 4, 11, 20]) { const x = await show(k, { now: on(d) }, l) as Extract<Shown, { how: 'pick' }>; expect(x.kind === 'number' && x.v === v).toBe(false); l = answer(l, k, { ok: true, how: 'pick', kind: x.kind, v: x.v, pace: 'normal' }, on(d)); }
    const today = dayNo(on(21)), tried = l.cards[k].tried; expect([kindsLeft(u, id, v, tried, today - 1), kindsLeft(u, id, v, tried, today)].map((ks) => ks.includes('number'))).toEqual([false, true]);
  });
  it('报价钱的：头一次就是那句，三个数里选；第二次起放别处报的价', async () => {
    const k = lineKey('1.1-01', 2); let l = lost(emptyLearn(), '1.1-01', 2, NOW); const own = as(await show(k, { now: on(1) }, l), 'pick'); expect([own.said.ja, own.kind, lineOf(own), new Set(own.opts.map((o) => o.text)).size, own.opts.find((o) => o.right)?.text]).toEqual(['はい、108円でーす。', 'number', '1.1-01/2', 3, words.price.yen(108)]); const seen = new Set<string>(); let at: string | undefined;
    for (const d of [1, 4, 11]) { l = answer(l, k, d > 1 ? { ...pick(), at } : hear, on(d)); const x = as(await show(k, { now: on(d) }, l), 'pick'); at = lineOf(x); seen.add(x.said.ja); expect([x.kind, x.q, new Set(x.opts.map((o) => o.text)).size, x.opts.find((o) => o.right)?.text]).toEqual(['number', words.price.ask, 3, words.price.yen(priceIn(x.said)!)]); } expect(seen.size).toBe(3); expect([...seen]).not.toContain('はい、108円でーす。');
    expect([priceIn({ ja: 'はい、108円でーす。', zh: '好的，108 日元。' }), priceIn({ ja: '袋は1枚5円です。', zh: '袋子一个 5 日元。' })]).toEqual([108, null]);
    for (const n of [5, 100, 108, 2342, 90]) { const xs = nearby(n, 'a'); expect(new Set([n, ...xs]).size, String(n)).toBe(3); for (const x of xs) expect(String(x)).toHaveLength(String(n).length); }
  });
  it('你说的：对方先开口；没有对方的就看场合', async () => {
    const x = as(await show(noteKey('l:1.1-01/1'), {}, await kept('1.1-01', 1)), 'say'); expect([x.said.ja, x.them?.ja, x.clip?.scene]).toEqual(['大丈夫です。', 'いらっしゃいませー。袋ご利用ですかー？', (await getUnit('1.1')).clips.find((c) => c.id === '1.1-01')!.scene]); expect(x.clip?.scene).toBeTruthy();
    const u = await getUnit('1.4'), k = lineKey('1.4-say', 0), y = as(await show(k, {}, answer(emptyLearn(), k, say, NOW)), 'say'); expect(y.said.ja).toBe(u.say[0].ja);
    const r = as(await show(noteKey('l:1.1-Q1/r/0'), {}, addNote(emptyLearn(), note('l:1.1-Q1/r/0', 'line', 'x', '1.1-Q1/r', 0), NOW)), 'say'); expect(r.them).toBeDefined();
  });
  it('词和说法：先是记它的那句，下次换一句有它的，点得亮', async () => {
    const x = (await getUnit('1.1')).clips[0].lines[0]; let l = addNote(emptyLearn(), note('w:袋', 'word', '袋', '1.1-01', 0, { from: { clip: '1.1-01', line: 0, ja: x.ja, zh: x.zh, recording: x.recording } }), NOW); const k = noteKey('w:袋'), a = as(await show(k, {}, l), 'word');
    expect([a.said!.ja, a.on, a.to]).toEqual([x.ja, { s: 10, e: 11 }, { clip: '1.1-01', line: 0 }]); const said = new Set([x.ja]);
    for (const d of [1, 4, 11]) { l = answer(l, k, say, on(d)); const b = as(await show(k, {}, l), 'word'); expect(b.said!.ja.slice(b.on!.s, b.on!.e)).toMatch(/袋/); expect(said.has(b.said!.ja)).toBe(false); said.add(b.said!.ja); }
    // 听过的对话里有，先用那段
    l = { ...l, clips: { '6.7-03': { heard: 1, at: 1 } } }; expect(as(await show(k, { back: true }, { ...l, cards: { [k]: { ...l.cards[k], tried: [] } } }), 'word').to).toMatchObject({ clip: '6.7-03' });
  });
  it('词不问认不认识的时候：听它在的那句，揭开以后亮着它、写着它的意思；没有句子的，听手机念它；这一次也算练过', async () => {
    const x = (await getUnit('1.1')).clips[0].lines[0]; let l = addNote(emptyLearn(), note('w:袋', 'word', '袋', '1.1-01', 0, { from: { clip: '1.1-01', line: 0, ja: x.ja, zh: x.zh, recording: x.recording } }), NOW); const y = as(await show('n:w:袋', { line: true }, l), 'ear'); expect([y.said.ja, y.word?.on, y.word?.face.ja]).toEqual([x.ja, { s: 10, e: 11 }, '袋']);
    l = addNote(l, note('o:2', 'word', 'まじ卍', '', 0, { own: true }), NOW); expect(as(await show('n:o:2', { line: true }, l), 'ear')).toMatchObject({ said: { ja: 'まじ卍', recording: '' }, word: { on: null } });
    l = answer(l, 'n:w:袋', hear, on(1)); expect(l.cards['n:w:袋']).toMatchObject({ step: 1 }); expect(l.cards['n:w:袋'].tried).toHaveLength(1);
  });
  it('自己加的：对话里有这个词的，借那句；没有的，只有这个词；外面听来的一句', async () => {
    let l = addNote(emptyLearn(), note('o:1', 'word', '袋', '', 0, { own: true }), NOW); expect(as(await show('n:o:1', {}, l), 'word').said).not.toBeNull();
    l = addNote(l, note('o:2', 'word', 'まじ卍', '', 0, { own: true }), NOW); expect(as(await show('n:o:2', {}, l), 'word')).toMatchObject({ said: null, to: null });
    l = addNote(l, note('o:3', 'line', 'なにこれ', '', 0, { own: true, place: 5 }), NOW); expect(as(await show('n:o:3', {}, l), 'ear')).toMatchObject({ said: { ja: 'なにこれ', recording: '' }, scene: 5, clip: null });
    l = addNote(l, note('s:これください', 'line', 'これください', '', 0, { own: true }), NOW); as(await show('n:s:これください', {}, l), 'say');
  });
  it('对话：接话走一遍；长的一次走一截，下次走下一截', async () => {
    let l = toggleLater(emptyLearn(), '1.1-01', NOW); const a = as(await show(clipKey('1.1-01'), {}, l), 'talk'); expect(a.turns.filter((t) => t.me !== null)).toHaveLength(2);
    const id = LONGS[0].id, k = clipKey(id); l = toggleLater(l, id, NOW); const x = as(await show(k, {}, l), 'talk'), y = as(await show(k, {}, answer(l, k, say, on(1))), 'talk'); expect(x.clip.id).not.toBe(y.clip.id); expect(x.clip.lines.length).toBeLessThan(20); expect(x.to).toMatchObject({ clip: id, line: 0 });
  });
  it('对话里的每一句：头一次就是它；出得了题的都是选，三个不重样、一个对；没听懂要换过去的那句，三个选项还对得上', async () => {
    let pickN = 0, earN = 0;
    for (const id of Object.keys(UNITS)) for (const c of (await getUnit(id)).clips) for (const [i, y] of c.lines.entries()) {
      const q = [y.q ?? []].flat(); if (y.isMe || q.length !== 1 || !y.recording) continue; const l = lost(emptyLearn(), c.id, i, NOW, y), x = (await show(askKey(q[0]), { now: on(1) }, l)) as Extract<Shown, { how: 'pick' | 'ear' }>, name = `${c.id}/${i}`;
      expect([lineOf(x), x.said.ja], name).toEqual([name, y.ja]); if (x.how === 'ear') { earN++; continue; } pickN++; expect([x.kind, new Set(x.opts.map((o) => o.text)).size, x.opts.filter((o) => o.right).length], name).toEqual(['intent', 3, 1]);
      if (x.soft) for (const o of x.opts) if (o.of) { const u = await getUnit(q[0].split('-')[0]), b = u.asks.find((a) => a.id === o.of); expect(b ? also(u, { ask: q[0], v: x.soft.v }, b) : apart({ ask: q[0], v: x.soft.v }, o.of), `${name} ${x.soft.ja} ${o.text}`).toBe(false); }
    }
    expect(pickN).toBeGreaterThan(earN * 2);
  }, 120000);
  it('收藏的一种问法，头一次也是选', async () => {
    const v = (await getUnit('1.1')).asks[0].variants[4], x = as(await show(noteKey('l:1.1-Q1/4'), {}, addNote(emptyLearn(), note('l:1.1-Q1/4', 'line', v.ja, '1.1-Q1', 4), NOW)), 'pick'); expect([x.said.ja, x.kind, lineOf(x)]).toEqual([v.ja, 'intent', '1.1-Q1/4']);
  });
  it('内容撤了的，跳过去；收藏时存下了原句的，用那句', async () => {
    expect(await show(askKey('1.1-Q99'), {}, put(emptyLearn(), askKey('1.1-Q99'), 'drill', NOW))).toBeNull(); expect(await show('n:没有', {}, emptyLearn())).toBeNull();
    expect(as(await show(noteKey('l:1.1-99/0'), {}, addNote(emptyLearn(), note('l:1.1-99/0', 'line', '古い', '1.1-99', 0), NOW)), 'ear').said).toMatchObject({ ja: '古い', recording: 'a.mp3' });
  });
  it('每一问都出得来：选项不重样，正好一个对，都有录音；能换着考的，三天里一定换过', async () => {
    let n = 0; const sole: string[] = [];
    for (const id of Object.keys(UNITS)) { const u = await getUnit(id); for (const a of u.asks) {
      let l: Learn = emptyLearn(); if (!a.variants.some((_, v) => kindsOf(u, a.id, v).length > 1)) sole.push(a.id);
      const kinds: string[] = [], heard: number[] = [];
      for (let i = 0; i < 4; i++) {
        const x = as(await show(askKey(a.id), { now: on(i) }, l), 'pick'); n++; kinds.push(x.kind); heard.push(x.v!); expect(new Set(x.opts.map((o) => o.text)).size, a.id).toBe(x.kind === 'yes' ? 2 : 3); expect(x.opts.filter((o) => o.right)).toHaveLength(1); expect(x.said.recording).toBeTruthy(); expect(a.variants[x.v!].off).toBeUndefined(); expect(LOOSE.has(`${a.id}/${x.v}`)).toBe(false);
        l = answer(l, askKey(a.id), { ...pick(x.v), kind: x.kind }, on(i));
      }
      expect(kinds[0]).toBe('intent'); if (!process.env.SOLE) expect(!!l.blooms[a.id], a.id).toBe(true); expect(new Set(heard).size, a.id).toBeGreaterThan(Math.min(2, a.variants.filter((v, i) => !v.off && v.recording && !LOOSE.has(`${a.id}/${i}`)).length) - 1);
    } }
    expect(n).toBeGreaterThan(1000);
    // 出题的规矩改了，名单跟着变：SOLE=1 npx vitest run src/review/show.test.ts 会重写 sole.ts
    if (process.env.SOLE) { const p = 'src/review/sole.ts', t = fs.readFileSync(p, 'utf8'), rows = sole.reduce<string[]>((xs, x) => { const last = xs.at(-1); return last === undefined || last.length + x.length > 150 ? [...xs, x] : [...xs.slice(0, -1), `${last} ${x}`]; }, []); fs.writeFileSync(p, `${t.slice(0, t.indexOf('`') + 1)}\n${rows.join('\n')}\n${t.slice(t.lastIndexOf('`'))}`); }
    else expect(sole).toEqual([...SOLE]);
  }, 60000);
  it('「试 5 句」里没过的：题里的那句，带着场合；拿它再练，也出得来', async () => {
    const u = await getUnit('1.1'), k = lineKey(u.tests[2].id, 0); let l = answer(emptyLearn(), k, { ...say, ok: false }, NOW); const x = as(await show(k, {}, l), 'ear');
    expect([x.said.ja, x.place, x.to, x.unit]).toEqual([u.tests[2].listen.ja, u.tests[2].context ?? undefined, '/unit/1.1', '1.1']); l = answer(l, k, say, on(1)); as(await show(k, {}, l), 'ear');
    const b = (await getUnit('0.3')).bank.find((y) => y.mode === '听')!; expect(as(await show(lineKey(b.id, 0), {}, l), 'ear').said.ja).toBe(b.audio);
    for (const id of Object.keys(UNITS)) for (const t of (await getUnit(id)).tests) expect(as(await show(lineKey(t.id, 0), {}, l), 'ear').said.recording, t.id).toBeTruthy();
  });
  it('都听过了，就最久没听的', () => { const v = (lv: 1 | 2 | 3) => ({ lv, ja: 'x', zh: '', kana: '', recording: 'a', reply: null }), ask = { id: 'x', intent: '', replies: [], variants: [v(1), v(2), v(3)] }, c = (vs: number[]) => ({ from: 'drill' as const, at: 0, step: 0, due: 0, tried: vs.map((i) => ({ day: 1, ok: true, how: 'pick' as const, v: i, pace: 'normal' as const })) }); expect([wayFor(ask, undefined), wayFor(ask, c([0])), wayFor(ask, c([1, 0, 2])), wayFor(ask, c([0, 1, 2]), [0])]).toEqual([0, 1, 1, 1]); });
});
it('长对话里每一句都做得出卡：听懂过一回、再来的（报价钱的换别处的价）也一样', async () => {
  for (const h of LONGS) {
    expect([homeUnit(h.id), UNITS[homeUnit(h.id)!].scene], h.id).toEqual([homeOf(h.id), h.scene]); const c = (await getClip(h.id))!;
    for (const [i, y] of c.lines.entries()) {
      const l = y.isMe ? answer(emptyLearn(), turnKey(h.id, i), { ok: true, how: 'self', kind: 'say', ja: y.ja, pace: 'normal' }, NOW) : lost(emptyLearn(), h.id, i, NOW, y), k = Object.keys(l.cards)[0], again = answer(l, k, { ok: true, how: 'self', kind: y.isMe ? 'say' : 'hear', at: `${h.id}/${i}`, pace: 'normal' }, on(1));
      for (const [s, d] of [[l, 1], [again, 8]] as const) { const x = await show(k, { now: on(d) }, s); expect(x, `${h.id}/${i} ${d}`).not.toBeNull(); expect(UNITS[x!.unit!], `${h.id}/${i} ${d}`).toBeTruthy(); }
    }
  }
}, 120000);
