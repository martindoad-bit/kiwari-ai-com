// 【系统：学习记录｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/** 检查存下来的数据：坏的字段用默认值补，坏的条目扔掉，绝不让界面白屏。上两版的记录也从这里搬过来。 */
import { wordName } from '../engine/word';
import { LONGS, SCENES, sceneOf, UNITS, unitOf, wasAt } from '../content';
import type { Asked, AskState, BankState, Card, ClipState, Day, Filter, Learn, Level, Note, Pack, Pile, Place, Prefs, TestState, Want, Way } from '../types';

type Obj = Record<string, unknown>;
export const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
/** 第一次打开：哪里都行、基础和常见。他自己随时改 */
export const FILTER: Filter = { places: [], levels: [1, 2], fresh: false, order: 'mix' };
export const FLOW: Way = { loop: 'list', times: 1, gap: 0, mine: 'play', next: true, laps: 1, rest: 1 };
export const emptyLearn = (): Learn => ({ v: 15, filter: FILTER, mix: FILTER, spots: {}, groups: [], recent: [], clips: {}, book: [], packs: [], asks: {}, tests: {}, bank: {}, days: {}, stays: {}, cards: {}, blooms: {}, done: {}, tries: {}, prefs: { kana: true, zh: true, show: 'none', list: 'zh', speed: 1, pace: 'normal', level: 'easy', noise: true, way: FLOW, size: 0, book: { hide: 'none', by: 'new' } } });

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
/** 哪件事，什么时候 */
const times = (x: unknown) => Object.fromEntries(Object.entries(isObj(x) ? x : {}).filter((e): e is [string, number] => unitId(e[0]) && typeof e[1] === 'number'));
const time = (x: unknown) => (typeof x === 'number' && x > 0 ? num(x) || undefined : undefined);
/** 去掉没有值的可选字段 */
const trim = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
const isClip = (id: string) => UNITS[unitOf(id)]?.clips.some((c) => c.id === id) || LONGS.some((c) => c.id === id);

const clip = (o: Obj): ClipState => trim({ heard: nat(o.heard), at: num(o.at), passed: time(o.passed), later: time(o.later), sure: time(o.sure), stop: nat(o.stop) || undefined, stopAt: time(o.stopAt), studied: time(o.studied), said: time(o.said), saidN: nat(o.saidN) || undefined });
const ask = (o: Obj): AskState => ({ lv: level(o.lv), right: nat(o.right), wrong: nat(o.wrong), streak: Math.trunc(num(o.streak)), at: num(o.at) });
const test = (o: Obj): TestState => ({ first: o.first === true, last: o.last === true, at: num(o.at) });
const bank = (o: Obj): BankState => ({ right: nat(o.right), wrong: nat(o.wrong), last: o.last === true, ms: num(o.ms), at: num(o.at) });
const day = (o: Obj): Day => ({ clips: nat(o.clips), secs: nat(o.secs), study: nat(o.study), notes: nat(o.notes) });
const paceOf = (x: unknown): Prefs['pace'] => (x === 'slow' || x === 'fast' ? x : 'normal');
const KINDS: Asked[] = ['intent', 'yes', 'number', 'reply', 'hear', 'say', 'word', 'talk'];
/** 复习里的一样东西。键的写法见 types.ts */
const card = (o: Obj): Card => trim({
  from: o.from === 'lost' || o.from === 'drill' ? o.from : 'keep', at: num(o.at), step: Math.min(4, nat(o.step)), due: nat(o.due), off: time(o.off), src: str(o.src) || undefined, ja: str(o.ja) || undefined, saw: nat(o.saw) || undefined,
  tried: list(o.tried).filter(isObj).map((t) => trim({ day: nat(t.day), ok: t.ok === true, how: t.how === 'pick' ? 'pick' as const : 'self' as const, kind: KINDS.find((k) => k === t.kind), v: typeof t.v === 'number' ? nat(t.v) : undefined, at: str(t.at) || undefined, nth: typeof t.nth === 'number' ? nat(t.nth) : undefined, pace: paceOf(t.pace) })).slice(-160),
});
const want = (x: unknown): Want | null => (x === 1 || x === 2 || x === 3 || x === 4 || x === 'long' ? x : null);
const place = (x: unknown): Place | null => {
  if (!isObj(x) || !sceneNo(x.scene)) return null;
  // 后来自己开门的（银行从役所分出来）：记着的还是老地方，照现在的写
  const unit = unitId(x.unit) && (UNITS[x.unit].scene === x.scene || sceneOf(x.unit)?.no === x.scene) ? x.unit : null; return { scene: unit ? UNITS[unit].scene : x.scene, unit };
};
/** 挑哪些。没有的话从 V15 选的那一处、那个难度接过来 */
const filter = (x: unknown, old: unknown): Filter => {
  if (isObj(x)) return {
    places: [...new Set(list(x.places).filter((p): p is string => typeof p === 'string' && (unitId(p) || SCENES.some((s) => String(s.no) === p))))],
    levels: [...new Set(list(x.levels).map(want).filter((w) => w !== null))], fresh: x.fresh === true, order: x.order === 'seq' || x.order === 'rand' || x.order === 'met' ? x.order : 'mix',
  };
  const p = place(old), w = isObj(old) ? want(old.want) : null;
  return p && w ? { ...FILTER, places: [p.unit ?? String(p.scene)], levels: [w] } : FILTER;
};
const way = (x: unknown): Way => {
  if (!isObj(x)) return FLOW;
  return {
    loop: x.loop === 'clip' || x.loop === 'line' ? x.loop : 'list', times: x.times === 2 || x.times === 3 || x.times === 5 ? x.times : 1,
    gap: x.gap === 1 || x.gap === 1.5 || x.gap === 2 || x.gap === 'wait' ? x.gap : 0, mine: x.mine === 'quiet' || x.mine === 'after' ? x.mine : 'play', next: bool(x.next, true), laps: x.laps === 2 || x.laps === 3 ? x.laps : 1, rest: x.rest === 0 || x.rest === 2 ? x.rest : 1,
  };
};

