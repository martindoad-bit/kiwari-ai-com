import fs from 'node:fs';
import { expect, it } from 'vitest';
import { wordName } from '../engine/word';
import { pickId, sayNote, wordNote } from '../notes';
import { noteOf, picksOf } from '../study/cut';
import type { Clip, Note, Say, Unit, Word } from '../types';
import { faceOf, pickFor, plainFace, rubyFor, rubyOf, type Dict } from './face';
import { spanIn } from './show';

const read = <T,>(f: string): T => JSON.parse(fs.readFileSync(`site/content/${f}`, 'utf8')) as T;
const says = read<Record<string, Say>>('grammar.json'), words = read<Record<string, Word>>('words.json'), dict: Dict = [words, says], refs = read<Record<string, string[]>>('index.json');
const clips = new Map<string, Clip>([...fs.readdirSync('site/content').filter((f) => /^\d+\.\d+\.json$/.test(f)).flatMap((f) => read<Unit>(f).clips), ...read<Clip[]>('long.json')].map((c) => [c.id, c]));
const kept = (n: Omit<Note, 'at' | 'again'>): Note => ({ ...n, at: 1, again: 0 });
/** 下面那行小的，是说法表、词典里的同一条 */
const rows = new Set([...Object.values(says).map((g) => `${g.ja}/${g.zh}`), ...Object.entries(words).map(([k, w]) => `${wordName(k)}/${w.zh}`)]), root = (of: { ja: string; zh?: string }) => of.zh === undefined || [...rows].some((x) => x.endsWith(`/${of.zh}`) && x.slice(0, -of.zh!.length - 1).replace(/[〜~\s]/g, '').toLowerCase() === of.ja.replace(/[〜~\s]/g, '').toLowerCase());

