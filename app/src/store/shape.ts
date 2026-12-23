/** 检查存下来的数据：坏的字段用默认值补，坏的条目扔掉，绝不让界面白屏。 */
import { UNITS, unitOf } from '../content';
import type { AskState, BankState, ClipState, Half, Learn, Level, Pending, Prefs, SavedLine, Session, Talk, TestState, Unit, UnitState } from '../types';

type Obj = Record<string, unknown>;
export const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
export const emptyLearn = (): Learn => ({ v: 14, unit: null, recent: [], units: {}, clips: {}, asks: {}, tests: {}, bank: {}, saved: [], prefs: { kana: true, zh: { lost: true, check: false, list: true }, speed: 1, noise: true } });

const num = (x: unknown, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const nat = (x: unknown) => Math.max(0, Math.floor(num(x)));
const str = (x: unknown) => (typeof x === 'string' ? x : '');
const bool = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const nats = (x: unknown) => list(x).filter((n): n is number => Number.isInteger(n) && (n as number) >= 0);
const level = (x: unknown): Level => (x === 2 || x === 3 || x === 4 ? x : 1);
const three = (x: unknown): 0 | 1 | 2 | undefined => (x === 0 || x === 1 || x === 2 ? x : undefined);
const unitId = (x: unknown): x is string => typeof x === 'string' && Object.hasOwn(UNITS, x);
/** 每一条单独修，不是对象的扔掉 */
const each = <T,>(x: unknown, f: (o: Obj) => T): Record<string, T> => (isObj(x) ? Object.fromEntries(Object.entries(x).flatMap(([k, v]) => (isObj(v) ? [[k, f(v)]] : []))) : {});
const time = (x: unknown) => (typeof x === 'number' ? num(x) : undefined);
/** 去掉没有值的可选字段 */
const trim = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

const unit = (o: Obj): UnitState => trim({
  listen: level(o.listen), listens: nat(o.listens), streak: Math.trunc(num(o.streak)), at: num(o.at), pinned: o.pinned === true || undefined,
  before: isObj(o.before) ? { listen: level(o.before.listen), listens: nat(o.before.listens) } : undefined,
  placed: typeof o.placed === 'boolean' ? o.placed : undefined, last: str(o.last) || undefined, miss: nat(o.miss) || undefined, full: nat(o.full) || undefined, eased: o.eased === true || undefined,
  run: Array.isArray(o.run) ? o.run.filter((s): s is string => typeof s === 'string') : undefined,
});
const clip = (o: Obj): ClipState => trim({
  heard: nat(o.heard), feel: three(o.feel), aided: o.aided === true || undefined, slow: o.slow === true || undefined, stuck: time(o.stuck), won: time(o.won), at: num(o.at), spoke: three(o.spoke), cued: o.cued === true || undefined, peeked: o.peeked === true || undefined,
  step: typeof o.step === 'number' ? nat(o.step) : undefined, spokeAt: time(o.spokeAt), due: time(o.due),
});
const ask = (o: Obj): AskState => ({ lv: level(o.lv), right: nat(o.right), wrong: nat(o.wrong), streak: Math.trunc(num(o.streak)), at: num(o.at) });
const test = (o: Obj): TestState => ({ first: o.first === true, last: o.last === true, at: num(o.at) });
const bank = (o: Obj): BankState => ({ right: nat(o.right), wrong: nat(o.wrong), last: o.last === true, ms: num(o.ms), at: num(o.at) });
const saved = (x: unknown): SavedLine[] => {
  const seen = new Set<string>();
  return list(x).flatMap((o) => {
    if (!isObj(o) || !str(o.ja) || !unitId(unitOf(str(o.clip))) || !Number.isInteger(o.line) || (o.line as number) < 0) return [];
    const s: SavedLine = { clip: str(o.clip), line: o.line as number, ja: str(o.ja), zh: str(o.zh), kana: str(o.kana), ...(str(o.ruby) ? { ruby: str(o.ruby) } : {}), ...(typeof o.isMe === 'boolean' ? { isMe: o.isMe } : {}), recording: str(o.recording), at: num(o.at), why: o.why === 'missed' ? 'missed' : 'saved' };
    const k = `${s.clip}:${s.line}:${s.why}`;
    return seen.has(k) ? [] : (seen.add(k), [s]);
  });
};

/** 以前收藏的句子没有标好的读音，有的也不知道是谁说的；读音、译文后来也改过。读到那一节的内容以后换成现在的。没有要换的，返回原来的 */
export function fillSaved(saved: SavedLine[], unit: Unit): SavedLine[] {
  let some = false;
  const out = saved.map((s) => {
    if (unitOf(s.clip) !== unit.id) return s;
    const lines = unit.clips.find((c) => c.id === s.clip)?.lines ?? [], l = lines[s.line]?.ja === s.ja ? lines[s.line] : lines.find((x) => x.ja === s.ja);
    if (!l || (s.isMe === l.isMe && s.ruby === l.ruby && s.kana === l.kana && s.zh === l.zh)) return s;
    some = true;
    const { ruby: _, ...rest } = s;
    return { ...rest, zh: l.zh, kana: l.kana, ...(l.ruby ? { ruby: l.ruby } : {}), isMe: l.isMe };
  });
  return some ? out : saved;
}

/** 以前只有一个「显示中文」：关掉的，没听懂以后和列表里都关；核对原文时一律从关开始 */
const zhOf = (x: unknown): Prefs['zh'] => {
  const d = emptyLearn().prefs.zh, o = isObj(x) ? x : { lost: x, list: x };
  return { lost: bool(o.lost, d.lost), check: bool(o.check, d.check), list: bool(o.list, d.list) };
};

export function fixLearn(x: unknown): Learn {
  const d = emptyLearn();
  if (!isObj(x)) return d;
  const p = isObj(x.prefs) ? x.prefs : {}, speed = num(p.speed, 1);
  return trim({
    v: 14 as const, unit: unitId(x.unit) ? x.unit : null, recent: [...new Set(list(x.recent).filter(unitId))].slice(0, 8),
    units: each(x.units, unit), clips: each(x.clips, clip), asks: each(x.asks, ask), tests: each(x.tests, test), bank: each(x.bank, bank), saved: saved(x.saved),
    prefs: { kana: bool(p.kana, d.prefs.kana), zh: zhOf(p.zh), speed: speed >= 0.5 && speed <= 2 ? speed : 1, noise: bool(p.noise, d.prefs.noise) },
    asked: isObj(x.asked) ? each(x.asked, (o) => ({ seen: nats(o.seen), ok: nats(o.ok) })) : undefined,
  });
}

/** V13 的记录：{last, recent, heard: [段落], spoken: [自评能说的段落], results: [{id, unit, kind, correct, assisted, time}], saved: [{clip, line, ja, zh, kana, recording, time, …}]} */
export function fromV13(x: Obj): Learn {
  const clips = (a: unknown) => list(a).filter((id): id is string => typeof id === 'string' && unitId(unitOf(id)) && UNITS[unitOf(id)].clips.some((c) => c.id === id));
  // 自测、题库答过的：按时间一条条过，第一次、最近一次、对错几次都接上
  const tests: Record<string, TestState> = {}, bank: Record<string, BankState> = {};
  const done = list(x.results).filter((r): r is Obj => isObj(r) && typeof r.id === 'string' && unitId(unitOf(r.id)) && typeof r.correct === 'boolean').sort((a, b) => num(a.time) - num(b.time));
  for (const r of done) {
    const id = r.id as string, ok = r.correct as boolean, at = num(r.time);
    if (/-T\d+$/.test(id)) tests[id] = { first: tests[id]?.first ?? ok, last: ok, at };
    else if (/-\d{3}$/.test(id) && UNITS[unitOf(id)].bank) { const b = bank[id]; bank[id] = { right: (b?.right ?? 0) + (ok ? 1 : 0), wrong: (b?.wrong ?? 0) + (ok ? 0 : 1), last: ok, ms: 4000, at }; }
  }
  return fixLearn({
    unit: x.last, recent: x.recent,
    // 旧版没记是什么时候听的、懂没懂
    // 自评能说的，不知道当时看没看中文，只算开过口
    clips: Object.fromEntries([...clips(x.heard).map((id) => [id, { heard: 1, at: 0 }] as const), ...clips(x.spoken).map((id) => [id, { heard: 1, at: 0, spoke: 1, cued: true }] as const)]),
    tests, bank,
    saved: list(x.saved).flatMap((s) => (isObj(s) && UNITS[unitOf(str(s.clip))]?.clips.some((c) => c.id === s.clip) ? [{ ...s, at: s.time, why: 'saved' }] : [])),
  });
}

/** 练过的小节 */
export function unitIds(l: Learn): Set<string> {
  return new Set([...Object.keys(l.units).filter((k) => l.units[k].listens > 0), ...Object.keys(l.clips).filter((k) => l.clips[k].heard > 0).map(unitOf), ...Object.keys(l.bank).map(unitOf)]);
}

const KINDS = ['listen', 'speak', 'quick', 'check', 'bank'];
/** 答题答到一半。只看样子对不对；题还在不在，用的时候再对着内容查 */
const halfOf = (x: Obj): Half | undefined => {
  const s = x.step, a = x.answers;
  if (!isObj(s) || !unitId(s.unit) || typeof s.why !== 'string' || !Array.isArray(a) || !a.every(isObj)) return;
  const row = (o: Obj) => typeof o.ask === 'string' && Number.isInteger(o.variant);
  const list = s.kind === 'quick' ? s.items : s.kind === 'check' ? s.tests : s.kind === 'bank' ? s.items : null;
  if (!Array.isArray(list) || !Number.isInteger(x.at) || (x.at as number) < 1 || (x.at as number) > list.length || a.length > (x.at as number)) return;
  if (!list.every((i) => (s.kind === 'quick' ? isObj(i) && row(i) : typeof i === 'string'))) return;
  if (!a.every((o) => typeof o.ok === 'boolean' && (s.kind === 'quick' ? row(o) : typeof o[s.kind === 'check' ? 'test' : 'item'] === 'string') && (s.kind === 'check' || typeof o.ms === 'number'))) return;
  return { step: s, at: x.at, answers: a } as unknown as Half;
};
/** 说到一半 */
const talkOf = (x: Obj): Talk | undefined => {
  const s = x.step, m = x.marks;
  if (!isObj(s) || !unitId(s.unit) || typeof s.clip !== 'string' || (s.from !== 'fresh' && s.from !== 'review') || typeof s.why !== 'string') return;
  if (!Number.isInteger(x.at) || (x.at as number) < 1 || !isObj(m) || !Object.entries(m).every(([k, v]) => /^\d+$/.test(k) && typeof v === 'boolean')) return;
  return { step: s, at: x.at, marks: m, looked: nats(x.looked) } as unknown as Talk;
};
/** 选了懂没懂、还没点下一步，或者答题、说一段做到一半。坏的只丢这一项 */
const pendingOf = (x: unknown): Pending | Half | Talk | undefined => {
  if (isObj(x) && isObj(x.step)) return x.step.kind === 'speak' ? talkOf(x) : halfOf(x);
  if (!isObj(x) || typeof x.clip !== 'string' || typeof x.aided !== 'boolean' || typeof x.at !== 'number') return;
  const feel = three(x.feel);
  return feel === undefined ? undefined : { clip: x.clip, feel, aided: x.aided, at: num(x.at) };
};
/** 半组练习：有一处对不上就整组不要 */
export function fixSession(x: unknown): Session | null {
  if (!isObj(x) || !unitId(x.unit) || !Array.isArray(x.done)) return null;
  const good = x.done.every((d) => {
    if (!isObj(d) || !isObj(d.step) || !isObj(d.result)) return false;
    const { step: s, result: r } = d, k = str(s.kind);
    if (!KINDS.includes(k) || r.kind !== k || !unitId(s.unit)) return false;
    if (k === 'listen') return typeof s.clip === 'string' && r.clip === s.clip && three(r.feel) !== undefined && [r.slow, r.skipped].every((x) => x === undefined || x === true);
    if (k === 'speak') return typeof s.clip === 'string' && r.clip === s.clip && Array.isArray(r.said) && (r.total === undefined || Number.isInteger(r.total)) && [r.hinted, r.bad].every((x) => x === undefined || Array.isArray(x));
    return Array.isArray(k === 'check' ? s.tests : s.items) && Array.isArray(r.answers) && r.answers.every(isObj);
  });
  return good ? trim({ unit: x.unit, startedAt: num(x.startedAt, Date.now()), done: x.done as Session['done'], from: level(x.from), pending: pendingOf(x.pending) }) : null;
}