/** V15 没有写哪些是 AI 写的，认得出来：AI 给的说法不带录音；问过的回答接在空一行后面；整句记的时候没有说明，有就是回答 */
const fromAi = (o: Obj, kind: Note['kind']) => o.own !== true && ((/^s:/.test(str(o.id)) && isObj(o.from) && !str(o.from.recording)) || str(o.why).includes('\n\n') || (kind === 'line' && !!str(o.why)));
/** 手帐怎么看 */
const view = (x: unknown): Prefs['book'] => (isObj(x) ? { hide: x.hide === 'ja' || x.hide === 'zh' ? x.hide : 'none', by: x.by === 'place' ? 'place' : 'new' } : { hide: 'none', by: 'new' });
/** 自己加的，没有原来的对话。可是 V15 见到 from.clip 是空的就把这一条扔掉，写给它的那份里占个位 */
const OWN = 'own';
const note = (x: unknown): Note[] => {
  if (!isObj(x) || !isObj(x.from)) return [];
  // V16 最早几版把 where、place 藏在 from.zh、from.line（号加一）里，让它们过得了 V15。存成那样的还要读得回来；借了录音的，zh 是那句的中文，不是地方
  const packed = x.from.clip === OWN, bare = packed && x.own !== true, hid = packed && !str(x.from.recording);
  const where = str(x.where) || (bare && hid ? str(x.from.zh) : ''), line = nat(x.from.line);
  const o: Obj = packed ? { ...x, own: true, where, place: x.place ?? (bare && line ? line - 1 : undefined), from: { ...x.from, clip: '', line: 0, zh: hid && str(x.from.zh) === where ? '' : x.from.zh } } : x;
  if (!str(o.id) || !str(o.ja) || !isObj(o.from) || !(str(o.from.clip) || o.own === true)) return [];
  const f = o.from, kind = o.kind === 'word' || o.kind === 'say' ? o.kind : 'line';
  return [trim({
    // 以前收藏的词，把给程序认的括号也存进去了：「5分（ごぶ）」
    id: str(o.id), kind, ja: o.id === `w:${str(o.ja)}` ? wordName(str(o.ja)) : str(o.ja), base: str(o.base) || undefined, ruby: str(o.ruby) || undefined, read: str(o.read) || undefined, zh: str(o.zh), why: str(o.why) || undefined, mine: str(o.mine) || undefined, own: o.own === true || undefined, where: str(o.where) || undefined, place: o.own === true && sceneNo(o.place) ? o.place : undefined, ai: o.ai === true || fromAi(o, kind) || undefined,
    from: trim({ clip: str(f.clip), line: nat(f.line), ja: str(f.ja), zh: str(f.zh), ruby: str(f.ruby) || undefined, recording: str(f.recording) }),
    at: num(o.at), known: time(o.known), again: nat(o.again),
  })];
};
const pack = (x: unknown): Pack[] => (isObj(x) && str(x.id) && str(x.name) ? [{ id: str(x.id), name: str(x.name).slice(0, 40), notes: [...new Set(list(x.notes).filter((n): n is string => typeof n === 'string'))], at: num(x.at) }] : []);
/** 同一条只留第一个 */
const once = <T extends { id: string }>(xs: T[]) => { const seen = new Set<string>(); return xs.filter((n) => !seen.has(n.id) && seen.add(n.id)); };
const places = (x: unknown) => { const seen = new Set<string>(); return list(x).flatMap((o) => { const p = place(o), k = p && `${p.scene}/${p.unit}`; return !p || seen.has(k!) ? [] : (seen.add(k!), [p]); }).slice(0, 6); };

