/**
 * 「听后回答」的表（reply-table.ts）：照内容和规矩算一遍，跟存着的对。改了内容、尺子、规矩，它会红。
 * 重算：npx vitest run src/steps/reply-table -u，再不带 -u 跑一遍。多出来的每一组，连着场合念一遍，不对的写进 reply-steps.ts 的 OUT，再算一次。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error 没有类型的脚本
import * as tool from '../../tools/build-grade.mjs';
import { tiny } from '../engine';
import { askGrade, STEPS, type Step } from '../grade';
import type { Ask, Clip, Phrase, Unit } from '../types';
import { answersTo, repliesOf } from './ask';
import { LOOSE } from './clash';
import { bare } from './options';
import { pairOf } from './pairs';
import { resolve, rowsOf } from './reply';
import { beats, fair, OUT, pairStep, sayStep } from './reply-steps';
import { TABLE } from './reply-table';

const dir = new URL('../../site/content/', import.meta.url), units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
const known = tool.knownWords(), hears = (p: Phrase): Step => tool.stepOf(tool.lineLoad(p, known).all);
const seen = new Set<string>(), used = new Set<string>();
/** 念过不出的 */
const out = (id: string, reply?: number) => [id, ...(reply === undefined ? [] : [`${id}>${reply}`])].some((x) => OUT.has(x) && used.add(x));

/** 他在哪段对话里这么答过这一问：放之前给他看的，就是那一段的场合。没有这么一段的，没有场合可写，不出 */
const sceneFor = (u: Unit, ask: Ask, me: Phrase): Clip | undefined => u.clips.find((c) => c.lines.some((l, i) => !l.isMe && [l.q ?? []].flat().includes(ask.id) && c.lines[i + 1]?.isMe && bare(c.lines[i + 1].ja) === bare(me.ja)));
/** 一件事里有哪几组。问法配自己的示范，再是「怎么答」里配好了问法的（pairs.json），再是对话里他接着答的那句 */
function rowsIn(u: Unit): string[] {
  const steps: Map<string, number[]>[] = STEPS.map(() => new Map()), mine = new Map<string, string>();
  const put = (id: string, n: number, them: Phrase, me: Phrase, hear: Step, ok: (s: Step) => boolean = () => true) => {
    const s = pairStep(hear, sayStep(me)), twin = `${u.id} ${bare(them.ja)} ${bare(me.ja)}`; if (!s || !them.recording || !me.recording || tiny(me.ja) || !fair(them, me, hear) || !ok(s) || seen.has(twin)) return;
    // 同一件事、同一档里，一字不差的一句答话只记一处：不然「大丈夫です。」说出来过了，换一段对话又当成没说过的
    const same = `${s} ${bare(me.ja)}`, card = id.replace(/@.*/, '') + (id.includes('@') ? '' : `:${n}`); if ((mine.get(same) ?? card) !== card) return; mine.set(same, card);
    seen.add(twin); steps[s - 1].set(id, [...steps[s - 1].get(id) ?? [], n]);
  };
  const asked = (ask: Ask, v: number, i: number, me: Phrase) => { const id = `${ask.id}/${v}`, them = ask.variants[v]; if (them.off || LOOSE.has(id)) return; const c = sceneFor(u, ask, me); if (c && !out(id, i)) put(`${ask.id.split('-')[1]}r${i}@${c.id.split('-')[1]}`, v, them, me, askGrade(ask.id, v)); };
  for (const a of u.asks) a.variants.forEach((_, v) => { const own = answersTo(a, v).own; if (own) asked(a, v, own.i, own.p); });
  for (const a of u.asks) for (const r of repliesOf(a)) { const [at, v] = (pairOf(r.id) ?? '').split('/'), ask = u.asks.find((x) => x.id === at); if (ask === a) asked(a, Number(v), r.i, r.p); }
  // 对话里的：开头那一句，凭场合就接得上，哪档都要；四、五档不够，半中间的也要（四档只要对方那句真有四档、他也不只答几个字的）
  for (const c of u.clips) c.lines.forEach((l, i) => { const me = c.lines[i + 1]; if (l.isMe || !me?.isMe || out(`${c.id}/${i}`)) return; const hear = hears(l); put(c.id.split('-')[1], i, l, me, hear, (s) => (s < 4 ? !i : s > 4 || (hear > 3 && sayStep(me) > 1))); });
  return steps.map((m) => [...m].map(([id, xs]) => `${id}:${xs.sort((a, b) => a - b).join(',')}`).join(' '));
}
const HEAD = `// 【系统：出题】「听后回答」有哪些组可出，各几档。reply-table.test.ts 算的，不要手改；规矩在 reply-steps.ts。先读 docs/系统.md。
/**
 * 哪件事 → 1 到 5 档各有哪几组，每一组都有人连着场合念过。
 * 「Q1r0@09:0,3」：第 1 问的第 0、3 种问法，答第 0 句，场合是第 09 段对话的；「05:2」：第 05 段对话的第 2 句，他接着答的那句
 */
`;
let made: Record<string, string[]> = {};
beforeAll(() => { made = Object.fromEntries(units.map((u) => [u.id, rowsIn(u)] as const).filter(([, xs]) => xs.some(Boolean))); }, 60000);

it('表是最新的（重算：-u。多出来的，念过再收）', async () => {
  await expect(`${HEAD}export const TABLE: Record<string, readonly string[]> = {\n${Object.entries(made).map(([u, xs]) => `  '${u}': [${xs.map((x) => `'${x}'`).join(', ')}],`).join('\n')}\n};\n`).toMatchFileSnapshot('./reply-table.ts');
});
it('不出的那几条，每一条都真有这么一组', () => { expect([...OUT].filter((x) => !used.has(x))).toEqual([]); });
it('数拍子跟难度那把尺一样', () => { for (const u of units) for (const l of u.clips.flatMap((c) => c.lines)) expect(beats(l.kana), l.kana).toBe(tool.beats(l.kana)); });

describe('每一组', () => {
  const all = STEPS.map((s) => Object.keys(TABLE).flatMap((u) => rowsOf(u, s).flatMap((row) => row.from.map((_, n) => ({ u, s, row, n, x: resolve(units.find((y) => y.id === u)!, row, n) })))));
  it('都取得到：对方那句、示范、场合、中文提示都有', () => {
    for (const { u, row, x } of all.flat()) { expect(x, `${u} ${row.key}`).toBeTruthy(); expect(x!.them.recording && x!.p.recording && x!.scene && x!.hint, x!.key).toBeTruthy(); expect(x!.hint).not.toMatch(/[ぁ-ゖァ-ヺ]/); expect(bare(x!.hint)).not.toBe(bare(x!.them.zh)); }
  });
  it('两头都不超过这一档，难的那头正好是', () => { for (const { s, x } of all.flat()) { const [at, v] = x!.from.split('/'), hear = at.includes('-Q') ? askGrade(at, Number(v)) : hears(x!.them); expect(Math.max(hear, sayStep(x!.p)), x!.from).toBe(s); } });
  it('每档不重样的 120 组以上，跨十个以上的地方', () => {
    for (const [i, xs] of all.entries()) { const kinds = new Set(xs.map(({ x }) => `${bare(x!.them.ja)} ${bare(x!.p.ja)}`));
      expect(kinds.size, `${i + 1} 档`).toBeGreaterThanOrEqual(120); expect(new Set(xs.map(({ u }) => u.split('.')[0])).size, `${i + 1} 档`).toBeGreaterThan(10); }
  });
});
