/** 测试用：V15（提交 8695679）的 src/store/shape.ts 里检查记录的那一段，原样抄来，只补了类型。它存一次，就只剩它认识的字段 */
import { SCENES, UNITS } from '../content';
import type { AskState, BankState, ClipState, Day, Level, Note, TestState, Want } from '../types';

type Obj = Record<string, unknown>;
interface Range { scene: number; unit: string | null; want: Want }
interface Prefs { kana: boolean; zh: boolean; show: 'none' | 'ja' | 'zh'; speed: number; noise: boolean }
export interface Learn15 { v: 15; range: Range | null; recent: { scene: number; unit: string | null }[]; clips: Record<string, ClipState>; book: Note[]; asks: Record<string, AskState>; tests: Record<string, TestState>; bank: Record<string, BankState>; days: Record<string, Day>; prefs: Prefs }
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
export const emptyLearn15 = (): Learn15 => ({ v: 15, range: null, recent: [], clips: {}, book: [], asks: {}, tests: {}, bank: {}, days: {}, prefs: { kana: true, zh: true, show: 'ja', speed: 1, noise: true } });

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

export function fixLearn15(x: unknown): Learn15 {
  const d = emptyLearn15();
  if (!isObj(x)) return d;
  const p = isObj(x.prefs) ? x.prefs : {}, speed = num(p.speed, 1);
  return {
    v: 15, range: range(x.range), recent: places(x.recent), clips: each(x.clips, clip), book: once(list(x.book).flatMap(note)),
    asks: each(x.asks, ask), tests: each(x.tests, test), bank: each(x.bank, bank), days: each(x.days, day),
    prefs: { kana: bool(p.kana, d.prefs.kana), zh: bool(p.zh, d.prefs.zh), show: p.show === 'none' || p.show === 'zh' ? p.show : 'ja', speed: speed >= 0.5 && speed <= 2 ? speed : 1, noise: bool(p.noise, d.prefs.noise) },
  };
}