it('过了三天还（没退）：大字是「3日たっても」，下面一行小的才是「〜ても：就算……也……」', () => {
  const n: Note = { id: 'g:temo', kind: 'say', ja: '3日たっても', base: '〜ても', read: 'みっかたっても', zh: '过了三天还', why: '条件变了', from: { clip: 'x', line: 0, ja: '3日たっても熱が下がらなくて。', zh: '', recording: 'a' }, at: 1, again: 0 }, l = { ja: n.from.ja };
  const on = spanIn(n, l)!; expect(l.ja.slice(on.s, on.e)).toBe('3日たっても'); expect(faceOf(n, l, on, undefined, dict)).toEqual({ ja: '3日たっても', read: 'みっかたっても', zh: '过了三天还', of: { ja: '〜ても', zh: says.temo.zh }, why: '条件变了' });
  // 换到别的句子里：大字跟着换，没有人写过这一截的中文，就不写；不拿上一句的意思顶
  const m = { ja: '待っても来ないです。', g: [[0, 4, 'temo'] as [number, number, string]] }, at = spanIn(n, m)!; expect(faceOf(n, m, at, undefined, dict)).toMatchObject({ ja: '待っても', of: { ja: '〜ても', zh: says.temo.zh } }); expect(faceOf(n, m, at, undefined, dict).zh).toBeUndefined();
});
it('给程序认的括号，给人看的地方没有：5分（ごぶ）→ 5分；眼前就是这个字的，不写「← 5分」', () => {
  const l = { ja: '今朝、38度5分でした。', ruby: '{今朝|けさ}、{38度|さんじゅうはちど}{5分|ごぶ}でした。' }, w: Dict = [{ '5分（ごぶ）': { read: 'ごぶ', zh: '（体温）0.5 度' }, 'かける（座る）': { read: 'かける', zh: '坐（椅子）' } } as unknown as Dict[0], {}];
  const n = kept({ ...wordNote('5.1-03', 3, { ...l, zh: '', kana: '', recording: 'a', speaker: '', isMe: true }, '5分（ごぶ）', w[0]['5分（ごぶ）']) }); expect([n.id, n.ja, n.read]).toEqual(['w:5分（ごぶ）', '5分', 'ごぶ']);
  const f = faceOf(n, l, { s: 6, e: 8 }, undefined, w); expect([f.ja, f.zh, f.of]).toEqual(['5分', '（体温）0.5 度', undefined]); expect(plainFace(n, w).of).toBeUndefined();
  // 变了形的，还写它是哪个词来的
  const m = kept({ ...n, id: 'w:かける（座る）', ja: 'かける' }); expect(faceOf(m, { ja: 'おかけください。' }, { s: 1, e: 3 }, undefined, w).of).toEqual({ ja: 'かける' });
  expect([wordName('行き（开往）'), wordName('はい'), wordName('〜ほう（二选一）')]).toEqual(['行き', 'はい', '〜ほう（二选一）']);
});
it('编辑挑的每一条：大字就是那句里的那一截，中文是写给这一截的，不是套路的意思；列表里也是', () => {
  let n = 0; const ok = new Set<string>();
  for (const c of clips.values()) for (const p of picksOf(c)) {
    const l = c.lines[p.line], note = kept(noteOf(c, p)), at = `${c.id}/${p.line} ${p.ja}`, got = pickFor(c, p.line, pickId(p)); n++; expect(got, at).toBeDefined();
    const f = faceOf(note, l, { s: got!.s, e: got!.s + got!.ja.length }, got, dict); expect(l.ja.slice(got!.s, got!.s + got!.ja.length), at).toBe(f.ja); expect(f.zh, at).toBe(got!.zh); expect(f.ja, at).not.toMatch(/〜/); expect(f.zh, at).not.toMatch(/〜/);
    if (f.of) { expect(f.of.ja, at).toBe(wordName(got!.base)); if (f.of.zh !== undefined && !ok.has(`${f.of.ja}/${f.of.zh}`)) { expect(root(f.of), at).toBe(true); ok.add(`${f.of.ja}/${f.of.zh}`); } }
    // 内容没读到的时候，和列表里
    const q = plainFace(note, dict); expect([q.ja, q.zh], at).toEqual([p.ja, p.zh]);
  }
  expect(n).toBeGreaterThan(5000);
}, 60000);
it('说法表的每一条、词典里用到的每个词，在它出现过的每一句里：大字和中文说的是一回事', () => {
  let n = 0, says245 = 0;
  for (const [id, g] of Object.entries(says)) { says245++; expect(g.ja && g.zh, id).toBeTruthy(); }
  expect(says245).toBe(245);
  for (const [key, xs] of Object.entries(refs)) {
    if (!/^[gw]:/.test(key)) continue; const id = key.slice(2), g = says[id], w = words[id];
    for (const r of xs) {
      const i = r.lastIndexOf('/'), c = clips.get(r.slice(0, i))!, k = Number(r.slice(i + 1)), l = c.lines[k], note = kept(key[0] === 'g' ? sayNote(c.id, k, l, id, g) : wordNote(c.id, k, l, id, w)), p = pickFor(c, k, key), on = p ? { s: p.s, e: p.s + p.ja.length } : spanIn(note, l, key); if (!on) continue;
      const f = faceOf(note, l, on, p, dict), at = `${key} ${r} ${f.ja}`; n++; expect(l.ja.includes(f.ja), at).toBe(true); expect(f.ja, at).toBe(l.ja.slice(on.s, on.e));
      if (p) expect(f.zh, at).toBe(p.zh); else if (key[0] === 'g') { expect(f.zh === undefined || f.ja === g.ja, at).toBe(true); expect(f.of?.zh ?? f.zh, at).toBe(g.zh); } else expect(f.zh, at).toBe(w.zh);
    }
  }
  expect(n).toBeGreaterThan(20000);
}, 120000);
it('自己加的：日文、中文都是他写的，不拿词典的换', () => { const n: Note = { id: 'o:1', kind: 'word', ja: '袋', zh: '塑料袋', own: true, from: { clip: '', line: 0, ja: '', zh: '', recording: '' }, at: 1, again: 0 }; expect(faceOf(n, { ja: '袋は？' }, { s: 0, e: 1 }, undefined, dict, 'w:袋')).toEqual({ ja: '袋', zh: '塑料袋', why: undefined }); });
it('自己收的词标读音：只标汉字那一截，两头的假名不标；没有汉字的、不知道怎么念的不标。词典里每个词标出来，念的还是它的读音', () => {
  expect([rubyFor('来週', 'らいしゅう'), rubyFor('決まる', 'きまる'), rubyFor('取り扱い', 'とりあつかい'), rubyFor('お決まり', 'おきまり'), rubyFor('14日以内に', 'じゅうよっかいないに'), rubyFor('カフェ', 'かふぇ'), rubyFor('来週', undefined)]).toEqual(['{来週|らいしゅう}', '{決|き}まる', '{取り扱|とりあつか}い', 'お{決|き}まり', '{14日以内|じゅうよっかいない}に', undefined, undefined]);
  const from = { clip: '11.1-01', line: 0, ja: '転入届を出したいんですが。', zh: '', ruby: '{転入届|てんにゅうとどけ}を{出|だ}したいんですが。', recording: '' }; expect([rubyOf({ ja: '出したいんですが', from }), rubyOf({ ja: '出す', read: 'だす', from }), rubyOf({ ja: '来週', ruby: '{来週|らいしゅう}', from })]).toEqual(['{出|だ}したいんですが', '{出|だ}す', '{来週|らいしゅう}']);
  for (const [k, w] of Object.entries(words)) { const ja = wordName(k), r = rubyFor(ja, w.read); if (r) { expect(r.replace(/\{([^|]+)\|([^}]+)\}/, '$1'), k).toBe(ja); expect(r.replace(/\{([^|]+)\|([^}]+)\}/, '$2'), k).toBe(w.read); } }
});
