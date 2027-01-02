/**
 * 下载：一个地方的录音、内容、画整个存进浏览器的缓存仓库，没网也能放。
 * 仓库单独一个（SAVED），平时听过的录音放在另一个、满了会挤掉旧的，这个不会。取的时候、满多少条，在 tools/sw.template.js 的 media()。
 * 存了哪些写在仓库自己里面（清单），仓库被清掉时清单也一起没了，不会对不上。
 * 清单有两种：整个地方的（saved/5.json、saved/5.3.json；单词和句子也算一处，saved/words.json），和挑着存的几段（saved/pick.json）。
 * 没点过下载的：单词、句子、话题、变形的内容由 tools/sw.template.js 留下，今天明天要用的声音由最底下的 carry() 先取来。
 */
import { useEffect, useSyncExternalStore } from 'react';
import { crowdFor } from './audio/crowd';
import { getClip, getUnit, MOVES, SCENES, soloIn, UNIT_ORDER, UNITS, unitOf, V } from './content';
import { getTopics } from './course';
import pictures from './data/pictures.json';
import sizes from './data/sizes.json';
import { clipsAt, headOf, isLong } from './engine';
import { dayNo } from './engine/day';
import { FLAGS } from './flags';
import { loadForms, type Of } from './forms/data';
import { getForms, getLearn, getMem, keep } from './store';
import { getLines, type Line } from './phrases/data';
import type { Clip, Unit } from './types';
import { getVocab, type Word } from './vocab/data';
import { clipArt, sceneArt } from './world';
import { unitArtOf } from './world/art';
import { picOf } from './world/cast';
import { thing } from './world/things';

/** 跟 tools/sw.template.js 里的一样，改名要一起改 */
export const SAVED = 'k16-saved';
/** 带着它去取，service worker 不插手，不会在平时的仓库里再存一份 */
const DIRECT = { headers: { 'X-Save': '1' } };

/** 单词和句子（连着话题、变形）也是一处：save([WORDS])、useSaved([WORDS])、drop([WORDS])，跟大场景一样用。它的「几段」是词书里的一张一张、句子的一组一组、一个一个话题、一种一种形 */
export const WORDS = 'words';
/** 它的内容是哪几个文件。跟 tools/offline-size.mjs、tools/sw.template.js 的 DAILY 一样 */
const WORD_FILES = ['vocab', 'phrases', 'topics', 'forms'];
/** V18 的课程，拿掉了。以前整个下过的，清单还叫这个名字，moveCourse() 把用得着的挪走 */
export const COURSE = 'course';
/** 大场景的号变成它里面的小节 */
const unitsIn = (place: string) => (UNITS[place] ? [place] : SCENES.find((s) => String(s.no) === place)?.units ?? []);
/** 列表里会出现哪几段，跟挑对话是同一条规则：长对话里有一截在这儿的也算 */
const clipsIn = clipsAt;
/** 一个地方都没挑 = 全部 */
const placesOf = (places: string[]) => (places.length ? [...new Set(places)] : SCENES.map((s) => String(s.no)));
/** 这几处一共几段 */
const countOf = (places: string[]) => clipsIn(places).length + (places.includes(WORDS) ? sizes.wordParts : 0);
/** 一段对话的录音大约一秒 11.7 KB（整段的一份，一句一句的一份）。随便挑 22 段，跟真的差不到一成 */
const RATE = 11.7;
/** 一共几段，大约多大（KB）。ids：只要这几段 */
export function sizeOf(places: string[], ids?: string[]): { clips: number; kb: number } {
  if (ids) return { clips: ids.length, kb: ids.reduce((n, id) => n + (headOf(id)?.sec ?? 60) * RATE, sizes.all) };
  const ps = placesOf(places);
  return { clips: countOf(places), kb: ps.reduce((n, p) => n + ((sizes as Record<string, number>)[p] ?? 0), sizes.all) };
}
/** 内容里所有的录音。跟 tools/offline-size.mjs 是同一条规则 */
export function soundsIn(x: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(x)) for (const y of x) soundsIn(y, out);
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if ((k === 'recording' || k === 'path') && typeof v === 'string') { if (v) out.add(v); } else soundsIn(v, out);
  return out;
}