/* ---------- 听、说各在几档（V19） ---------- */
type Grades = Pick<Prefs, 'grade' | 'sayGrade'>;
const step = (x: unknown): Prefs['grade'] => (x === 1 || x === 2 || x === 3 || x === 4 || x === 5 ? x : undefined);
/** 只留这两样，没定过的不写 */
export const gradesOf = (x: unknown): Grades => (isObj(x) ? trim({ grade: step(x.grade), sayGrade: step(x.sayGrade) }) : {});
/** 听的这一档，给旧版看的是哪一堆 */
export const pileFor = (g: NonNullable<Prefs['grade']>): Pile => (g <= 2 ? 'easy' : g <= 4 ? 'hard' : 'long');
/** 听的档变了，level 跟着 */
export const follow = (l: Learn, was: Learn): Learn => { const g = l.prefs.grade; return !g || g === was.prefs.grade || l.prefs.level === pileFor(g) ? l : { ...l, prefs: { ...l.prefs, level: pileFor(g) } }; };
/** 这份里没定过的，用 k 的补上 */
export const fillGrades = (l: Learn, k: Grades): Learn => { const g = { ...gradesOf(k), ...gradesOf(l.prefs) }; return g.grade === l.prefs.grade && g.sayGrade === l.prefs.sayGrade ? l : follow({ ...l, prefs: { ...l.prefs, ...g } }, l); };

/** 播放页的字给到哪。V15 的 show 说的是打开原文以后，不是这个；写给 V15 的那份里，这个叫 show16 */
const cover = (p: Obj): Prefs['show'] => { const s = p.show16 ?? (isObj(p.way) ? p.show : null); return s === 'ja' || s === 'zh' || s === 'cn' ? s : 'none'; };
export function fixLearn(x: unknown): Learn {
  const d = emptyLearn();
  if (!isObj(x)) return d;
  const p = isObj(x.prefs) ? x.prefs : {}, speed = num(p.speed, 1);
  return {
    v: 15, filter: filter(x.filter, x.range), mix: filter(x.mix, null), spots: Object.fromEntries(Object.entries(isObj(x.spots) ? x.spots : {}).flatMap(([k, v]) => { const { levels, fresh, order } = filter(v, null); return isObj(v) && SCENES.some((s) => String(s.no) === k) ? [[k, { levels, fresh, order }]] : []; })), groups: list(x.groups).flatMap((g) => (isObj(g) && isObj(g.filter) && str(g.name) ? [{ name: str(g.name).slice(0, 40), filter: filter(g.filter, null) }] : [])).slice(0, 12), recent: places(x.recent), clips: each(x.clips, clip), book: once(list(x.book).flatMap(note)), packs: once(list(x.packs).flatMap(pack)),
    asks: each(x.asks, ask), tests: each(x.tests, test), bank: each(x.bank, bank), days: each(x.days, day),
    stays: Object.fromEntries(Object.entries(each(x.stays, (o) => ({ clip: str(o.clip), line: nat(o.line), at: num(o.at) }))).filter(([, v]) => isClip(v.clip))),
    cards: Object.fromEntries(Object.entries(each(x.cards, card)).filter(([k]) => /^[ncqm]:/.test(k))),
    blooms: Object.fromEntries(Object.entries(isObj(x.blooms) ? x.blooms : {}).filter((e): e is [string, number] => /-Q\d+$/.test(e[0]) && typeof e[1] === 'number')),
    done: times(x.done), tries: times(x.tries),
    prefs: { kana: bool(p.kana, d.prefs.kana), zh: bool(p.zh, d.prefs.zh), show: cover(p), list: p.list === 'none' || p.list === 'ja' || p.list === 'cn' ? p.list : 'zh', speed: speed >= 0.5 && speed <= 2 ? speed : 1, pace: p.pace === undefined ? (speed < 0.95 ? 'slow' : speed > 1.1 ? 'fast' : 'normal') : paceOf(p.pace), level: p.level === 'hard' || p.level === 'long' ? p.level : 'easy', noise: bool(p.noise, d.prefs.noise), way: way(p.way), size: p.size === 1 || p.size === 2 ? p.size : 0, book: view(p.book), ...gradesOf(p) },
  };
}

