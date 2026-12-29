import fs from 'node:fs';
import { expect, it } from 'vitest';
import { wordName } from '../engine/word';
import { wordNote } from '../notes';
import { noteOf, picksOf } from '../study/cut';
import type { Clip, Note, Say, Unit, Word } from '../types';
import { plainFace, rubyFor, rubyOf, type Dict } from './face';

const read = <T,>(f: string): T => JSON.parse(fs.readFileSync(`site/content/${f}`, 'utf8')) as T;
const says = read<Record<string, Say>>('grammar.json'), words = read<Record<string, Word>>('words.json'), dict: Dict = [words, says];
const clips = new Map<string, Clip>([...fs.readdirSync('site/content').filter((f) => /^\d+\.\d+\.json$/.test(f)).flatMap((f) => read<Unit>(f).clips), ...read<Clip[]>('long.json')].map((c) => [c.id, c]));
const kept = (n: Omit<Note, 'at' | 'again'>): Note => ({ ...n, at: 1, again: 0 });
/** 下面那行小的，是说法表、词典里的同一条 */
const rows = new Set([...Object.values(says).map((g) => `${g.ja}/${g.zh}`), ...Object.entries(words).map(([k, w]) => `${wordName(k)}/${w.zh}`)]), root = (of: { ja: string; zh?: string }) => of.zh === undefined || [...rows].some((x) => x.endsWith(`/${of.zh}`) && x.slice(0, -of.zh!.length - 1).replace(/[〜~\s]/g, '').toLowerCase() === of.ja.replace(/[〜~\s]/g, '').toLowerCase());

it('给程序认的括号，给人看的地方没有：5分（ごぶ）→ 5分；就是这个字的，不写「← 5分」', () => {
  const l = { ja: '今朝、38度5分でした。', ruby: '{今朝|けさ}、{38度|さんじゅうはちど}{5分|ごぶ}でした。' }, w: Dict = [{ '5分（ごぶ）': { read: 'ごぶ', zh: '（体温）0.5 度' }, 'かける（座る）': { read: 'かける', zh: '坐（椅子）' } } as unknown as Dict[0], {}];
  const n = kept({ ...wordNote('5.1-03', 3, { ...l, zh: '', kana: '', recording: 'a', speaker: '', isMe: true }, '5分（ごぶ）', w[0]['5分（ごぶ）']) }); expect([n.id, n.ja, n.read]).toEqual(['w:5分（ごぶ）', '5分', 'ごぶ']);
  const f = plainFace(n, w); expect([f.ja, f.zh, f.of]).toEqual(['5分', '（体温）0.5 度', undefined]);
  expect([wordName('行き（开往）'), wordName('はい'), wordName('〜ほう（二选一）')]).toEqual(['行き', 'はい', '〜ほう（二选一）']);
});
it('编辑挑的每一条：就是那句里的那一截，中文是写给这一截的，不是套路的意思；收进列表也是', () => {
  let n = 0; const ok = new Set<string>();
  for (const c of clips.values()) for (const p of picksOf(c)) {
    const l = c.lines[p.line], note = kept(noteOf(c, p)), at = `${c.id}/${p.line} ${p.ja}`; n++;
    expect(l.ja.slice(p.s, p.s + p.ja.length), at).toBe(p.ja); expect(p.ja, at).not.toMatch(/〜/); expect(p.zh, at).not.toMatch(/〜/);
    const q = plainFace(note, dict); expect([q.ja, q.zh], at).toEqual([p.ja, p.zh]);
    if (q.of) { expect(q.of.ja, at).toBe(wordName(p.base)); if (q.of.zh !== undefined && !ok.has(`${q.of.ja}/${q.of.zh}`)) { expect(root(q.of), at).toBe(true); ok.add(`${q.of.ja}/${q.of.zh}`); } }
  }
  expect(n).toBeGreaterThan(5000);
}, 60000);
it('自己收的词标读音：只标汉字那一截，两头的假名不标；没有汉字的、不知道怎么念的不标。词典里每个词标出来，念的还是它的读音', () => {
  expect([rubyFor('来週', 'らいしゅう'), rubyFor('決まる', 'きまる'), rubyFor('取り扱い', 'とりあつかい'), rubyFor('お決まり', 'おきまり'), rubyFor('14日以内に', 'じゅうよっかいないに'), rubyFor('カフェ', 'かふぇ'), rubyFor('来週', undefined)]).toEqual(['{来週|らいしゅう}', '{決|き}まる', '{取り扱|とりあつか}い', 'お{決|き}まり', '{14日以内|じゅうよっかいない}に', undefined, undefined]);
  const from = { clip: '11.1-01', line: 0, ja: '転入届を出したいんですが。', zh: '', ruby: '{転入届|てんにゅうとどけ}を{出|だ}したいんですが。', recording: '' }; expect([rubyOf({ ja: '出したいんですが', from }), rubyOf({ ja: '出す', read: 'だす', from }), rubyOf({ ja: '来週', ruby: '{来週|らいしゅう}', from })]).toEqual(['{出|だ}したいんですが', '{出|だ}す', '{来週|らいしゅう}']);
  for (const [k, w] of Object.entries(words)) { const ja = wordName(k), r = rubyFor(ja, w.read); if (r) { expect(r.replace(/\{([^|]+)\|([^}]+)\}/, '$1'), k).toBe(ja); expect(r.replace(/\{([^|]+)\|([^}]+)\}/, '$2'), k).toBe(w.read); } }
});
