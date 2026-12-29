/** known.ts 的五张表，跟现在的内容对不对得上。KNOWN=1 的时候重写 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Clip, Unit } from '../types';
import type { Phrases } from './data';
import { toldRows } from '../steps/told';
import { CANT, LINE, SAID, SAME, TWIN } from './known';
import { find, ready, type Read } from './own';
import { bare, markOf } from './text';

const kept = new Map<string, unknown>(), J = <T>(f: string): T => { if (!kept.has(f)) kept.set(f, JSON.parse(readFileSync(`../content/${f}.json`, 'utf8'))); return kept.get(f) as T; };
const read: Read = { unit: async (u) => J<Unit>(u), clip: async (id) => (/\.L\d+$/.test(id) ? J<Clip[]>('long') : J<Unit>(id.split('-')[0]).clips).find((c) => c.id === id) ?? null, words: async () => J('words'), vocab: async () => J('vocab') };
const all = J<Phrases>('phrases'), units = readdirSync('../content').filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => J<Unit>(f.slice(0, -5))).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
/** 收得到的每一句：对话、长对话、问法、答法、你可以说、「试 5 句」里的 */
const rows: { at: string; ja: string; /** 对得上一问的：卡上只写在哪儿，不写日文 */ q?: unknown }[] = [
  ...units.flatMap((u) => [...u.clips.flatMap((c) => c.lines.map((l, i) => ({ at: `${c.id}/${i}`, ja: l.ja, q: l.q }))), ...u.asks.flatMap((a) => [...a.variants.map((v, i) => ({ at: `${a.id}/${i}`, ja: v.ja, q: a.id })), ...a.replies.map((r, i) => ({ at: `${a.id}/r/${i}`, ja: r.ja })), ...a.variants.flatMap((v, i) => (v.reply ? [{ at: `${a.id}/r/${100 + i}`, ja: v.reply.ja }] : []))]), ...u.say.map((s, i) => ({ at: `${u.id}-say/${i}`, ja: s.ja })), ...u.tests.map((t) => ({ at: `${t.id}/0`, ja: t.listen.ja })), ...u.bank.filter((b) => b.mode === '听').map((b) => ({ at: `${b.id}/0`, ja: b.audio }))]),
  ...J<Clip[]>('long').flatMap((c) => c.lines.map((l, i) => ({ at: `${c.id}/${i}`, ja: l.ja, q: l.q }))),
];
const cant = async (at: string) => { const f = await find(at, read), words = await read.words(), vocab = await read.vocab(); return !f || !ready(`l:${at}`, f, all, words, vocab); };
const mine = new Map(Object.values(all.lines).map((l) => [bare(l.ja), `${l.side === 'them' ? '=' : '~'}${l.id.slice(2)}`])), twins = rows.flatMap((r) => { const id = mine.get(bare(r.ja)); return id ? [`${r.at}${id}`] : []; });
/** 一段写一处：1.1-03:1,5 */
const told = Object.entries(toldRows().reduce<Record<string, string[]>>((m, [c, a]) => ({ ...m, [c]: [...m[c] ?? [], a.split('-Q')[1]] }), {})).map(([c, xs]) => `${c}:${xs.join()}`).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const lines = Object.values(all.lines).map((l) => `${markOf(l.ja)}${l.side === 'them' ? '=' : '~'}${l.id.slice(2)}`);
const groups = rows.reduce((m, r) => m.set(bare(r.ja), [...m.get(bare(r.ja)) ?? [], r]), new Map<string, typeof rows>()), same = [...groups].flatMap(([ja, xs]) => { const at = xs.filter((r) => r.q).map((r) => r.at); return xs.length > 1 && at.length && !mine.has(ja) ? [`${markOf(ja)}=${at.join()}`] : []; });
const wrap = (xs: string[]) => xs.reduce<string[]>((out, x) => { const last = out.at(-1); return last === undefined || last.length + x.length > 170 ? [...out, x] : [...out.slice(0, -1), `${last} ${x}`]; }, []).join('\n');

it.runIf(process.env.KNOWN)('重写', async () => {
  const no: string[] = []; for (const r of rows) if (await cant(r.at)) no.push(r.at);
  const p = 'src/phrases/known.ts', src = readFileSync(p, 'utf8'); let n = 0; writeFileSync(p, src.replace(/(new (?:Set|Map)\(`\n)[^`]*(`\.trim)/g, (_, a: string, b: string) => `${a}${wrap([no, twins, told, lines, same][n++])}\n${b}`));
}, 1200000);
it.skipIf(process.env.KNOWN)('跟 200 句一字不差的，一处不多一处不少', () => { expect([...TWIN].map(([at, t]) => `${at}${t.lane === 'ear' ? '=' : '~'}${t.id.slice(2)}`)).toEqual(twins); });
it.skipIf(process.env.KNOWN)('场合说破了的，跟【出题】念出来的那张一样', () => { expect([...SAID].sort()).toEqual(toldRows().map(([c, a]) => `${c} ${a}`).sort()); });
it.skipIf(process.env.KNOWN)('200 句的记号、一字不差的几处，跟内容对得上；两句不同的话，记号不撞', () => {
  expect([...LINE].map(([k, t]) => `${k}${t.lane === 'ear' ? '=' : '~'}${t.id.slice(2)}`)).toEqual(lines); expect([...SAME].map(([at, k]) => `${at} ${k}`)).toEqual(same.flatMap((x) => x.slice(7).split(',').map((at) => `${at} ${x.slice(0, 6)}`)));
  const every = new Set([...groups.keys(), ...mine.keys()]); expect(new Set([...every].map(markOf)).size).toBe(every.size);
});
it.skipIf(process.env.KNOWN)('写着考不了的真考不了；别的里头隔几句抽一句，都考得了', async () => {
  const wrong: string[] = []; for (const at of CANT) if (!(await cant(at))) wrong.push(`${at} 考得了`); for (let i = 0; i < rows.length; i += 23) if (!CANT.has(rows[i].at) && (await cant(rows[i].at))) wrong.push(`${rows[i].at} 考不了`); expect(wrong).toEqual([]); expect(CANT.size).toBeGreaterThan(50);
}, 120000);