/** 寺子屋里变形那两条的小图，data/pictures.json 里没有 */
const FORM_PICTURES = ['i-wen-note.webp', 'i-wen-point.webp'];
/** 哪儿都用得上的图：地图、底下三个标签、练完那一屏的画（data/pictures.json，加了新的固定小图要写进去，有测试），和每件事的小图。没有它们，断网打开是一片空地 */
export const PICTURES = [...new Set([...pictures, ...FORM_PICTURES, ...UNIT_ORDER.map((u) => `i-${thing(u).icon}.webp`)])];
const audio = (x: unknown) => [...soundsIn(x)].map((f) => `./audio/${f}`), json = (n: string) => `./content/${n}.json?v=${V}`;
/** 放这几段要用的画、头像、背景人声 */
const extras = (clips: Clip[]) => [...clips.map((c) => clipArt(c)), ...new Set(clips.flatMap((c) => c.lines.map((l) => picOf(c, l))).map((f) => f && `./art/${f}.webp`)), ...new Set(clips.filter((c) => c.noise === 1).map((c) => crowdFor(c.lv)))].filter((x): x is string => !!x);
/** 存哪儿都要带上的：词典、目录、搜索用的句子、地图 */
const BASE = [...['words', 'grammar', 'index', 'asks', 'search'].map(json), ...PICTURES.map((x) => `./art/${x}`)];
/** 只存一段要哪些。内容放第一个，看它就知道是哪一版的 */
const filesOf = (c: Clip) => [...new Set([json(isLong(c.id) ? 'long' : unitOf(c.id)), ...audio(c), ...extras([c]), ...(isLong(c.id) ? [json('details')] : [])])];
/** 一个词要的声音：它自己、例句。一句话要的：它自己、该怎么回。错的回答不出声 */
const wordSounds = (w: Word) => audio(w), lineSounds = (l: Line) => audio([{ recording: l.recording }, l.back?.ok]);
/** 要存的一组：一段对话（clip）的录音，或者内容、问法、题、画。有 clip 的才算进「存了几段」 */
interface Batch { files: string[]; clip?: string }
/** 内容从哪儿读：平常照旧，搬清单的时候读存着的那一版 */
interface Read { unit(id: string): Promise<Unit>; clip(id: string): Promise<Clip | null> }
/** 单词和句子：句子一组一份，词照词书的先后一张一份，再是话题，一个一份，最后是变形，一种形一份。只存了一半的，前面几份是全的 */
async function wordBatches(): Promise<Batch[]> {
  const [{ books, words }, { groups, lines }, topics, bent] = await Promise.all([getVocab(), getLines(), getTopics(), loadForms()]);
  return [
    { files: [...WORD_FILES.map(json), ...BASE] },
    ...groups.map((g) => ({ clip: `line/${g.id}`, files: g.lines.flatMap((id) => lineSounds(lines[id])) })),
    ...books.flatMap((b) => b.sets.map((x, i) => ({ clip: `word/${b.id}/${i}`, files: x.words.flatMap((id) => wordSounds(words[id])) }))),
    ...topics.map((t) => ({ clip: `topic/${t.id}`, files: audio(t) })),
    // 讲解里的、练的句子，每个词的原形和变好的样子。好几种形都要的，只存一份
    ...bent.forms.map((f) => ({ clip: `form/${f.id}`, files: audio([f.use, bent.lines.filter((l) => l.form === f.id), bent.words.filter((w) => w.of === f.of).map((w) => [{ recording: w.recording }, w.shapes[f.id]])]) })),
  ];
}
async function batchesOf(place: string, read: Read = { unit: getUnit, clip: getClip }): Promise<Batch[]> {
  if (place === WORDS) return wordBatches();
  const us = unitsIn(place), units: Unit[] = [], longs: Clip[] = [];
  for (const u of us) units.push(await read.unit(u));
  for (const l of clipsIn([place]).filter((c) => isLong(c.id))) { const c = await read.clip(l.id); if (c) longs.push(c); }
  const clips = [...units.flatMap((u) => u.clips), ...longs], art = [...us.map((u) => sceneArt(UNITS[u].scene)).filter((x): x is string => !!x), ...us.map((u) => unitArtOf(u)).filter((x): x is string => !!x).map((x) => `./art/${x}.webp`)];
  // 内容先存：哪怕只存了一半，存好的那几段也放得出来
  return [
    { files: [...us.map(json), ...(longs.length ? ['long', 'details'].map(json) : []), ...BASE] },
    ...clips.map((c) => ({ clip: c.id, files: audio(c) })),
    { files: [...new Set([...audio(units.map((u) => [u.asks, u.say, u.keywords, u.tests, u.bank])), ...art, ...extras(clips)])] },
  ];
}

