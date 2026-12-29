/**
 * 听后回答的下一轮，先备着：内容一件几十 KB，录音一条十几 KB，信号不好的地方等点了「开始」再取，要干等十几二十秒。
 *
 * 备：打开口语首页就备这一轮。头一轮用 unitsFor 的默认种子，挑的正是平时趁有网先存下的那几件（offline.ts 的 carry），不用等网；
 * 往后的，趁他做题，把下一轮要的几件一件一件取来，做完那一屏一出来就把下一轮排好，头一句的录音也取来。
 * 拿：点了「开始」最多等 HURRY。还没到齐，就从手上有的几件里出题，先出录音也在手上的；手上一件都没有，才接着等。
 * 录音也在这里取，一条一条来，要紧的在前：两三条一起取，慢网上哪条都到不了。
 */
import { UNIT_ORDER, V, getUnit } from '../content';
import { heardClips } from '../engine';
import { dayNo } from '../engine/day';
import type { Step } from '../grade';
import { homeOf } from '../play/list';
import { repliesFrom, replyRound, rowsOf, unitsFor, type Reply } from '../steps/reply';
import { shuffle } from '../steps/options';
import { SIZE } from '../steps/walk';
import { getLearn } from '../store';
import type { Unit } from '../types';
import { firstRound, keepFirst } from './SpeakHalf';
import { byPlace, speakerOf, type Turn } from './SpeakKit';

const wait = (ms: number) => new Promise<null>((ok) => { setTimeout(() => ok(null), ms); });
const today = () => dayNo(Date.now());

/* ---------- 录音：一条一条取 ---------- */
/** 一条最多取多久（毫秒）：卡死的放掉，别堵着后面的 */
const LONGEST = 20_000;
interface Sound { url: string; /** 取来了没有。没取到的下回再取 */ got: Promise<boolean>; done?: boolean; go(): void }
const sounds = new Map<string, Sound>();
let line: Sound[] = [], busy = 0;
/** 这会儿慢不慢：最近一条取了多久。十几 KB 要一秒以上的，算慢 */
let took = 0;
export const sluggish = (): boolean => took > 1_000;
const pump = () => { if (!busy) line.shift()?.go(); };
function sound(recording: string): Sound {
  const had = sounds.get(recording); if (had) return had;
  let begin = () => {}; const url = new URL(`./audio/${recording}`, document.baseURI).href, started = new Promise<void>((ok) => { begin = ok; });
  const x: Sound = { url, go: () => { line = line.filter((y) => y !== x); begin(); }, got: started.then(async () => {
    busy++; const from = Date.now(), one = new AbortController(), t = setTimeout(() => one.abort(), LONGEST);
    // 读完整条，才会存下来
    try { const r = await fetch(url, { signal: one.signal }); if (!r.ok) throw 0; await r.arrayBuffer(); return x.done = true; } catch { sounds.delete(recording); return false; } finally { clearTimeout(t); took = Date.now() - from; busy--; pump(); }
  }) };
  sounds.set(recording, x); return x;
}
/** 要用的几条，先用的在前。换了一批，上一批还没轮到的不取了 */
export function bring(recordings: string[]): void {
  for (const x of line) sounds.forEach((y, k) => { if (x === y) sounds.delete(k); });
  line = [...new Set(recordings)].flatMap((r) => { const x = sounds.get(r); return x ? [] : [sound(r)]; }); pump();
}
/** 场合看完了，录音还没到，再等这么久（毫秒） */
const PATIENT = 4_000;
/** 最近一次等到头也没取来：这会儿网不通，后面的少等一会儿 */
let silent = 0;
/** 在手上了 */
export const got = (recording: string): boolean => !!sounds.get(recording)?.done;
/** 还在取。不在取的（在手上了，或者没要过），点了当场就放：iPhone 要在点的那一下里放 */
export const coming = (recording: string): boolean => sounds.get(recording)?.done === undefined && sounds.has(recording);
/** 马上要放这一条，还在取：等它一会儿。false 等不来，别放了 */
export async function arrived(recording: string): Promise<boolean> {
  const x = sounds.get(recording); if (!x) return true;
  x.go(); const ok = await Promise.race([x.got, wait(Date.now() - silent < 30_000 ? 1_000 : PATIENT)]); silent = ok ? 0 : Date.now(); return !!ok;
}

/** 存在手机里了没有。不走网 */
const inPhone = async (recording: string): Promise<boolean> => typeof caches !== 'undefined' && !!(await caches.match(new URL(`./audio/${recording}`, document.baseURI).href).catch(() => undefined));
/** 没网，手机里又没有这一条：再点几次也放不出来 */
export const outOfReach = async (recording: string): Promise<boolean> => !navigator.onLine && !got(recording) && !(await inPhone(recording));

/** 要的几条都取完了 */
async function idle(): Promise<void> { while (busy || line.length) await wait(250); }
/** 画、下一轮的内容，都等录音先走：一张画抵三条录音，慢网上一起取，就先看见画、听不见人。网快的，眼前这一条到了就放行 */
export const landed = async (recording: string): Promise<void> => { await Promise.race([sounds.get(recording)?.got.then(() => (sluggish() ? idle() : undefined)), wait(15_000)]); };
/** 现在就放行得了：这一条在手上了，网也不慢，或者没有别的在取 */
export const clear = (recording: string): boolean => got(recording) && !(sluggish() && (busy > 0 || line.length > 0));