/** 以前收藏的一句 → 手帐里的句子 */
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
    prefs: { kana: p.kana, zh, speed: p.speed, noise: p.noise } satisfies Record<keyof Omit<Prefs, 'grade' | 'sayGrade' | 'pace' | 'level' | 'show' | 'list' | 'way' | 'size' | 'book'>, unknown>,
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
/** 存着的播放列表里也有一份「挑哪些」，用同一套办法修 */
export const fixFilter = filter;

/* ---------- 跟 V15 来回 ---------- */
/** V15 认识的字段。别的都是 V16 才有的，V15 存一次就没了，回来的时候从自己那份补 */
const NOTE15: (keyof Note)[] = ['id', 'kind', 'ja', 'base', 'ruby', 'read', 'zh', 'why', 'mine', 'from', 'at', 'known', 'again'];
const CLIP15: (keyof ClipState)[] = ['heard', 'at', 'passed', 'later', 'studied', 'said', 'saidN'];
/** old 是 V15 的，只留它认识的；它不认识的用 mine 的 */
const mend = <T extends object>(old: T, mine: T, known: (keyof T)[]): T => {
  const on = new Set<string>(known as string[]), part = (o: T, want: boolean) => Object.entries(o).filter(([k]) => on.has(k) === want);
  return Object.fromEntries([...part(old, true), ...part(mine, false)]) as T;
};
/** 最近去过的地方。没有的话看最近听的是哪儿的 */
const lately = (l: Learn): Place | null => {
  if (l.recent[0]) return l.recent[0];
  const id = Object.keys(l.clips).filter(isClip).sort((a, b) => l.clips[b].at - l.clips[a].at)[0], no = id && (UNITS[unitOf(id)]?.scene ?? LONGS.find((c) => c.id === id)?.scene);
  return no === undefined || no === '' ? null : { scene: no, unit: null };
};
/** V15 一次只听一个地方、一个难度。正好挑了一处一档就是它，别的用最近去过的地方；没有它，V15 会当成第一次打开 */
function rangeOf(l: Learn): (Place & { want: Want }) | null {
  const { places: ps, levels } = l.filter, at = (p: string): Place => (unitId(p) ? { scene: UNITS[p].scene, unit: p } : { scene: Number(p), unit: null });
  const p = ps.length === 1 && levels.length === 1 ? at(ps[0]) : lately(l) ?? (ps[0] ? at(ps[0]) : null);
  return p && { ...p, want: levels[0] ?? 2 };
}
/** V15 的「打开原文时」，跟播放页的「字」是两回事，各记各的 */
export type Show15 = 'none' | 'ja' | 'zh';
export const showOf15 = (x: unknown): Show15 | null => { const s = isObj(x) && isObj(x.prefs) && !isObj(x.prefs.way) ? x.prefs.show : null; return s === 'none' || s === 'ja' || s === 'zh' ? s : null; };
/** 去过哪儿，写给旧版本看：它们只认得原来的号，16 号往后的会当成坏的扔掉 */
export const oldPlaces = (l: Learn) => { const at = <T extends Place>(p: T): T => ({ ...p, scene: (p.unit && sceneOf(p.unit)?.no) ?? wasAt(p.scene) }), r = rangeOf(l); return { recent: l.recent.map(at), range: r && at(r) }; };
/** 写给 V15 的那份。V16 认识的都带着：V16 的那份万一没了，从这里也读得全。复习的几样只在 V17、V16 那两份里，省点地方 */
export const toV15 = ({ cards: _c, stays: _s, blooms: _b, done: _d, tries: _t, ...l }: Learn, show: Show15) => ({
  ...l, ...oldPlaces(l as Learn), prefs: { ...l.prefs, show, show16: l.prefs.show },
  book: l.book.map((n) => (n.own ? { ...n, from: { ...n.from, clip: OWN } } : n)),
});
/** V15 用过以后回来：听过的、手帐、做过的题以它的为准（它删掉的不复活），它不认识的从自己那份补回来 */
export function fromV15(x: Obj, mine: Learn): Learn {
  const l = fixLearn(x);
  // V15 从来不写 filter：这是 V16 前几版写的，那时有的都在里面；后来才加的（spots……）它没写，还是自己的
  if (isObj(x.filter)) return { ...l, ...Object.fromEntries(Object.entries(mine).filter(([k]) => !(k in x))) };
  const none = (o: object) => !Object.keys(o).length;
  // 在 V15 里清空过：不留半截
  if (!l.book.length && [l.clips, l.asks, l.tests, l.bank, l.days].every(none)) return l;
  const notes = new Map(mine.book.map((n) => [n.id, n])), left = new Set(l.book.map((n) => n.id)), { kana, zh, speed, noise } = l.prefs;
  return {
    ...mine, recent: l.recent, asks: l.asks, tests: l.tests, bank: l.bank, days: l.days, prefs: { ...mine.prefs, kana, zh, speed, noise },
    // 里面的全在 V15 里删光了的那组，也不留空壳
    packs: mine.packs.filter((p) => !p.notes.some((id) => notes.has(id)) || p.notes.some((id) => left.has(id))),
    clips: Object.fromEntries(Object.entries(l.clips).map(([id, c]) => {
      const m = mine.clips[id]; if (!m) return [id, c];
      const { stop, stopAt, ...rest } = mend(c, m, CLIP15);
      // 在 V15 里从头听完了，就没有「停在哪」了
      return [id, c.heard > m.heard || !stop ? rest : { ...rest, stop, ...(stopAt ? { stopAt } : {}) }];
    })),
    book: l.book.map((n) => {
      const m = notes.get(n.id);
      // 日子不一样：是在 V15 里删了又重新记的
      if (!m || m.at !== n.at) return n;
      return { ...mend(n, m, NOTE15), ...(m.own ? { from: m.from } : {}), ...(m.ai || n.ai ? { ai: true as const } : {}) };
    }),
  };
}
/** V15 是从空的开始用的（那份当时没放下）：两边都留，同一段、同一条用新的 */
export function joinV15(x: Obj, mine: Learn): Learn {
  const l = fixLearn(x), clips = { ...mine.clips };
  for (const [id, c] of Object.entries(l.clips)) { const m = clips[id]; clips[id] = !m ? c : c.at > m.at ? { ...m, ...c, heard: m.heard + c.heard } : m; }
  return { ...mine, recent: l.recent.length ? l.recent : mine.recent, clips, book: once([...mine.book, ...l.book]).sort((a, b) => b.at - a.at), asks: { ...l.asks, ...mine.asks }, tests: { ...l.tests, ...mine.tests }, bank: { ...l.bank, ...mine.bank }, days: { ...l.days, ...mine.days } };
}

/* ---------- 跟 V16 来回 ---------- */
/** V16 用过以后回来：都以它的为准，它不认识的（复习的、停在哪、熟了的、快慢、放哪一堆、听说各几档）从自己那份补回来 */
export function fromV16(l: Learn, mine: Learn): Learn {
  // 在 V16 里清空过：不留半截
  if (!l.book.length && [l.clips, l.asks, l.tests, l.bank, l.days].every((o) => !Object.keys(o).length)) return l;
  const { cards, stays, blooms, done, tries } = mine;
  // 倍速在那边改过，就照改过的算是慢、平常还是快
  return { ...l, cards, stays, blooms, done, tries, prefs: { ...l.prefs, ...gradesOf(mine.prefs), level: mine.prefs.level, pace: l.prefs.speed === mine.prefs.speed ? mine.prefs.pace : l.prefs.pace } };
}