/* ---------- 现在怎么样 ---------- */
export interface Saved {
  /** look 还在看存了没有；none 没存；some 存了一部分；busy 正在存；done 都存好了 */
  at: 'look' | 'none' | 'some' | 'busy' | 'done';
  clips: number; all: number;
  /** 为什么停下的：没网；放不下，还差几 KB */
  why?: 'offline' | 'full'; need?: number;
  /** 是连着这几个地方一起存的，不能单独删 */
  inside?: string[];
  /** 有自己的清单，删得掉。没有的：这里有几段是单独挑着存的 */
  own?: true;
}
/** ids：存齐了的几段 */
interface List { v: string; done: boolean; clips: number; all: number; files: string[]; ids?: string[] }
/** 挑着存的：每一段要哪些文件（开始存的时候就写上，删的时候才不会漏），存齐了的是哪几段 */
interface Picks { base: string[]; of: Record<string, string[]>; got: string[] }
const states = new Map<string, Saved>(), subs = new Set<() => void>(), jobs = new Map<string, AbortController>();
/** 变了几次。下载页一次看很多个，看它就知道要不要重画 */
let turns = 0;
subs.add(() => { turns++; });
const set = (key: string, s: Saved) => { states.set(key, s); subs.forEach((f) => f()); };
const keyOf = (places: string[], ids?: string[]) => (ids ? `|${[...ids].sort().join()}` : placesOf(places).join());
/** 正在存的那一批里包着这几段：一边存一边听，「没听过的」会越来越少，进度不能因此不见 */
const inJob = (key: string): string | undefined => { if (jobs.has(key)) return key; if (key[0] !== '|') return undefined; const ids = key.slice(1).split(','); return [...jobs.keys()].find((k) => { if (k[0] !== '|') return false; const all = new Set(k.slice(1).split(',')); return ids.every((x) => all.has(x)); }); };
/** 没网时从仓库里取录音的是 service worker。它没装好，存了也放不出来，就不能写「没网也能听」 */
let works = false;
const canSave = () => works;
export const useCanSave = () => useSyncExternalStore(watch, canSave);
if (typeof caches !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) void navigator.serviceWorker.ready.then(() => { works = true; subs.forEach((f) => f()); void lookAgain(); });
/** 整个存好了的几处；存着的每一段，不管是跟着地方存的还是挑着存的 */
let kept: string[] = [], have: ReadonlySet<string> = new Set();
/** 整个地方没存、只存了里面一件事的；一段一段挑着存、哪个地方都不包着的 */
let parts: string[] = [], loose: string[] = [];
const idsIn = (p: string) => clipsIn([p]).map((c) => c.id);
/** 这份清单里真的存着哪几段对话（词书、句子、话题，还有以前课程的小节，都不是对话，不算）。早先整个下好的没记是哪几段，就当全在；not：后来才搬来的几件，那时候没有它们 */
const idsOf = (p: string, l: List, not: string[] = []): string[] => (p === COURSE || p === WORDS ? (l.ids ?? []).filter((id) => headOf(id)) : l.ids) ?? (l.done ? clipsIn(unitsIn(p).filter((u) => !not.includes(u))).map((c) => c.id) : []);

const listUrl = (name: string) => new URL(`./saved/${name}.json`, document.baseURI).href, full = (f: string) => new URL(f, document.baseURI).href;
const readJson = async <T>(c: Cache, name: string): Promise<T | null> => { try { const r = await c.match(listUrl(name)); return r ? await r.json() as T : null; } catch { return null; } };
const writeJson = (c: Cache, name: string, x: List | Picks) => c.put(listUrl(name), new Response(JSON.stringify(x), { headers: { 'Content-Type': 'application/json' } }));
/** 抽几个看看录音真的在不在：浏览器自己会清东西 */
const there = async (c: Cache, files: string[]) => { const n = files.length; for (const i of [0, n >> 1, n - 1]) if (files[i] && !(await c.match(files[i]))) return false; return true; };
/** 一个地方的清单 */
const readList = async (c: Cache, place: string): Promise<List | null> => { const l = await readJson<List>(c, place); return l?.done && !(await there(c, l.files)) ? { ...l, done: false, ids: [] } : l; };
const readPicks = async (c: Cache): Promise<Picks | null> => { const p = await readJson<Picks>(c, 'pick'); return p && p.got.length && !(await there(c, [p.of[p.got[0]]?.[1], p.of[p.got.at(-1)!]?.at(-1)].filter((x): x is string => !!x))) ? { ...p, got: [] } : p; };
/** 仓库里所有的清单 */
interface All { lists: Map<string, List>; picks: Picks | null }
async function readAll(c: Cache): Promise<All> {
  const lists = new Map<string, List>();
  for (const r of await c.keys()) { const p = /\/saved\/([\d.]+|words|course)\.json$/.exec(new URL(r.url).pathname)?.[1], l = p && await readList(c, p); if (p && l) lists.set(p, l); }
  return { lists, picks: await readPicks(c) };
}
/**
 * 有几件事换了地方（data/places.json）：以前跟着老地方下的，把它们那份从老地方的清单里分到新地方去，录音不用再下，各删各的。
 * 只有清单在动，一个文件都不丢；分到一半关了页面，下次再分一遍也一样
 */