/* ---------- 一轮 ---------- */
/** 点了「开始」，等这么久还没到齐，就用手上有的 */
const HURRY = 3_000;
/** 手上有的，最多从几件里出 */
const HAND = 6;
interface Next { step: Step; as: string; xs: Promise<Turn[]>; /** 不等它了：没取的不取了，把路让给录音 */ off?: true }
let next: Next | null = null;
/** 下一轮用哪颗种子。打开以后头一轮是默认的那颗 */
let seed = '';
/** 记录变成什么样的时候备的：又听了几段、又练过了，要重挑 */
const nowAs = () => { const l = getLearn(); return `${today()} ${heardClips(l).length} ${Object.values(l.cards).reduce((n, c) => n + c.tried.length, 0)}`; };
/** 排好先后，每句配上对方是谁。那几件的内容出题的时候读过了，不再等网 */
const named = (xs: Reply[]): Promise<Turn[]> => Promise.all(byPlace(xs).map(async (x) => ({ ...x, who: speakerOf(await getUnit(x.unit), x) })));

async function make(step: Step, can: boolean, live: () => boolean): Promise<Turn[]> {
  const learn = getLearn(), mine = seed;
  // 一件一件取：几件一起取，慢网上哪件都到不了。有一件取不来就不往下试了，用手上有的
  for (const u of unitsFor(learn, step, mine)) { if (!live()) throw new Error('off'); await getUnit(u); }
  const xs = await replyRound(learn, mine, can, step); if (mine) return named(xs);
  // 默认的那颗种子，记录没变，出来的就还是上回那八句（在心里说的不记，走了又来的也没记）：还是这几件事，换几句
  const keys = xs.map((x) => x.key), again = keys.every((k) => firstRound().includes(k));
  if (!again) { keepFirst(keys); return named(xs); }
  const us = await Promise.all(unitsFor(learn, step, mine).map(getUnit)), ys = repliesFrom(learn, us, String(Math.random()), can, SIZE, [], step); return named(ys.length ? ys : xs);
}
/** 备下一轮，已经备着的不重来 */
export function prepare(step: Step, can: boolean): Promise<Turn[]> {
  const as = nowAs(); if (next?.step === step && next.as === as) return next.xs;
  const mine: Next = { step, as, xs: Promise.resolve([]) }; mine.xs = make(step, can, () => !mine.off && (!next || next === mine)); next = mine;
  mine.xs.then((xs) => { if (next === mine) bring(xs.slice(0, 2).flatMap((x) => [x.them.recording!, x.p.recording!])); }, () => { if (next === mine) next = null; });
  return mine.xs;
}
/** 趁他做题：下一轮要的几件，一件一件取来。挑哪几件跟着他答的变，所以每答一句看一回，取过的不重取 */
let fetching = false;
export async function lookAhead(step: Step): Promise<void> {
  if (fetching) return; fetching = true;
  try { for (const u of unitsFor(getLearn(), step, seed)) { await idle(); await Promise.race([getUnit(u), wait(LONGEST)]); } } catch { /* 没取到的，用到再说 */ } finally { fetching = false; }
}

/** 存在手机里的几件，一件一件问。不走网 */
const kept = async (us: string[]): Promise<string[]> => (typeof caches === 'undefined' ? [] : (await Promise.all(us.map(async (u) => ((await caches.match(new URL(`./content/${u}.json?v=${V}`, document.baseURI).href).catch(() => undefined)) ? [u] : [])))).flat());
/** 从手上有的几件里出一轮：正在取、已经到了的先，听过的先。录音也在手上的几句放前面 */
async function atHand(step: Step, can: boolean): Promise<Turn[]> {
  const learn = getLearn(), all = UNIT_ORDER.filter((u) => rowsOf(u, step).length), heard = new Set(heardClips(learn).map(homeOf));
  const came = (await Promise.all(unitsFor(learn, step, seed).map(async (u) => ((await Promise.race([getUnit(u).catch(() => null), wait(0)])) ? [u] : [])))).flat(), here = shuffle((await kept(all)).filter((u) => !came.includes(u)), String(Math.random())).sort((a, b) => Number(heard.has(b)) - Number(heard.has(a)));
  const units = (await Promise.all([...came, ...here].slice(0, HAND).map((u) => Promise.race([getUnit(u).catch(() => null), wait(1_500)])))).filter((u): u is Unit => !!u);
  const xs = await named(repliesFrom(learn, units, String(Math.random()), can, SIZE, [], step)), loud = await Promise.all(xs.map((x) => inPhone(x.them.recording!)));
  return [...xs.filter((_, i) => loud[i]), ...xs.filter((_, i) => !loud[i])];
}
/** 拿一轮来做。取不到、手上也没有，才算失败 */
export async function takeRound(step: Step, can: boolean): Promise<Turn[]> {
  const xs = prepare(step, can).then((ys) => ys, () => null), mine = next, got = await Promise.race([xs, wait(HURRY)]);
  const out = got ?? await atHand(step, can).catch(() => []), last = out.length ? out : await xs; if (!last) throw new Error('reply');
  if (mine) mine.off = true; next = null; seed = String(Math.random()); return last;
}
