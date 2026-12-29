/** 难度：查表、每档的例子、找起点。算得对不对（标尺）在 tools/build-grade.test.ts */
import { expect, it } from 'vitest';
import leads from '../data/leads.json';
import catalog from '../data/catalog.json';
import { askGrade, EG, EG_AIR, gradeOf, landing, leadGrade, nextStart, shift, skipAt, startAt, STEPS, type Answer, type Step } from '.';
import { CLIPS, LONGS } from './table';

const units = catalog.units as unknown as Record<string, { clips: { id: string }[] }>, ids = Object.values(units).flatMap((u) => u.clips.map((c) => c.id));
const count = (xs: Step[]) => STEPS.map((s) => xs.filter((x) => x === s).length);

it('目录里的每一段都有档：短的查得到，长的也查得到', () => {
  const none = ids.filter((id) => { const [u, n] = id.split('-'); return !Number(CLIPS[u]?.[Number(n) - 1]); });
  expect(none).toEqual([]);
  expect(catalog.longs.filter((l) => !(l.id in LONGS)).map((l) => l.id)).toEqual([]);
});
it('每档都够多：全部里没有哪一档少于一成；结账 1 到 4 都有；长对话都在 4、5', () => {
  const all = [...ids, ...catalog.longs.map((l) => l.id)], n = count(all.map(gradeOf));
  for (const x of n) expect(x, n.join(' ')).toBeGreaterThanOrEqual(all.length * 0.1);
  const pay = count(units['1.1'].clips.map((c) => gradeOf(c.id))); expect(pay.slice(0, 4).every(Boolean), pay.join(' ')).toBe(true);
  expect(catalog.longs.filter((l) => gradeOf(l.id) < 4).map((l) => l.id)).toEqual([]);
});
it('问法、「你要怎么说」前面的那句也有档；表里没有的当中间那档，他先开口的是 null', () => {
  expect(askGrade('1.1-Q1', 0)).toBe(1);
  expect(askGrade('1.1-Q99', 0)).toBe(3); expect(askGrade('9.9-Q1', 3)).toBe(3); expect(gradeOf('9.9-01')).toBe(3); expect(gradeOf('')).toBe(3);
  expect(Object.keys(leads).filter((k) => !leadGrade(k))).toEqual([]);
  for (const [k, v] of Object.entries(leads as Record<string, string>)) if (v.includes('-Q')) { const [a, i] = v.split('/'); expect(leadGrade(k), k).toBe(askGrade(a, Number(i))); }
  expect(leadGrade('3.1-say/9')).toBeNull();
});
it('挪一档：到头了就不动', () => { expect(STEPS.map((s) => shift(s, -1))).toEqual([1, 1, 2, 3, 4]); expect(STEPS.map((s) => shift(s, 1))).toEqual([2, 3, 4, 5, 5]); });
it('每档一句例子，有字有录音', () => { expect(Object.keys(EG)).toEqual(['1', '2', '3', '4', '5']); for (const s of STEPS) { expect(EG[s].ja).toBeTruthy(); expect(EG[s].recording).toMatch(/^items\/.+\.mp3$/); } });
it('广播、机器的那五句：都是只听的事里的原话，来自五件不同的事，有录音，跟人说的不重', () => {
  const xs = STEPS.map((s) => EG_AIR[s]), kind = (at: string) => (catalog.units as unknown as Record<string, { type: string }>)[at.split('-')[0]].type;
  expect(xs.map((x) => kind(x.at))).toEqual(Array(5).fill('只听')); expect(new Set(xs.map((x) => x.at.split('-')[0])).size).toBe(5);
  for (const s of STEPS) { expect(EG_AIR[s].recording).toMatch(/^items\/.+\.mp3$/); expect(EG_AIR[s].zh).toBeTruthy(); expect(EG_AIR[s].ja).not.toBe(EG[s].ja); }
  // 摆在 grade.alone 那行说明底下，要对得上：1 只说一件事，2 带号码，3 两三件事，4 说了原因，5 几件事带数字
  const parts = (s: Step) => EG_AIR[s].ja.split('。').filter(Boolean).length;
  expect([parts(1), parts(2)]).toEqual([1, 1]); expect(EG_AIR[2].ja).toMatch(/\d番/); expect(parts(3)).toBeGreaterThanOrEqual(2); expect(EG_AIR[4].ja).toContain('ため'); expect(parts(5)).toBeGreaterThanOrEqual(2); expect(EG_AIR[5].ja).toMatch(/\d/);
});