export async function splitLists(c: Cache) {
  const bare = (f: string) => f.split('?')[0], needs = (bs: Batch[]) => new Set(bs.flatMap((b) => b.files).map((f) => bare(full(f)))), content = (u: string) => full(`./content/${u}.json`);
  for (const { from, to, units } of MOVES) {
    const place = String(to), old = String(from);
    // 单独存过这一件、那个地方又只有它的，就是那个地方
    const solo = soloIn(to), one = solo && await readJson<List>(c, solo);
    if (one) { if (!(await readJson<List>(c, place))) await writeJson(c, place, one); await c.delete(listUrl(solo)); }
    const l = await readJson<List>(c, old), had = new Map((l?.files ?? []).map((f) => [bare(f), f]));
    if (l && units.some((u) => had.has(content(u)))) {
      const json = async <T>(n: string): Promise<T | null> => { const f = had.get(content(n)), r = f && await c.match(f); return r ? await r.json() as T : null; }, longs = await json<Clip[]>('long');
      const read: Read = { unit: async (u) => await json<Unit>(u) ?? getUnit(u), clip: async (id) => longs?.find((x) => x.id === id) ?? getClip(id) };
      const mine: Batch[] = []; for (const u of units) mine.push(...await batchesOf(u, read));
      const rest = needs(await batchesOf(old, read)), take = needs(mine), now = await readJson<List>(c, place), all = idsIn(place);
      const got = (b: Batch) => !!b.clip && (l.done && !l.ids ? b.files.every((f) => had.has(bare(full(f)))) : !!l.ids?.includes(b.clip));
      const ids = [...new Set([...mine.flatMap((b) => (got(b) ? [b.clip!] : [])), ...now ? idsOf(place, now, units) : []])], done = l.done && (!now || now.done) && all.every((id) => ids.includes(id));
      await writeJson(c, place, { v: now && now.v !== l.v ? '' : l.v, done, clips: ids.length, all: all.length, ids, files: [...new Set([...[...take].flatMap((f) => had.get(f) ?? []), ...now?.files ?? []])] });
      const left = new Set(idsIn(old)), kept = l.ids?.filter((id) => left.has(id));
      await writeJson(c, old, { ...l, ...(kept ? { ids: kept, clips: kept.length } : {}), all: left.size, files: l.files.filter((f) => !take.has(bare(f)) || rest.has(bare(f))) });
    }
    // 新地方以前就整个下好了，搬来的这件还没有：照「有更新」算，点一下只下它
    const now = await readJson<List>(c, place), its = new Set(now?.files.map(bare));
    if (now?.done && now.v && units.some((u) => !its.has(content(u)))) await writeJson(c, place, { ...now, v: '', ids: idsOf(place, now, units) });
  }
}
let split: Promise<void> | null = null;
/** 打开仓库。头一回先把清单分好 */
const open = async () => { if (!works || !(await caches.has(SAVED).catch(() => false))) return null; const c = await caches.open(SAVED); await (split ??= splitLists(c).catch(() => { split = null; })); return c; };
async function lookAgain(but?: string) {
  const c = await open(), found: All = c ? await readAll(c) : { lists: new Map(), picks: null }, { lists, picks } = found;
  const listed = new Set([...lists].flatMap(([p, l]) => (l.done ? idsOf(p, l) : [])));
  parts = [...lists.keys()].filter((p) => UNITS[p] && !lists.get(String(UNITS[p].scene))?.done); loose = (picks?.got ?? []).filter((id) => !listed.has(id));
  const now = [...lists].filter(([, l]) => l.done).map(([p]) => p), ids = new Set([...lists].flatMap(([p, l]) => idsOf(p, l)).concat(picks?.got ?? []));
  if (now.join() !== kept.join() || ids.size !== have.size || [...ids].some((x) => !have.has(x))) { kept = now; have = ids; }
  subs.forEach((f) => f());
  for (const k of [...states.keys()]) if (k !== but) { const [ps, only] = k.split('|'); void look(ps ? ps.split(',') : [], only?.split(','), found); }
}

