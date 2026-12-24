/** 检查存下来的数据：坏的字段用默认值补，坏的条目扔掉，绝不让界面白屏。上两版的记录也从这里搬过来。 */
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import type { AskState, BankState, ClipState, Day, Learn, Level, Note, Prefs, Range, TestState, Want } from '../types';

type Obj = Record<string, unknown>;
export const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
export const emptyLearn = (): Learn => ({ v: 15, range: null, recent: [], clips: {}, book: [], asks: {}, tests: {}, bank: {}, days: {}, prefs: { kana: true, zh: true, show: 'ja', speed: 1, noise: true } });

const num = (x: unknown, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const nat = (x: unknown) => Math.max(0, Math.floor(num(x)));
const str = (x: unknown) => (typeof x === 'string' ? x : '');
const bool = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const level = (x: unknown): Level => (x === 2 || x === 3 || x === 4 ? x : 1);
const unitId = (x: unknown): x is string => typeof x === 'string' && Object.hasOwn(UNITS, x);
const sceneNo = (x: unknown): x is number => SCENES.some((s) => s.no === x);
/** 每一条单独修，不是对象的扔掉 */
const each = <T,>(x: unknown, f: (o: Obj) => T): Record<string, T> => (isObj(x) ? Object.fromEntries(Object.entries(x).flatMap(([k, v]) => (isObj(v) ? [[k, f(v)]] : []))) : {});
const time = (x: unknown) => (typeof x === 'number' && x > 0 ? num(x) || undefined : undefined);
/** 去掉没有值的可选字段 */
const trim = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const isClip = (id: string) => UNITS[unitOf(id)]?.clips.some((c) => c.id === id) || LONGS.some((c) => c.id === id);

const clip = (o: Obj): ClipState => trim({ heard: nat(o.heard), at: num(o.at), passed: time(o.passed), later: time(o.later), studied: time(o.studied), said: time(o.said), saidN: nat(o.saidN) || undefined });
const ask = (o: Obj): AskState => ({ lv: level(o.lv), right: nat(o.right), wrong: nat(o.wrong), streak: Math.trunc(num(o.streak)), at: num(o.at) });
const test = (o: Obj): TestState => ({ first: o.first === true, last: o.last === true, at: num(o.at) });
const bank = (o: Obj): BankState => ({ right: nat(o.right), wrong: nat(o.wrong), last: o.last === true, ms: num(o.ms), at: num(o.at) });
const day = (o: Obj): Day => ({ clips: nat(o.clips), secs: nat(o.secs), study: nat(o.study), notes: nat(o.notes) });
const want = (x: unknown): Want | null => (x === 1 || x === 2 || x === 3 || x === 4 || x === 'long' ? x : null);
const place = (x: unknown): { scene: number; unit: string | null } | null => {
  if (!isObj(x) || !sceneNo(x.scene)) return null;
  return { scene: x.scene, unit: unitId(x.unit) && UNITS[x.unit].scene === x.scene ? x.unit : null };
};
const range = (x: unknown): Range | null => { const p = place(x), w = isObj(x) ? want(x.want) : null; return p && w ? { ...p, want: w } : null; };

const note = (o: unknown): Note[] => {
  if (!isObj(o) || !str(o.id) || !str(o.ja) || !isObj(o.from) || !str(o.from.clip)) return [];
  const f = o.from, kind = o.kind === 'word' || o.kind === 'say' ? o.kind : 'line';
  return [trim({
    id: str(o.id), kind, ja: str(o.ja), base: str(o.base) || undefined, ruby: str(o.ruby) || undefined, read: str(o.read) || undefined, zh: str(o.zh), why: str(o.why) || undefined, mine: str(o.mine) || undefined,
    from: trim({ clip: str(f.clip), line: nat(f.line), ja: str(f.ja), zh: str(f.zh), ruby: str(f.ruby) || undefined, recording: str(f.recording) }),
    at: num(o.at), known: time(o.known), again: nat(o.again),
  })];
};
/** 同一条只留第一个 */
const once = (xs: Note[]) => { const seen = new Set<string>(); return xs.filter((n) => !seen.has(n.id) && seen.add(n.id)); };
const places = (x: unknown) => { const seen = new Set<string>(); return list(x).flatMap((o) => { const p = place(o), k = p && `${p.scene}/${p.unit}`; return !p || seen.has(k!) ? [] : (seen.add(k!), [p]); }).slice(0, 6); };

export function fixLearn(x: unknown): Learn {
  const d = emptyLearn();
  if (!isObj(x)) return d;
  const p = isObj(x.prefs) ? x.prefs : {}, speed = num(p.speed, 1);
  return {
    v: 15, range: range(x.range), recent: places(x.recent), clips: each(x.clips, clip), book: once(list(x.book).flatMap(note)),
    asks: each(x.asks, ask), tests: each(x.tests, test), bank: each(x.bank, bank), days: each(x.days, day),
    prefs: { kana: bool(p.kana, d.prefs.kana), zh: bool(p.zh, d.prefs.zh), show: p.show === 'none' || p.show === 'zh' ? p.show : 'ja', speed: speed >= 0.5 && speed <= 2 ? speed : 1, noise: bool(p.noise, d.prefs.noise) },
  };
}

/** 以前收藏的一句 → 学习本里的句子 */
const oldLine = (s: Obj): Note[] => {
  const c = str(s.clip), i = nat(s.line), ja = str(s.ja);
  if (!ja || !isClip(c)) return [];
  const ruby = str(s.ruby) || undefined, read = str(s.kana) || undefined, zh = str(s.zh);
  return note({ id: `l:${c}/${i}`, kind: 'line', ja, ruby, read, zh, from: { clip: c, line: i, ja, zh, ruby, recording: str(s.recording) }, at: num(s.at, num(s.time)) });
};

/** V14 的记录（kiwari.14） */
export function fromV14(x: Obj): Learn {
  const p: Obj = isObj(x.prefs) ? x.prefs : {}, u = unitId(x.unit) ? x.unit : null, us: Obj = isObj(x.units) ? x.units : {}, now = u && isObj(us[u]) ? us[u] as Obj : null;
  const zh = isObj(p.zh) ? p.zh.list : p.zh;
  return fixLearn({
    // 正在练的小节 → 它所在的大场景；难度接着原来听到的那一档
    range: u && { scene: UNITS[u].scene, unit: null, want: now ? level(now.listen) : 2 },
    recent: list(x.recent).filter(unitId).map((id) => ({ scene: UNITS[id].scene, unit: null })),
    clips: each(x.clips, (o) => ({
      heard: nat(o.heard), at: num(o.at),
      // 当时选了「没听懂」、后来也没听懂的 → 回头再听
      later: o.feel === 0 ? num(o.at) || 1 : undefined,
      said: o.spoke === 2 ? num(o.spokeAt, num(o.at)) : undefined, saidN: o.spoke === 2 ? 1 : undefined,
    })),
    book: list(x.saved).flatMap((s) => (isObj(s) ? oldLine(s) : [])),
    asks: x.asks, tests: x.tests, bank: x.bank,
    prefs: { kana: p.kana, zh, speed: p.speed, noise: p.noise } satisfies Record<keyof Omit<Prefs, 'show'>, unknown>,
  });
}

/** V13 的记录：{last, recent, heard: [段落], results: [{id, unit, kind, correct, assisted, time}], saved: [{clip, line, ja, zh, kana, recording, time, …}]} */
export function fromV13(x: Obj): Learn {
  const clips = (a: unknown) => list(a).filter((id): id is string => typeof id === 'string' && !!isClip(id));
  // 自测、题库答过的：按时间一条条过，第一次、最近一次、对错几次都接上
  const tests: Record<string, TestState> = {}, bank: Record<string, BankState> = {};
  const done = list(x.results).filter((r): r is Obj => isObj(r) && typeof r.id === 'string' && unitId(unitOf(r.id)) && typeof r.correct === 'boolean').sort((a, b) => num(a.time) - num(b.time));
  for (const r of done) {
    const id = r.id as string, ok = r.correct as boolean, at = num(r.time);
    if (/-T\d+$/.test(id)) tests[id] = { first: tests[id]?.first ?? ok, last: ok, at };
    else if (/-\d{3}$/.test(id) && UNITS[unitOf(id)].bank) { const b = bank[id]; bank[id] = { right: (b?.right ?? 0) + (ok ? 1 : 0), wrong: (b?.wrong ?? 0) + (ok ? 0 : 1), last: ok, ms: 4000, at }; }
  }
  const place = (id: string) => ({ scene: UNITS[id].scene, unit: null });
  return fixLearn({
    range: unitId(x.last) ? { ...place(x.last), want: 2 } : null, recent: list(x.recent).filter(unitId).map(place),
    clips: Object.fromEntries([...clips(x.heard), ...clips(x.spoken)].map((id) => [id, { heard: 1, at: 0 }])), // 旧版没记是什么时候听的
    tests, bank, book: list(x.saved).flatMap((s) => (isObj(s) ? oldLine(s) : [])),
  });
}