/* ---------- 找起点 ---------- */
it('题：每档四道，2 档多三道头一句的；一道四个选项，只有一个对，不重样，长短差不多；对的那个四个位置都有', () => {
  const qs = startAt(); expect(count(qs.map((q) => q.step))).toEqual([4, 7, 4, 4, 4]);
  expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length); expect(new Set(qs.map((q) => q.id.split('.')[0])).size).toBeGreaterThanOrEqual(8);
  for (const q of qs) {
    expect(q.opts.length, q.id).toBe(4); expect(q.opts.filter((o) => o.right).length, q.id).toBe(1); expect(new Set(q.opts.map((o) => o.zh)).size, q.id).toBe(4);
    expect(q.where && q.hear.recording, q.id).toBeTruthy();
    // 对的不能一眼看着最长或者最短
    const n = q.opts.map((o) => o.zh.length), ok = q.opts.find((o) => o.right)!.zh.length, ng = q.opts.filter((o) => !o.right).map((o) => o.zh.length); expect(Math.max(...n) - Math.min(...n), q.id).toBeLessThanOrEqual(7); expect(ok - Math.max(...ng), q.id).toBeLessThanOrEqual(3); expect(Math.min(...ng) - ok, q.id).toBeLessThanOrEqual(3);
  }
  for (const s of STEPS) expect(new Set(qs.filter((q) => q.step === s).map((q) => q.opts.findIndex((o) => o.right))).size, `${s} 档`).toBeGreaterThanOrEqual(3);
});
it('头一句：只从便利店、餐馆的几道里挑，都是 2 档，短，问的是一件事；换个 seed 就换一句，后面的不受限', () => {
  const firsts = startAt().filter((q) => q.first), heard = new Set<string>(); expect(firsts.length).toBeGreaterThanOrEqual(3);
  for (const q of firsts) { expect(q.step, q.id).toBe(2); expect(q.id, q.id).toMatch(/^[12]\./); expect(q.hear.kana.length, q.id).toBeLessThanOrEqual(20); expect(q.hear.ja.split('。').filter(Boolean), q.id).toHaveLength(1); }
  for (let seed = 0; seed < 60; seed++) { const x = nextStart([], seed); if (!('q' in x)) throw new Error('没有头一句'); expect(x.q.first).toBe(true); heard.add(x.q.id); }
  expect(heard.size).toBe(firsts.length);
});
/** 照 can 答到底：can 说这一档的题他对不对 */
const walk = (can: (s: Step) => boolean, seed = 0) => { const as: Answer[] = [], path: Step[] = []; for (;;) { const x = nextStart(as, seed); if ('at' in x) return { at: x.at, path, as }; path.push(x.q.step); as.push({ id: x.q.id, ok: can(x.q.step) }); if (as.length > 20) throw new Error('停不下来'); } };
it('从 2 档起，对了往上，错了往下；到几档为止都听得懂的人，就落在几档', () => {
  expect(walk(() => true).path.slice(0, 4)).toEqual([2, 3, 4, 5]); expect(walk(() => false).path.slice(0, 2)).toEqual([2, 1]);
  for (const u of STEPS) for (const seed of [0, 1, 2, 3, 7]) { const r = walk((s) => s <= u, seed); expect(r.at, `${u} 档的人 ${r.path.join('')}`).toBe(u); expect(r.path.length).toBeLessThanOrEqual(10); expect(new Set(r.as.map((a) => a.id)).size).toBe(r.as.length); }
  expect(walk(() => false).at).toBe(1); expect(landing([])).toBe(2);
});
it('会蒙对、会失手的人，十回有九回落在差不超过一档的地方；一般八到十句', () => {
  let s = 20261229; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, told: string[] = [];
  for (const u of STEPS) {
    let near = 0, hit = 0, n = 0; const M = 600;
    for (let i = 0; i < M; i++) { const r = walk((x) => rnd() < (x < u ? 0.95 : x === u ? 0.85 : x === u + 1 ? 0.45 : 0.28), i); n += r.path.length; if (r.at === u) hit++; if (Math.abs(r.at - u) <= 1) near++; }
    told.push(`${u} 档：正好 ${Math.round(hit / M * 100)}%，差一档以内 ${Math.round(near / M * 100)}%，${(n / M).toFixed(1)} 句`); expect(near / M, told.at(-1)).toBeGreaterThan(0.9); expect(hit / M, told.at(-1)).toBeGreaterThan(0.55); expect(n / M).toBeLessThanOrEqual(10);
  }
});
it('中途跳过：不到三句，照原来的；三句以上照答的，不高过答对过的最难一档', () => {
  const said = (how: string) => [...how].reduce<Answer[]>((xs, c) => { const n = nextStart(xs); return 'q' in n ? [...xs, { id: n.q.id, ok: c === 'o' }] : xs; }, []), hard = new Map(startAt().map((q) => [q.id, q.step]));
  for (const was of STEPS) for (const how of ['', 'o', 'x', 'oo', 'ox', 'xx']) expect(skipAt(said(how), was), how).toBe(was);
  expect(['xxx', 'ooo', 'oox', 'oxo', 'ooxo'].map((x) => skipAt(said(x), 2))).toEqual([1, 4, 3, 2, 3]);
  // 三句到九句，怎么答都一样守得住；到了三句，原来几档就不管了
  for (let n = 3; n <= 9; n++) for (let k = 0; k < 2 ** n; k++) {
    const as = said([...Array(n)].map((_, i) => ((k >> i) & 1 ? 'o' : 'x')).join('')), got = as.filter((a) => a.ok).map((a) => hard.get(a.id)!), at = skipAt(as, 5);
    if (at > landing(as) || (got.length && at > Math.max(...got)) || at !== skipAt(as, 1)) throw new Error(`${as.map((a) => (a.ok ? 'o' : 'x')).join('')} → ${at}`);
  }
});
it('答过的里面有已经拿掉的题，照样接着问，不会断', () => { const x = nextStart([{ id: '没有这一句/0', ok: true }]); expect('q' in x && x.q.step).toBe(2); });