/** 下好单词和句子以后，里面又多了几份（后来才有的变形）：照「有更新」算，点一下只下多的 */
const short = (p: string, l: List) => p === WORDS && l.clips < sizes.wordParts;
/** 看看存了没有。正在存的不动 */
export async function look(places: string[], ids?: string[], found?: All) {
  const key = keyOf(places, ids), want = ids ?? clipsIn(places).map((c) => c.id), all = ids?.length ?? countOf(places);
  if (jobs.has(key)) return;
  const c = await open(); if (!c) { set(key, { at: 'none', clips: 0, all }); return; }
  const { lists, picks } = found ?? await readAll(c), whole = [...lists].filter(([p, l]) => l.done && l.v === V && !short(p, l)).map(([p, l]) => [p, new Set(idsOf(p, l))] as const);
  const got = new Set([...[...lists].flatMap(([p, l]) => idsOf(p, l)), ...picks?.got ?? []]), clips = want.filter((x) => got.has(x)).length + (!ids && places.includes(WORDS) ? lists.get(WORDS)?.ids?.length ?? 0 : 0);
  let done: boolean, own: boolean, inside: string[] | undefined;
  if (ids) {
    // 内容换过一版的，录音可能多了，要再对一遍
    const mine = new Set(picks?.got.filter((x) => picks.of[x]?.[0]?.endsWith(`v=${V}`))), left = ids.filter((x) => !mine.has(x));
    done = all > 0 && left.every((x) => whole.some(([, s]) => s.has(x))); own = ids.some((x) => picks?.of[x]);
    if (done && !own) inside = whole.filter(([, s]) => ids.some((x) => s.has(x))).map(([p]) => p);
  } else {
    const ps = placesOf(places), by = ps.map((p) => (whole.some(([x]) => x === p) ? p : UNITS[p] && whole.some(([x]) => x === String(UNITS[p].scene)) ? String(UNITS[p].scene) : null));
    done = by.every((x) => x !== null); own = ps.some((p) => lists.has(p));
    if (done && !own) inside = [...new Set(by as string[])];
  }
  // 整个大场景都存了，里面一件事就只写它：不把别的地方也列出来
  if (inside && inside.length > 1) inside = inside.filter((p) => !UNITS[p] || !inside!.includes(String(UNITS[p].scene)));
  if (!jobs.has(key)) set(key, { at: done ? 'done' : clips || own ? 'some' : 'none', clips, all, ...(inside ? { inside } : {}), ...(own ? { own } : {}) });
}
const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** 不写地方：整个存好了的有哪几处（「5」「5.3」「words」）；写了：这几处存得怎么样了；再写 ids：只看这几段 */
export function useSaved(): string[];
export function useSaved(places: string[], ids?: string[]): Saved;
export function useSaved(places?: string[], ids?: string[]): Saved | string[] {
  const key = places ? keyOf(places, ids) : '';
  // 挑法换来换去，用过的不留着：每次再看都要跟着看一遍
  useEffect(() => { if (!places) return; void look(places, ids); return () => { if (ids && !jobs.has(key)) states.delete(key); }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return useSyncExternalStore<Saved | string[]>(watch, () => (places ? states.get(inJob(key) ?? key) ?? LOOK : kept));
}
const LOOK: Saved = { at: 'look', clips: 0, all: 0 };
/** 下载页用：每个地方存得怎么样了。仓库里几千个文件，只翻一遍 */
export interface Shelf { places: { place: string; saved: Saved }[]; /** 单词和句子，place 写 WORDS。没有画，名字也不在地方的名册里，所以不混在 places 里 */ words: Saved; /** 挑着存的几段 */ loose: string[] }
export function useShelf(): Shelf {
  useEffect(() => { for (const p of [WORDS, ...SCENES.map((s) => String(s.no))]) if (!states.has(p)) states.set(p, LOOK); void lookAgain(); }, []);
  useSyncExternalStore(watch, () => turns);
  useEffect(() => { for (const p of parts) if (!states.has(p)) void look([p]); });
  return { places: [...SCENES.map((s) => String(s.no)), ...parts].map((place) => ({ place, saved: states.get(place) ?? LOOK })), words: states.get(WORDS) ?? LOOK, loose };
}
/** 存着的每一段：跟着地方存的、存了一半的、挑着存的，都算 */
export const useSavedClips = (): ReadonlySet<string> => useSyncExternalStore(watch, () => have);
/** 这一段存着，没网也放得出来 */
export const isStored = (id: string) => have.has(id);
/** 没网时，这张列表里存着的几段。有网，或者一段都没存：原样还回去 */
export const stored = (ids: string[], online = navigator.onLine): string[] => { if (online || !have.size) return ids; const x = ids.filter((id) => have.has(id)); return x.length ? x : ids; };

/* ---------- 下 ---------- */
/** 同时取几个；一个等多久、试几次 */
const LANES = 4, WAIT = 30_000, TRIES = 3;
class Stop extends Error { constructor(public why: 'offline' | 'full') { super(why); } }
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** 网上没有这个文件时返回 false，不算在清单里 */
async function fetchOne(c: Cache, url: string, signal: AbortSignal): Promise<boolean> {
  if (await c.match(url)) return true;
  // 平时听过、已经在手机里的，抄一份就行
  const had = await caches.match(url);
  let r = had;
  for (let i = 1; !r; i++) {
    if (signal.aborted) return true;
    const one = new AbortController(), end = () => one.abort(), t = setTimeout(end, WAIT); signal.addEventListener('abort', end);
    try { const x = await fetch(url, { ...DIRECT, signal: one.signal }); if (x.status === 404) return false; if (x.status !== 200) throw new Error(String(x.status)); r = new Response(await x.blob(), { headers: { 'Content-Type': x.headers.get('Content-Type') ?? 'audio/mpeg' } }); }
    catch { if (signal.aborted) return true; if (i >= TRIES || !navigator.onLine) throw new Stop('offline'); await pause(800 * i); }
    finally { clearTimeout(t); signal.removeEventListener('abort', end); }
  }
  try { await c.put(url, r); } catch { throw new Stop('full'); }
  return true;
}
/** 还剩多少地方（KB）。问不出来就当够 */
async function room(): Promise<number> { try { const e = await navigator.storage.estimate(); return e.quota ? (e.quota - (e.usage ?? 0)) / 1024 : Infinity; } catch { return Infinity; } }

/** 挑着存的清单：几件事同时在改时，一个一个来 */
let turn: Promise<unknown> = Promise.resolve();
const editPicks = (c: Cache, f: (p: Picks) => void): Promise<void> => {
  const go = async () => { const p = await readJson<Picks>(c, 'pick') ?? { base: [], of: {}, got: [] }; f(p); if (Object.keys(p.of).length) await writeJson(c, 'pick', p); else await c.delete(listUrl('pick')); }, x = turn.then(go);
  turn = x.catch(() => {}); return x;
};
/** 开始存，或者接着存。存过的跳过去。ids：只存这几段 */
export async function save(places: string[], ids?: string[]) {
  const key = keyOf(places, ids), { clips: all, kb } = sizeOf(places, ids);
  if (jobs.has(key)) return;
  const ctl = new AbortController(), { signal } = ctl; jobs.set(key, ctl); keep();
  const was = states.get(key), base = was?.at === 'some' ? was.clips : 0;
  // 接着存的时候，先把存过的过一遍，数字不往回跳
  let clips = 0; const busy = () => { if (!signal.aborted) set(key, { at: 'busy', clips: Math.max(base, clips), all }); };
  busy();
  let stop: Stop | null = null; const seen = new Set<string>();
  /** 一组文件，同时取几个。返回网上没有的 */
  const take = async (c: Cache, files: string[]) => { const queue = [...files], lost: string[] = []; await Promise.all(Array.from({ length: LANES }, async () => { for (let u = queue.shift(); u && !signal.aborted; u = queue.shift()) if (!(await fetchOne(c, u, signal))) lost.push(u); })); return lost; };
  const tooBig = () => { throw new Stop('full'); }, offline = () => { throw new Stop('offline'); };
  try {
    await moving;
    const c = await caches.open(SAVED), left = kb * (1 - base / Math.max(1, all)), free = await room();
    if (free < left * 1.05) throw new Stop('full');
    if (ids) await savePicks(c); else for (const p of placesOf(places)) { await savePlace(c, p); if (signal.aborted) break; }
  } catch (e) { stop = e instanceof Stop ? e : new Stop(navigator.onLine ? 'full' : 'offline'); ctl.abort(); }
  jobs.delete(key); clips = Math.max(base, clips);
  if (stop) set(key, { at: clips ? 'some' : 'none', clips, all, own: true, ...(stop.why === 'offline' ? { why: 'offline' } : { why: 'full', need: Math.ceil(kb * (1 - clips / Math.max(1, all))) }) });
  else await look(places, ids);
  await lookAgain(key);

  async function savePlace(c: Cache, p: string) {
    const batches = await batchesOf(p).catch(offline), files = [...new Set(batches.flatMap((b) => b.files))].map(full), total = batches.filter((b) => b.clip).length, old = await readList(c, p);
    const lost = new Set<string>(), mine: string[] = [];
    const write = (done: boolean) => writeJson(c, p, { v: V, done, clips: mine.length, all: total, ids: [...new Set([...mine, ...(done ? [] : old?.ids ?? [])])], files: [...new Set([...files, ...(done ? [] : old?.files ?? [])])].filter((u) => !lost.has(u)) }).catch(tooBig);
    await write(false);
    for (const b of batches) {
      for (const u of await take(c, b.files.map(full))) lost.add(u);
      if (signal.aborted) break;
      if (b.clip) { mine.push(b.clip); seen.add(b.clip); clips = seen.size; busy(); if (mine.length % 5 === 0) await write(false); }
    }
    await write(!signal.aborted);
    if (signal.aborted) return;
    // 上一版的内容、换掉了的录音，新的存齐了再丢
    const now = new Set(files); await sweep(c, (old?.files ?? []).filter((u) => !now.has(u)));
  }
  async function savePicks(c: Cache) {
    const list = (await Promise.all(ids!.map((id) => getClip(id))).catch(offline)).filter((x): x is Clip => !!x), of = Object.fromEntries(list.map((x) => [x.id, filesOf(x).map(full)])), had = Object.values((await readPicks(c))?.of ?? {}).flat();
    await editPicks(c, (p) => { p.base = BASE.map(full); for (const id in of) p.of[id] = [...new Set([...of[id], ...p.of[id] ?? []])]; }).catch(tooBig);
    await take(c, BASE.map(full));
    let fresh: string[] = []; const write = () => { const now = fresh; fresh = []; return editPicks(c, (p) => { for (const id of now) { p.of[id] = of[id]; p.got = [...new Set([...p.got, id])]; } }).catch(tooBig); };
    for (const { id } of list) {
      if (signal.aborted) break;
      const lost = await take(c, of[id]); if (signal.aborted) break;
      of[id] = of[id].filter((u) => !lost.includes(u)); fresh.push(id); seen.add(id); clips = seen.size; busy(); if (fresh.length === 5) await write();
    }
    await write(); if (!signal.aborted) await sweep(c, had);
  }
}
/** 停下。存好的留着，下次接着 */
export const pauseSave = (places: string[], ids?: string[]) => { jobs.get(inJob(keyOf(places, ids)) ?? '')?.abort(); };
/** 丢掉这些文件，清单上还有的留着 */
async function sweep(c: Cache, files: Iterable<string>) {
  const gone = new Set(files); if (!gone.size) return;
  const { lists, picks } = await readAll(c), stay = new Set([...[...lists.values()].flatMap((l) => l.files), ...picks ? [...picks.base, ...Object.values(picks.of).flat()] : []]);
  await Promise.all([...gone].filter((f) => !stay.has(f)).map((f) => c.delete(f)));
}
/** 从手机里删掉，别的地方也要用的录音留着。删整个地方的时候，这里挑着存的几段也一起；写了 ids：只删挑着存的这几段 */
export async function drop(places: string[], ids?: string[]) {
  const key = keyOf(places, ids), ps = ids ? [] : placesOf(places), out = new Set(ids ?? clipsIn(places).map((c) => c.id)); jobs.get(key)?.abort(); await moving;
  const c = await caches.open(SAVED), gone: string[] = [];
  for (const p of ps) { gone.push(...(await readList(c, p))?.files ?? []); await c.delete(listUrl(p)); }
  await editPicks(c, (p) => { for (const id of Object.keys(p.of)) if (out.has(id)) { gone.push(...p.of[id]); delete p.of[id]; } p.got = p.got.filter((id) => p.of[id]); if (!Object.keys(p.of).length) gone.push(...p.base); });
  await sweep(c, gone);
  if (!(await c.keys()).length) await caches.delete(SAVED);
  await look(places, ids); await lookAgain(key);
}

/* ---------- 以前下过课程的 ---------- */
let moving: Promise<void> | null = null;
/**
 * 课程拿掉了，它的声音多半还用得着：单词、句子、话题要的，记到 saved/words.json 里，接着下只下缺的；学完去听的那几段对话，算挑着存的，照样能听、能删。
 * 剩下的清掉。要先读得到现在的内容才动手；做到一半关了页面，课程的清单还在，下次再来一遍也一样
 */
export function moveCourse(): Promise<void> {
  // 正下着、删着的时候不动；这边一开始，那边就等着（save、drop 里的 await moving）
  if (!works || (!moving && jobs.size)) return Promise.resolve();
  return moving ??= move().catch(() => false).then((did) => { moving = null; if (did) return lookAgain(); });
}
/** 挪了没有 */
async function move(): Promise<boolean> {
  if (!(await caches.has(SAVED))) return false;
  const c = await caches.open(SAVED), old = await readJson<List>(c, COURSE), bare = (f: string) => f.split('?')[0]; if (!old) return false;
  // 清单上写着的，不一定下到了：看真有的
  const real = new Set((await c.keys()).map((r) => r.url)), had = new Map(old.files.filter((f) => real.has(f)).map((f) => [bare(f), f])), of = (files: string[]) => [...new Set(files.flatMap((f) => had.get(bare(full(f))) ?? []))];
  const all = await wordBatches(), before = await readAll(c), others = new Set([...[...before.lists].flatMap(([p, l]) => (p === COURSE ? [] : idsOf(p, l))), ...before.picks?.got ?? []]);
  // 对话读存着的那一版：不用网，跟存着的声音也一定对得上
  const read = async <T>(n: string): Promise<T | null> => { const f = had.get(bare(full(json(n)))), r = f && await c.match(f); return r ? await r.json() as T : null; }, clips: Clip[] = [];
  for (const id of old.ids ?? []) { if (!headOf(id) || others.has(id)) continue; const x = (isLong(id) ? await read<Clip[]>('long') : (await read<Unit>(unitOf(id)))?.clips)?.find((y) => y.id === id); if (x && audio(x).every((f) => had.has(full(f)))) clips.push(x); }
  // 都读到了，才开始写
  const now = before.lists.get(WORDS), ids = all.flatMap((b) => (b.clip && b.files.every((f) => had.has(full(f))) ? [b.clip] : [])), files = of(all.flatMap((b) => b.files));
  if (!now?.done && files.some((f) => f.endsWith('.mp3'))) { const mine = [...new Set([...ids, ...now?.ids ?? []])]; await writeJson(c, WORDS, { v: '', done: false, clips: mine.length, all: all.filter((b) => b.clip).length, ids: mine, files: [...new Set([...files, ...now?.files ?? []])] }); }
  if (clips.length) await editPicks(c, (p) => { p.base = [...new Set([...p.base, ...of(BASE)])]; for (const x of clips) { p.of[x.id] = of(filesOf(x)); p.got = [...new Set([...p.got, x.id])]; } });
  const { lists, picks } = await readAll(c); lists.delete(COURSE);
  const stay = new Set([...[...lists.values()].flatMap((l) => l.files), ...picks ? [...picks.base, ...Object.values(picks.of).flat()] : []]);
  for (const f of old.files) if (!stay.has(f)) await c.delete(f);
  return c.delete(listUrl(COURSE));
}

/* ---------- 没点下载的：趁有网，先备好 ---------- */
/** 一回最多取几条，一条十来 KB：单词、句子一份，变形一份，各数各的，谁攒得多也不让另一份等着。没取完的，下回接着 */
const MOST = 120;
/** 今天明天要用的声音，要紧的在前：今天到日子的、今天的新的、明天的。明天出门的时候可能已经没网了。省得他点了「再学」没有声音，新的多备一天的份 */
async function comingUp(): Promise<string[]> {
  const [words, lines, { due }] = await Promise.all([import('./vocab'), import('./phrases'), import('./memory')]), box = getMem(), learn = getLearn(), today = dayNo(Date.now()), out: string[] = [];
  const vocab = FLAGS.words ? await words.getVocab() : null, base = await lines.getLines();
  for (const day of [today, today + 1]) {
    // 他自己收来的句子也在这里：题要的内容，getOwn 会读一遍，也就留下了
    const own = await lines.getOwn(learn, box, day, base), all = { ...base, own }, more = day > today;
    if (vocab) out.push(...words.dues(box, vocab, day, due).flatMap((id) => wordSounds(vocab.words[id])));
    out.push(...lines.dues(box, all, day).filter((id) => FLAGS.lines || !id.startsWith('s:')).flatMap((id) => (Object.hasOwn(base.lines, id) ? lineSounds(base.lines[id]) : own.lines[id] ? audio(own.lines[id]) : [])));
    if (vocab) out.push(...words.news(box, vocab, today, more ? box.set.words : 0).flatMap((id) => wordSounds(vocab.words[id])));
    if (FLAGS.lines) out.push(...lines.news(box, base, today, more ? box.set.lines : 0).flatMap((id) => lineSounds(base.lines[id])));
  }
  return [...new Set(out)];
}
/** 变形的题是当场随机出的。照它自己的规矩先走几趟，一趟连着几组，中间错几题（错了的会再来），碰到哪些声音就备哪些：坐车练三组，九成多都有声音 */
const WALKS = 3, GROUPS = 3, MISS = 6;
/** 今天明天练变形要用的：几张小图；题的声音；头一回碰到的形，讲解里的句子和例词；看中文说的那几个词 */
async function formsUp(): Promise<string[]> {
  if (!FLAGS.forms) return [];
  const [{ canSay, group, says }, data] = await Promise.all([import('./forms'), loadForms()]), words = new Map(data.words.map((w) => [w.id, w])), today = dayNo(Date.now()), out: unknown[] = [];
  const lesson = (id: string) => { const f = data.forms.find((x) => x.id === id)!; return [f.use, f.rules.map((r) => r.eg.slice(0, r.ends.length).map((w) => words.get(w)?.shapes[id] ?? { recording: words.get(w)?.recording }))]; };
  for (const day of [today, today + 1]) for (const of of ['verb', 'adj'] satisfies Of[]) for (let i = 0; i < WALKS; i++) {
    const now = getForms(), box = { ...now, tries: { ...now.tries } }; let at = Math.floor(Date.now() / 1000) + (day - today) * 86_400;
    for (let g = 0; g < GROUPS; g++) group(data, box, day, { of, seed: `${i}/${g}` }).forEach((q, n) => {
      out.push(q.k === 'line' ? q.line.full : q.right, q.teach ? lesson(q.form) : null);
      box.tries[q.id] = [...box.tries[q.id] ?? [], { day, at: at++, ok: (n + i) % MISS > 0, k: q.k }];
    });
    if (canSay(now, of)) out.push(says(data, now, day, { of, seed: String(i) }).map((q) => q.shapes));
    // 一趟一歇：手机慢，别卡住他正在点的
    await pause(0);
  }
  return [...[...FORM_PICTURES, 'i-wen-read.webp', 'i-wen-done.webp'].map((x) => `./art/${x}`), ...audio(out)];
}
/** 取一条。网不通、等太久了是错 */
async function bring(url: string) { const one = new AbortController(), t = setTimeout(() => one.abort(), WAIT); try { await (await fetch(url, { priority: 'low', signal: one.signal })).arrayBuffer(); } finally { clearTimeout(t); } }
let carrying = false;
/**
 * 取来的放在平时的仓库里（tools/sw.template.js 的 media()），不进清单，下载页不写「已下载」。一个一个取，已经有的跳过；没网、省流量、正在整个下载的时候不取，断了就算了，下回再接着。
 * 听后回答随手拿几件事出题，那几件的内容也先读一遍：一段都没听过的人，没网也出得了题
 */
export async function carry(): Promise<void> {
  if (carrying || !navigator.onLine || jobs.has(WORDS) || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  carrying = true;
  try {
    const { unitsFor } = await import('./steps/reply'); await Promise.all(unitsFor(getLearn()).map(getUnit));
    for (const list of [comingUp, formsUp]) { let n = 0; for (const f of (await list()).map(full)) { if (await caches.match(f)) continue; if (++n > MOST || jobs.has(WORDS)) break; await bring(f); } }
  } catch { /* 网断了 */ } finally { carrying = false; }
}
/** 什么时候备：打开以后等一会儿（眼前要的先走）、网回来了、切走了又回来，隔着一阵才再看一回 */
const SETTLE = 8_000, AGAIN = 10 * 60_000;
let last = 0, soon = 0;
function plan() {
  if (soon || !navigator.serviceWorker.controller || document.visibilityState !== 'visible' || Date.now() - last < AGAIN) return;
  soon = window.setTimeout(() => { soon = 0; if (!navigator.onLine) return; last = Date.now(); void moveCourse().then(carry); }, SETTLE);
}
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && typeof window !== 'undefined') {
  plan(); navigator.serviceWorker.addEventListener('controllerchange', plan); document.addEventListener('visibilitychange', plan);
  addEventListener('online', () => { last = 0; plan(); });
}
