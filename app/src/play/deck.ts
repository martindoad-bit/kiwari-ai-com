/**
 * 播放页的声音和播放列表，全 App 只有一个，换页面也不断。
 * 界面用 useDeck() 看现在的样子，用 deck.xxx() 叫它做事。开关（怎么放、倍速）存在 prefs 里，改了马上生效，不用告诉它。
 *
 * 两种放法：中间一句都不用停的，放整段录音；要停、要留空、要几遍的，一句一个录音地放（锁屏时定时器不准，靠「放完」来接最稳）。
 * 停顿放的是无声录音：手机在后台会把没有声音的页面停掉。
 */
import { useSyncExternalStore } from 'react';
import { crowdOff, crowdOn } from '../audio/crowd';
import { absolute, rest, setRate, start, UNLOADED, type Job } from '../audio/engine';
import { preload } from '../audio/one';
import { clampLine, FLOOR, lineAt, nextEdge, rateOf, seekOf, slower, stopOf } from '../audio/timing';
import { readOut, readyToSay } from '../audio/voice';
import { getHas } from '../content';
import { common, place, play as words } from '../copy';
import { isStored } from '../offline';
import { later, soon } from '../quiet';
import { headOf, hear, listenMore, pass, sceneNoOf, setSure, stopAt, unstop, type Has } from '../engine';
import { getLearn, keep, setPrefs, sub as watchLearn, update } from '../store';
import type { Clip, Filter, Prefs, Way } from '../types';
import { fixSaved, type Saved } from './queue';
import { nextStored } from './stored';
import { after, AGAIN, restOf, enter, isTurn, straight, type Act, type Ctx } from './steps';
import { isMade, loadClip } from './virtual';

/** 这张播放列表是哪儿来的：按条件挑的；从某个地方、搜索、听过的、回头再听、手帐、问法里点进来的；别人发的链接 */
export type Source = { by: 'filter'; filter: Filter; seed: number; /** 在「找」里挑的：改条件时记到 learn.mix，不动地方页的 */ mix?: true } | { by: 'unit'; unit: string } | { by: 'search' | 'heard' | 'later' | 'book' | 'ask' | 'link' };
export type Timer = number | 'clip' | null;
/** 插进来听别的之前，原来那张列表停在哪。live：那时候正放着，听完就自己接上；once：插进来的只放他点的那一段 */
export interface Before { src: Source | null; ids: string[]; at: number; line: number; loop: Way['loop']; end?: true; live?: true; once?: true; /** 换上来的新列表还没出过声：没网、放不出来就退回这一张；出了声就没有它了 */ trial?: true }
export interface DeckView {
  src: Source | null;
  ids: string[]; at: number;
  /** 现在这一段。null：还在读，或者读不出来（看 lost） */
  clip: Clip | null;
  /** failed 没读出来，能再试；missing 没有这一段 */
  lost: 'failed' | 'missing' | null;
  /** 正在放（留空、停顿也算） */
  playing: boolean;
  /** 点了还没出声：录音还在读 */
  loading: boolean;
  line: number; round: number;
  /** idle 停着；line 正在放一句；gap 句子后面的留空；turn 轮到你说；between 马上放这一段（先看一眼场合） */
  phase: 'idle' | 'line' | 'gap' | 'turn' | 'between';
  /** 停下来等他点：点「放」或者「下一句」就接着走 */
  waiting: boolean;
  /** 这一次停顿几秒，画倒数用 */
  hush: number;
  /** 单独点了一句来放 */
  solo: { line: number; loop: boolean; rate?: number } | null;
  /** 只放这几句，来回放 */
  range: [number, number] | null;
  /** 停在这一段的结尾 */
  ended: boolean;
  /** 这一段放过任何一句 */
  touched: boolean;
  /** 这一段从头到尾放完过：标题常常就是答案，放完才写 */
  told: boolean;
  /** 放到过第几句（画句子条） */
  furthest: number;
  /** 放不出来的一句说明。来电话、拔耳机不算，那只是停下了 */
  error: string | null;
  /** 录音读不到，正在等，读到了自己接着放 */
  offline: boolean;
  /** 等的时候其实有网，只是慢 */
  weak: boolean;
  /** 到这个时间停（毫秒）；'clip' 放完这段停 */
  timer: Timer;
  /** 一句的工具里按了「放慢」：开着就一直慢，换一句、换一段都还在，直到关掉 */
  slow: boolean;
  /** 临时插进来的（从找、听过的、手帐、问法里点的）：原来那张列表。goBack() 回去，放完、离开播放页也回去 */
  before: Before | null;
  /** 这一段是从上次停的第几句接着放的。旁边给「从头放」 */
  resumed: number | null;
  /** 这一段放到第几遍（每段放几遍） */
  lap: number;
  /** 正在放的是「说完放示范」的示范 */
  model: boolean;
  /** 换到一段、跳到半路，每次加一：画面直接到那一句，不当成他自己翻走的 */
  visit: number;
  /** 他自己换到哪一句（上一句、下一句、句子条），每次加一。展开着的工具跟着过去；自己往下放的不加 */
  hop: number;
  /** 定时到了，自己停下的。再放就清掉 */
  slept: boolean;
  /** 有一句、一段放不出来，自己跳过去了；stored：没网，跳到了后面存下来的。每跳一次换一个新的，界面拿它说一声 */
  skipped: { what: 'line' | 'clip' | 'stored' } | null;
}
const CLIP = { clip: null, lost: null, line: 0, round: 1, phase: 'idle', waiting: false, hush: 0, solo: null, range: null, ended: false, touched: false, told: false, furthest: 0, error: null, offline: false, weak: false, resumed: null, lap: 1, model: false } as const;
const FRESH: DeckView = { src: null, ids: [], at: 0, ...CLIP, playing: false, loading: false, timer: null, slow: false, before: null, visit: 0, hop: 0, slept: false, skipped: null };

/* ---------- 无声 ---------- */
const hushes = new Map<number, string>();
function silence(secs: number): string {
  const s = Math.min(30, Math.max(0.25, Math.round(secs * 4) / 4)), hit = hushes.get(s);
  if (hit) return hit;
  const rate = 8000, n = Math.round(rate * s), b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o: number, x: string) => [...x].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  new Uint8Array(b, 44).fill(128);
  const url = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); hushes.set(s, url);
  return url;
}

/* ---------- 存着的播放列表 ---------- */
const KEY = 'kiwari.queue';
const read = (): Saved | null => { try { return fixSaved(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return null; } };

/** 真放了这么多，才算听过一遍 */
const ENOUGH = 0.6;
/** 这么长的（秒）才算长：他自己点「下一段」跳走的短对话，不记停在哪，那多半是不想听了 */
const LONG = 30;
/** 真放了三成，或者这么多秒，或者走过了三成的句子，才算「没听完」；翻两下就走的不算 */
const PART = 0.3, HALF = 20;
/** 一句开头这么多秒以内再按「上一句」，退到上一句；过了就回这句开头 */
const BACK = 1;
/** 没网时：隔几秒试一次，一共等多久（毫秒）。录音读得到、却放不出来的，试这么多次就跳过去 */
const RETRY = 5, HOLD = 180_000, TRIES = 2;

let has: Has | undefined;
const loadHas = async () => { if (!has) await getHas().then((h) => { has = h; }, () => {}); };

class Deck {
  view: DeckView = FRESH;
  private subs = new Set<() => void>();
  private ready = new Map<string, Clip>();
  private job: Job | null = null;
  /** 每换一段、每停一次加一，过时的回调认出自己 */
  private serial = 0;
  /** 停下时接着做什么 */
  private then: Act | null = null;
  /** 停在哪：放着的是整段录音还是一句，第几秒 */
  private held: { track: boolean; pos: number } | null = null;
  private pos = 0;
  /** 整段录音放到这一秒要停（点了单句，或者放到一半改了开关） */
  private stopAt: number | null = null;
  /** 这次打开以后，长对话各走到了第几句 */
  private left = new Map<string, number>();
  private onTrack = false;
  /** 这一段放了几秒：all 全部，whole 不算单独点的句子；paid 已经记进去的 */
  private all = 0; private whole = 0; private paid = 0; private counted = false;
  private saveTimer = 0;
  /** 哪一句放不出来、几次了；连着几段都没有 */
  private stuck = { key: '', n: 0 }; private gone = 0;
  /** 没网时连着跳了几次都没放出一段来：别一直跳 */
  private hops = 0;
  /** 这张列表里真放过的几段，先后照放的来。「上一段」照它走 */
  private trail: string[] = [];
  /** 手机正在念的那一句，叫一下就不念了 */
  private tongue: (() => void) | null = null;
  /** 因为点词、开文桑停下的：放到哪一句；叠着开了几层 */
  private kept: { id: string; line: number; solo: DeckView['solo'] } | null = null; private holds = 0;
  /** 没网等着的时候：马上再试一次 */
  private probe = () => {};
  /** 这一段读好了要不要放。还在读的时候他按了停，读好了也不出声 */
  private wants = false;
  /** 这一段点了「从头放」：记下的位置可以往回改 */
  private redo = false;

  /* ---------- 画面 ---------- */
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  private set(v: Partial<DeckView>) {
    const old = this.view; this.view = { ...old, ...v };
    if (v.line !== undefined || v.at !== undefined || v.ids || v.ended !== undefined || v.before !== undefined) { if (this.view.touched) this.view.furthest = Math.max(this.view.furthest, this.view.line); this.save(); }
    this.subs.forEach((f) => f());
  }
  private save(now?: boolean) {
    clearTimeout(this.saveTimer);
    const go = () => { const { src, ids, at, line, ended, before } = this.view; if (ids.length) try { localStorage.setItem(KEY, JSON.stringify({ src, ids, at, line, t: Date.now(), ...(ended ? { end: true } : {}), ...(before ? { before } : {}) } satisfies Saved)); } catch { /* 存不了，下次就没有「接着听」 */ } };
    if (now) go(); else this.saveTimer = window.setTimeout(go, 400);
  }
  /** 打开 App：把上次的列表接回来，不出声 */
  boot() {
    const x = read(); later(loadHas);
    if (x) {
      const { at, line } = x, me = this.serial;
      this.view = { ...FRESH, src: x.src, ids: x.ids, at, line, before: x.before ?? null };
      this.load(x.ids[at]).then((c) => {
        if (me !== this.serial || this.view.clip) return;
        if (!c) { this.set({ lost: 'missing' }); return; }
        this.set({ clip: c, line: clampLine(c.lines.map((_, i) => i), this.view.line), ...(x.end ? { ended: true, touched: true, told: true, furthest: c.lines.length } : {}) });
      }, () => { if (me === this.serial) this.set({ lost: 'failed' }); });
    }
    const away = () => { this.settle(); this.mark(); this.save(true); };
    addEventListener('pagehide', away);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') away(); });
    for (const e of ['online', 'offline']) addEventListener(e, () => this.probe());
    let was = getLearn().prefs;
    watchLearn(() => { const p = getLearn().prefs, old = was; if (p === old) return; was = p; this.apply(old); });
  }

  /* ---------- 列表 ---------- */
  private load(id: string): Promise<Clip | null> {
    const hit = this.ready.get(id); if (hit) return Promise.resolve(hit);
    return loadClip(id).then((c) => { if (c && !isMade(id)) { this.ready.set(id, c); if (this.ready.size > 40) this.ready.delete(this.ready.keys().next().value!); } return c; });
  }
  /** 先读好，点了当场出声 */
  warm = (id: string) => { void this.load(id).then((c) => { if (c?.track) preload([c.track.path]); else if (c) preload(c.lines.slice(0, 3).map((l) => l.recording)); }, () => {}); };
  /**
   * 放一张列表。照条件挑的（filter）换掉现在这张；从别处点进来的是临时插一段，原来那张留在 before 里，只留一层。
   * play：马上放。line：从第几句，不写就从上次停的那句。all：放完整张才回去，不是只放点的那一段。要在点击里直接叫
   */
  open(src: Source, ids: string[], at = 0, o: { line?: number; play?: boolean; all?: boolean } = {}) {
    if (!ids.length) return;
    readyToSay();
    const v = this.view, once = o.all ? {} : { once: true as const }, whole = v.ids.length > 0 && !(v.ended && v.ids.length < 2) && v.lost !== 'missing';
    const mine: Before | null = v.before ? { ...v.before, once: undefined, trial: undefined } : whole ? { src: v.src, ids: v.ids, at: v.at, line: v.line, loop: getLearn().prefs.way.loop, ...(v.ended ? { end: true } : {}), ...(v.playing ? { live: true } : {}) } : null;
    const before = mine && { ...mine, ...(src.by === 'filter' ? { trial: true as const } : once) };
    this.mark(); this.swap(src, ids, 'list', before);
    this.goto(Math.min(Math.max(0, at), ids.length - 1), { line: o.line, play: o.play ?? true, resume: true });
  }
  /** 换成另一张列表，还没开始放。循环只管一张列表，跟着换 */
  private swap(src: Source | null, ids: string[], loop: Way['loop'], before: Before | null) {
    this.settle(); this.serial++; this.drop(); crowdOff(); this.then = null; this.held = null; this.trail = [];
    this.set({ ...CLIP, src, ids, at: 0, before, playing: false, loading: false });
    const { way } = getLearn().prefs; if (way.loop !== loop) setPrefs({ way: { ...way, loop } });
  }
  /** 回到插进来之前的那张，从原来那一句接着。soft：自己接上的，先看一眼场合 */
  goBack = (o: { play?: boolean; soft?: boolean } = {}) => {
    const b = this.view.before, play = o.play ?? true; if (!b) return;
    this.mark(); this.swap(b.src, b.ids, b.loop, null);
    if (b.end && play) { this.goto(b.at + 1, { play, between: true }); return; }
    this.goto(b.at, { line: b.line, play, between: o.soft });
    if (b.end) this.set({ ended: true, touched: true, told: true, furthest: b.line + 1 });
  };
  /** 换上来的新列表放不出来 */
  failing = () => { const { offline, weak, lost, error } = this.view; return (offline && !weak) || !!lost || !!error; };
  /** 离开播放页：插进来的到此为止，回到原来那张。原来正放着、刚才也没按停的，接着出声。换上来的新列表只是还没出声的，留着 */
  leave = () => { const { before, playing, ended } = this.view; this.mark(); if (before && (!before.trial || this.failing())) this.goBack({ play: !!before.live && (playing || ended) }); };
  /** 「接着听」：从停的那句放。插进来的已经离开了，就放原来那张 */
  resume = () => { if (this.view.before) this.goBack(); else if (!this.view.playing) this.toggle(); };
  /** 列表换了顺序、删了几段：正在放的不断。at 是正在放的那一段的新位置 */
  relist(ids: string[], at: number, src?: Source) { if (ids[at] !== this.view.ids[this.view.at]) return; this.set({ ids, at, ...(src ? { src } : {}) }); this.ahead(); }
  /** 去第 i 段。between：自己接着放下来的，先停一下让他看一眼场合 */
  private goto(i: number, o: { line?: number; play?: boolean; between?: boolean; /** 从上次停的那句接着 */ resume?: boolean; /** 往回走的，不算新放的 */ back?: boolean }) {
    const n = this.view.ids.length; if (!n) return;
    this.settle(); this.drop();
    const at = ((i % n) + n) % n, id = this.view.ids[at], me = ++this.serial, hit = isMade(id) ? undefined : this.ready.get(id), { clip: was, touched } = this.view;
    if (was && touched && !o.back && was.id !== id) this.trail = [...this.trail, was.id].slice(-100);
    const stop = o.resume && o.line === undefined ? this.left.get(id) || getLearn().clips[id]?.stop : undefined, first = o.line ?? stop ?? 0;
    this.all = this.whole = this.paid = 0; this.counted = false; this.then = null; this.held = null; this.wants = !!o.play; this.redo = false;
    // 没网等到了，还在原来那一句的，不算换了地方
    const moved = was?.id !== id || this.view.line !== first;
    this.set({ ...CLIP, ...(moved ? { visit: this.view.visit + 1 } : {}), at, playing: !!o.play, loading: !hit && !!o.play, line: first, resumed: stop ?? null });
    const begin = (clip: Clip) => {
      const line = clampLine(clip.lines.map((_, k) => k), first);
      this.set({ clip, line, loading: false, lost: null });
      if (!this.wants) return;
      if (o.between) { const secs = restOf(getLearn().prefs.way, clip.scene); this.set({ phase: 'between', hush: secs }); this.quiet(secs, () => { if (this.late()) this.doze(); else this.run(enter(this.ctx(clip), line)); }); } else this.run(enter(this.ctx(clip), line));
      this.ahead();
    };
    if (hit) { begin(hit); return; }
    const wait = () => this.load(id).then((c) => { if (me !== this.serial) return; if (c) { this.gone = 0; begin(c); } else if (o.between && n > 1 && ++this.gone < Math.min(n, 5)) this.goto(at + 1, o); else this.fail('missing'); }, () => { if (me !== this.serial) return; if (this.wants && (o.between || (getLearn().prefs.way.next && !navigator.onLine))) this.stall(at, first); else this.fail('failed'); });
    // 自己接着放时，内容还在读也别没了声音
    if (o.between) this.quiet(2, () => {}, false);
    void wait();
  }
  private fail(lost: 'failed' | 'missing') { this.drop(); this.set({ lost, playing: false, loading: false }); this.clock(false); }
  /** 再试一次读这一段 */
  reload = () => this.goto(this.view.at, { line: this.view.line, play: true });
  /** 不从半路接了，从头放 */
  restart = () => { this.redo = true; this.set({ resumed: null, lap: 1, visit: this.view.visit + 1 }); this.playFrom(0); };
  /** 后面两段先读着。眼前这段还没出声时等一等，别抢它的 */
  private ahead() { const { ids, at } = this.view; soon(() => { for (const k of [1, 2]) if (ids.length > k) this.warm(ids[(at + k) % ids.length]); }); }
  /** 点了列表里的一段：上次停在半路的，从那里接 */
  jump = (i: number) => { this.skip(); this.goto(i, { play: true, resume: true }); };
  /** 下一段。放到头了从头来。前后两段也从上次停的那句接：地铁上单手，一定会点错，点回来还在原处 */
  next = () => { this.skip(); if (navigator.onLine) this.goto(this.view.at + 1, { play: true, resume: true }); else this.stall(this.view.at + 1); };
  /** 上一段：刚才真放过的那一段；没有了，才是列表里的上一段 */
  prev = () => {
    this.skip();
    const { ids, at } = this.view; let to = -1;
    while (to < 0 && this.trail.length) { to = ids.indexOf(this.trail.pop()!); if (to === at) to = -1; }
    this.goto(to < 0 ? at - 1 : to, { play: true, back: true, resume: true });
  };
  /** 「会了」：以后挑出来的都没有它，这张列表里也拿掉，马上放下一段。返回它原来在哪，能放回来 */
  sure = (): { id: string; i: number } | null => {
    const { clip, ids, at, before } = this.view, id = ids[at]; if (!clip || isMade(id)) return null;
    this.check(); this.settle(); update((l) => unstop(setSure(l, id, Date.now()), id)); keep();
    if (ids.length > 1) { this.view = { ...this.view, ids: ids.filter((_, k) => k !== at) }; this.goto(at, { play: true }); } else if (before) this.goBack(); else this.pause();
    return { id, i: at };
  };
  unsure = (id: string, i: number) => {
    update((l) => setSure(l, id, Date.now(), false));
    const { ids, at } = this.view; if (ids.includes(id)) return;
    const k = Math.min(i, ids.length); this.relist([...ids.slice(0, k), id, ...ids.slice(k)], k <= at ? at + 1 : at);
  };
  /** 从列表里拿掉一段。正在放的这段也能拿，换成后面那段 */
  remove(i: number) {
    const { ids, at, playing } = this.view; if (ids.length < 2) return;
    const rest = ids.filter((_, k) => k !== i);
    if (i === at) { this.skip(); this.view = { ...this.view, ids: rest }; this.goto(Math.min(at, rest.length - 1), { play: playing }); } else this.relist(rest, i < at ? at - 1 : at);
  }

  /* ---------- 放 ---------- */
  private ctx(clip = this.view.clip!): Ctx { const { way } = getLearn().prefs; return { way, lines: clip.lines, range: this.view.range, len: (i) => this.len(clip, i), slow: this.view.slow }; }
  private rate(i: number, clip = this.view.clip!) { const l = clip.lines[i], { speed } = getLearn().prefs; const x = this.view.solo?.rate ?? (l?.rate !== undefined ? l.rate * speed : rateOf(clip, l?.isMe ?? false, speed)); return this.view.slow ? slower(x) : Math.max(FLOOR, x); }
  /** 第 i 句大约几秒，算上倍速 */
  private len(clip: Clip, i: number) {
    const s = clip.track?.starts, l = clip.lines[i], secs = s && i + 1 < s.length ? s[i + 1] - s[i] - 0.3 : (l?.kana.length ?? 8) * 0.13 + 0.4;
    return Math.max(0.8, secs / this.rate(i, clip));
  }
  private run(a: Act) {
    this.then = null; this.held = null;
    const { clip } = this.view; if (!clip) return;
    if (a.do === 'line') { this.sing(a.line, a.round, undefined, a.model); return; }
    if (a.do === 'end') { this.over(); return; }
    crowdOff();
    if (a.do === 'wait') { this.drop(); this.then = a.then; this.set({ playing: false, loading: false, waiting: true, phase: a.as, line: a.line, touched: true, ended: false, hush: 0 }); this.clock(false); return; }
    this.then = a.then;
    this.set({ playing: true, loading: false, waiting: false, phase: a.as, line: a.line, touched: true, ended: false, hush: a.secs });
    // 放完时再看接着做什么：留空的时候换了放法，这里已经换掉了
    this.quiet(a.secs, () => { if (this.late()) this.doze(); else if (this.then) this.run(this.then); });
  }
  /** 放第 i 句。整段能一口气放的，从这句一直放下去 */
  private sing(i: number, round: number, from?: number, model = false) {
    const clip = this.view.clip!, { solo } = this.view, me = this.jobFor(i, round);
    const whole = clip.track && (solo || straight(this.ctx(), clip));
    this.kept = null; this.holds = 0;
    if (!whole && !clip.lines[i].recording) { this.speak(i, round, model); return; }
    this.job = me; this.onTrack = !!whole;
    this.stopAt = whole && solo ? stopOf(clip.track!.starts, i) : null;
    this.pos = from ?? (whole ? seekOf(clip.track!.starts, i) : 0);
    this.set({ playing: true, waiting: false, phase: 'line', line: i, round, ended: false, touched: true, error: null, offline: false, hush: 0, slept: false, model });
    this.session(); this.clock(true);
    start(me, absolute(`./audio/${whole ? clip.track!.path : clip.lines[i].recording}`), this.pos, this.rate(i));
    if (this.job !== me) return;
    this.crowd();
    if (!whole) soon(() => preload(clip.lines.slice(i + 1, i + 3).map((l) => l.recording)));
  }
  /** 没有录音的一句，手机念。底下垫着无声的录音：别的声音一响，这边就知道该停；锁屏时也不容易被停掉 */
  private speak(i: number, round: number, model: boolean) {
    const clip = this.view.clip!, { solo } = this.view, l = clip.lines[i], me: Job = {
      stays: true,
      ended: () => { if (this.job === me) start(me, silence(30), 0, 1); },
      stopped: () => { if (this.job !== me) return; this.job = null; this.quit(); this.pos = 0; this.halted(); },
      failed: () => {}, // 手机念的时候会把声音抢走，不算坏了
    };
    this.job = me; this.onTrack = false; this.stopAt = null; this.pos = 0;
    this.set({ playing: true, loading: false, waiting: false, phase: 'line', line: i, round, ended: false, touched: true, error: null, offline: false, hush: 0, slept: false, model });
    this.session(); this.clock(true); crowdOff();
    start(me, silence(30), 0, 1);
    // 念假名，免得汉字念错；假名是空的、其实还是汉字的，就照原文念
    const off = readOut(l.kana || l.ja, this.rate(i), () => { if (this.job !== me) return; this.tongue = null; rest(me); this.job = null; this.lineOver(i, round); });
    if (off) { this.tongue = off; return; }
    rest(me); this.job = null;
    // 这台设备没有日语声音：跳过这句。一句都放不了，照实说
    if (solo || getLearn().prefs.way.loop === 'line' || clip.lines.every((x) => !x.recording)) { this.set({ solo: null, playing: false, phase: 'idle', error: words.now.noVoice }); this.clock(false); return; }
    this.lineOver(i, 9);
  }
  private quit() { const f = this.tongue; this.tongue = null; f?.(); }
  private jobFor(i: number, round: number): Job {
    const mine = (f: () => void) => { if (this.job === me) f(); };
    const me: Job = {
      stays: true,
      tick: (t) => mine(() => {
        // 锁屏时一秒多才报一次；真的跳句子会重新开始放，不从这里过
        const gone = t - this.pos; if (gone > 0 && gone < 4) { this.all += gone; if (!this.view.solo) this.whole += gone; if (this.view.before?.trial) this.set({ before: null }); }
        this.pos = t;
        if (!this.onTrack) return;
        // 定时到了：放完这一句就停
        if (this.stopAt === null && this.late()) this.stopAt = stopOf(this.view.clip!.track!.starts, this.view.line);
        const starts = this.view.clip!.track!.starts;
        if (this.stopAt !== null && t >= this.stopAt) { rest(me); this.job = null; this.lineOver(this.view.line, round); return; }
        const line = lineAt(starts, t);
        if (line === this.view.line) return;
        // 放到一半改成了「一句一停」这些：到这句开头才发现，从这句起照新的来
        if (!this.view.solo && !straight(this.ctx(), this.view.clip!)) { rest(me); this.job = null; this.lineOver(this.view.line, round); return; }
        this.set({ line, round: 1 }); setRate(me, this.rate(line)); this.check();
      }),
      edge: (t) => (this.onTrack ? nextEdge(this.view.clip!.track!.starts, t, this.stopAt) : null),
      loading: (on) => mine(() => { if (on !== this.view.loading) this.set({ loading: on }); }),
      stopped: (t) => mine(() => { this.job = null; this.pos = t; this.halted(); }),
      failed: (why, t) => mine(() => {
        this.job = null; this.pos = t;
        if (why !== UNLOADED) { this.halted(); return; } // 来电话、拔耳机、浏览器不让自己放：停下，等他点
        crowdOff();
        if (getLearn().prefs.way.next && !this.view.solo) { this.stall(this.view.at, this.onTrack ? this.view.line : i, this.onTrack); return; }
        this.held = { track: this.onTrack, pos: t }; this.set({ playing: false, loading: false, phase: 'idle', error: UNLOADED }); this.clock(false);
      }),
      ended: () => mine(() => { this.job = null; this.stuck.key = ''; this.lineOver(this.onTrack ? this.view.clip!.lines.length - 1 : i, round); }),
    };
    return me;
  }
  /** 停在半路上：再点就从这里接着放 */
  private halted() { crowdOff(); this.held = { track: this.onTrack, pos: this.pos }; this.set({ playing: false, loading: false }); this.clock(false); this.check(); }
  private lineOver(i: number, round: number) {
    this.check();
    const { solo } = this.view;
    if (solo?.loop && !this.late()) { this.set({ phase: 'gap', hush: AGAIN }); this.quiet(AGAIN, () => this.sing(i, 1)); return; }
    if (solo) { const on = this.late() ? { timer: null, slept: true } : {}; crowdOff(); this.set({ solo: null, playing: false, loading: false, phase: 'idle', ...on }); this.clock(false); this.then = this.nextOf(i); return; }
    const c = this.ctx(), { loop, times } = c.way, last = i === c.lines.length - 1;
    // 定时到了，放完这一句就停；正好是最后一句，就当这一段放完了
    if (this.late()) { if (last && loop === 'list' && !c.range) this.over(); else { this.then = after(c, { line: i, round }); this.doze(); } return; }
    // 「放完这段」：一直在循环的走不到这一段的结尾，停在这一圈的末尾
    if (this.view.timer === 'clip' && round >= times && (loop === 'line' || (c.range ? i >= c.range[1] : loop === 'clip' && last))) { this.then = after(c, { line: i, round }); this.doze(); return; }
    this.run(after(c, { line: i, round }));
  }
  /** 时间到了，停下。再点「放」从停的地方接着 */
  private doze() { this.drop(); crowdOff(); this.set({ timer: null, slept: true, playing: false, loading: false, waiting: false, phase: 'idle', hush: 0 }); this.clock(false); }
  /** 单独放完一句以后再点「放」：从下一句接着；已经是最后一句就从头 */
  private nextOf(i: number): Act { const c = this.ctx(); return enter(c, i + 1 < c.lines.length ? i + 1 : 0); }
  /** 这一段放完了 */
  private over() {
    crowdOff(); this.check(true);
    const { way } = getLearn().prefs, { ids, at, timer, clip, lap, before } = this.view, n = clip!.lines.length;
    this.all = this.whole = this.paid = 0; this.counted = false;
    this.set({ told: true, furthest: n, resumed: null }); this.gone = this.hops = 0;
    this.left.delete(clip!.id); if (!isMade(clip!.id)) update((l) => unstop(l, clip!.id));
    const more = lap < way.laps;
    if (this.late() || (timer === 'clip' && !more)) { this.set({ timer: null, slept: true }); this.rest(n); return; }
    if (more) { const secs = way.rest === 0 ? 0.4 : 2; this.set({ lap: lap + 1, line: 0, round: 1, phase: 'between', hush: secs, playing: true, model: false }); this.quiet(secs, () => this.run(enter(this.ctx(), 0))); return; }
    // 插进来的放完了：原来那张本来在放，就接着放；本来停着的，停在这里等他点「回到」
    if (before && (before.once || at === ids.length - 1)) { if (way.next && before.live) this.goBack({ soft: true }); else this.rest(n); return; }
    if (way.next && ids.length > 1) { if (navigator.onLine || isStored(ids[(at + 1) % ids.length])) this.goto(at + 1, { play: true, between: true }); else this.stall(at + 1); return; }
    this.rest(n);
  }
  private rest(n: number) { this.drop(); this.then = null; this.held = null; this.set({ playing: false, loading: false, waiting: false, phase: 'idle', ended: true, line: n - 1, hush: 0 }); this.view.furthest = n; this.clock(false); }
  private late() { return typeof this.view.timer === 'number' && Date.now() >= this.view.timer; }

  /** 放一段无声，放完做 then */
  private quiet(secs: number, then: () => void, show = true) {
    this.drop();
    const mine = (f: () => void) => () => { if (this.job === me) { this.job = null; f(); } };
    const stop = mine(() => { if (show) this.set({ playing: false, loading: false }); else this.set({ playing: false }); this.clock(false); });
    const me: Job = { stays: true, ended: mine(then), failed: (why) => mine(why === UNLOADED ? then : () => { this.set({ playing: false, loading: false }); this.clock(false); })(), stopped: stop };
    this.job = me; this.clock(true);
    start(me, silence(secs), 0, 1);
  }
  /**
   * 录音读不到：放着无声的等，读到了自己接着放。不出声的话，锁屏的手机就把这一页停了。
   * 没网时，列表后面有存下来的就先放那一段，都没有才等；有网只是慢，就一直等它。录音没有、坏了，等也没用，跳过去。
   */
  private stall(to: number, line = 0, track = true) {
    const n = this.view.ids.length, at = ((to % n) + n) % n, me = ++this.serial, since = Date.now(), id = this.view.ids[at], key = `${id}/${track ? '' : line}`;
    this.stuck = { key, n: this.stuck.key === key ? this.stuck.n + 1 : 0 }; this.wants = true;
    this.set({ playing: true, loading: false, offline: true, weak: navigator.onLine, error: null, phase: 'idle', waiting: false, hush: 0 });
    const mine = () => me === this.serial && this.view.offline, whole = () => { const { way } = getLearn().prefs; return straight({ way, range: null }, { track: { path: '', starts: [] } }); };
    let looked = false, busy = false;
    /** 真的连不上：找后面存下来的 */
    const none = async () => {
      if (!mine()) return;
      if (this.view.weak) this.set({ weak: false });
      if (looked || this.hops > 4) return; looked = true;
      const i = await nextStored(this.view.ids, at + 1, whole(), (x) => this.load(x)); if (i === null || !mine()) return;
      this.stuck.key = ''; this.hops++; this.goto(i, { play: true, between: true }); this.set({ skipped: { what: 'stored' } });
    };
    // 网慢的时候，前一次还没回来就不再要，免得几份抢着下
    const probe = async (now = false) => {
      if (busy && !now) return; busy = true;
      if (this.view.weak !== navigator.onLine) this.set({ weak: navigator.onLine });
      try {
        const c = await this.load(id); if (!mine()) return; if (!c) { this.leap(at, line, true); return; }
        const r = await fetch(absolute(`./audio/${track && c.track ? c.track.path : (c.lines[line] ?? c.lines[0]).recording}`)); if (!mine()) return;
        if (r.ok && this.stuck.n < TRIES) this.goto(at, { line, play: true, between: at !== this.view.at }); else if (r.ok || r.status === 404) this.leap(at, line, track);
      } catch { await none(); } finally { busy = false; }
    };
    const again = () => {
      if (me !== this.serial) return;
      if (this.late()) { this.doze(); this.set({ offline: false }); return; }
      if (Date.now() - since > HOLD) { this.set({ playing: false, offline: false, error: UNLOADED }); this.clock(false); return; }
      void probe();
      this.quiet(RETRY, again);
    };
    this.probe = () => { if (mine()) void probe(true); };
    this.quiet(RETRY, again); void probe();
  }
  /** 放不出来的那一句、那一段，跳过去。只有这一段、又是整段坏了的，没地方可去，照实说 */
  private leap(at: number, line: number, track: boolean) {
    const { clip, ids } = this.view, skipped = { what: track ? 'clip' : 'line' } as const;
    this.stuck.key = '';
    if (!track && clip && line + 1 < clip.lines.length) { this.set({ offline: false, skipped }); this.playFrom(line + 1); return; }
    if (ids.length > 1 && ++this.gone < 5) { this.goto(at + 1, { play: true, between: true }); this.set({ skipped }); return; }
    this.gone = 0; this.drop(); this.set({ playing: false, offline: false, error: UNLOADED }); this.clock(false);
  }
  /** 放下现在的声音，不改画面 */
  private drop() { const j = this.job; this.job = null; if (j) rest(j); this.quit(); }
  private crowd() { const { clip } = this.view; if (clip?.noise === 1 && getLearn().prefs.noise) crowdOn(clip.lv); else crowdOff(); }

  /* ---------- 按钮 ---------- */
  toggle = () => {
    const v = this.view; if (!v.clip) { if (v.ids.length && !v.playing) this.reload(); else if (v.playing) this.pause(); return; }
    if (v.playing) { this.pause(); return; }
    this.awake();
    if (v.ended) this.set({ lap: 1 });
    if (v.ended || !v.touched) { this.playFrom(v.ended ? v.range?.[0] ?? 0 : v.line); return; }
    if (this.held && v.phase === 'line') { const { track, pos } = this.held; this.held = null; if (track === !!(v.clip.track && (v.solo || straight(this.ctx(), v.clip)))) this.sing(v.line, v.round, pos, v.model); else this.sing(v.line, v.round, undefined, v.model); return; }
    if (this.then) { this.run(this.then); if (v.waiting) this.set({ hop: this.view.hop + 1 }); return; }
    this.playFrom(v.line);
  };
  /** 停着的时候定时已经过了：这会儿他又来放，那个定时不算了 */
  private awake() { if (!this.view.playing && this.late()) this.set({ timer: null }); }
  pause = () => {
    if (!this.view.playing) return;
    const j = this.job; this.wants = false;
    if (!j) { this.set({ playing: false, loading: false, offline: false }); this.clock(false); return; } // 对话还在读：让它读完，只是不放
    if (this.view.offline) this.serial++;
    const t = rest(j); if (t !== null || this.tongue) j.stopped(t ?? 0);
    if (this.view.offline) this.set({ offline: false, error: UNLOADED });
  };
  /** 从第 i 句开始，照现在的放法往下放 */
  playFrom = (i: number) => {
    const { clip, range } = this.view; if (!clip) return;
    this.awake();
    const n = Math.max(0, Math.min(clip.lines.length - 1, i));
    this.drop(); this.set({ solo: null, hop: this.view.hop + 1, ...(range && (n < range[0] || n > range[1]) ? { range: null } : {}) });
    this.run(isTurn(this.ctx(), n) ? enter(this.ctx(), n) : { do: 'line', line: n, round: 1 });
  };
  /** 只放第 i 句。loop 一直重复，直到停下或者放别的；rate 这一次放多快 */
  only = (i: number, o: { loop?: boolean; rate?: number } = {}) => { if (!this.view.clip?.lines[i]) return; this.drop(); this.then = null; this.set({ solo: { line: i, loop: !!o.loop, rate: o.rate } }); this.sing(i, 1); };
  /** 单独循环着的那一句，放完这遍就停 */
  unloop = () => { const { solo } = this.view; if (solo?.loop) this.set({ solo: { ...solo, loop: false } }); };
  /** 上一句。这句放了一会儿了，或者已经放完、停着等他点，先回这句开头：多半是刚才没听清 */
  back = () => {
    const { line, phase, clip, touched, ended } = this.view; if (!clip) return;
    const pos = this.held?.pos ?? this.pos, from = this.onTrack && clip.track ? pos - clip.track.starts[line] : pos;
    const again = touched && (ended || phase === 'gap' || phase === 'idle' || (phase === 'line' && from > BACK));
    this.playFrom(again ? line : line - 1);
  };
  /** 还有下一句可以去。最后一句放着的时候没有，除非在循环 */
  hasNext = () => { const { clip, line, waiting, ended, range } = this.view; return !!clip && !ended && (waiting || !!range || line + 1 < clip.lines.length || getLearn().prefs.way.loop === 'clip'); };
  /** 下一句。停着等的时候，就是「好了，走」 */
  forward = () => {
    const { line, clip, waiting, range } = this.view; if (!clip || !this.hasNext()) return;
    if (waiting && this.then) { this.run(this.then); this.set({ hop: this.view.hop + 1 }); return; }
    this.playFrom(range && line >= range[1] ? range[0] : line + 1 < clip.lines.length ? line + 1 : 0);
  };
  /** 只放第 a 到第 b 句，来回放。null 取消 */
  setRange = (r: [number, number] | null) => { this.set({ range: r && [Math.min(...r), Math.max(...r)] }); if (this.view.range) this.playFrom(this.view.range[0]); else this.apply(); };
  /** 放慢开、关。正在放的那句马上变，不重来 */
  setSlow = (slow: boolean) => { this.set({ slow }); if (this.job && this.view.phase === 'line') setRate(this.job, this.rate(this.view.line)); };
  setTimer = (timer: Timer) => this.set({ timer });
  /** 点词、开文桑：先停下，记住放到哪。本来就停着的不记 */
  hold = () => { if (!this.holds++) this.kept = null; const { playing, clip, line, solo } = this.view; if (!playing || !clip) return; this.pause(); this.kept = { id: clip.id, line, solo }; };
  /** 关掉了：因为它才停的，从那一句开头接着放。这中间他自己点过别的，就不管了 */
  unhold = () => {
    if (this.holds) this.holds--; const k = this.kept; if (this.holds || !k) return;
    this.kept = null; if (this.view.playing || this.view.clip?.id !== k.id) return;
    if (k.solo) this.only(k.line, k.solo); else this.playFrom(k.line);
  };
  /** 开关、倍速变了：马上生效，正在放的那句不断。不带 old：改的是「放哪几句」 */
  private apply(old?: Prefs) {
    const { clip, playing, line, round, waiting, phase, solo, hush } = this.view; if (!clip) return;
    if (this.job && phase === 'line') { setRate(this.job, this.rate(line)); this.crowd(); if (this.onTrack && !solo) this.stopAt = straight(this.ctx(), clip) ? null : stopOf(clip.track!.starts, line); return; }
    if ((old && getLearn().prefs.way === old.way) || solo) return;
    const c = this.ctx();
    // 停着等、留空的时候换了放法：照新的重新想。新的放法在这里不用等，就接着走，不用他再点一下
    if (waiting || (playing && (phase === 'gap' || phase === 'turn'))) {
      const a = phase === 'turn' ? enter(c, line) : after(c, { line, round });
      const same = waiting ? a.do === 'wait' : a.do === 'hush' && Math.abs(a.secs - hush) < 0.1;
      if (same && 'as' in a && a.as === phase && a.line === line) this.then = a.then; else this.run(a);
    } else if (!playing && this.then && !this.view.ended) this.then = this.nextOf(line);
  }

  /** 清空记录：停下，列表也不留。放过几秒不补记，那是正要清掉的 */
  clear = () => {
    this.serial++; this.drop(); crowdOff(); clearTimeout(this.saveTimer);
    this.then = null; this.held = null; this.all = this.whole = this.paid = 0; this.named = ''; this.trail = []; this.kept = null;
    this.view = FRESH; this.subs.forEach((f) => f());
    try { localStorage.removeItem(KEY); } catch { /* 本来就没存进去 */ }
    if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; }
  };

  /* ---------- 记下听了多少 ---------- */
  private check(done = false) {
    const { clip } = this.view; if (!clip || isMade(clip.id)) return;
    const sec = headOf(clip.id)?.sec ?? 10;
    if (this.counted || (!done && this.whole < sec * ENOUGH) || (done && this.whole < sec * 0.3)) return;
    this.counted = true; const secs = this.all - this.paid; this.paid = this.all;
    update((l) => hear(l, clip.id, secs, Date.now(), has)); keep();
  }
  /** 离开、关掉之前，把放过的时间补上 */
  private settle() { if (!this.view.clip) return; this.check(); const secs = this.all - this.paid; if (secs >= 1) { this.paid = this.all; update((l) => listenMore(l, secs, Date.now())); } }
  /** 没放完就走：记住停在第几句，下次点开从这里接。放完过的、最后一句的不算；刚听两句的不记，记过的只往后走，点了「从头放」才往回改 */
  private mark(skip = false) {
    const { clip, line, touched, ended, told } = this.view, st = clip && getLearn().clips[clip.id]; if (!clip || isMade(clip.id) || !touched || ended || told || st?.sure) return;
    if (line >= clip.lines.length - 1) { this.left.delete(clip.id); update((l) => unstop(l, clip.id)); return; }
    const sec = headOf(clip.id)?.sec ?? 0;
    // 长的，不管听了多久，这一次打开里都记得刚才在哪句：点错了「下一段」，点回来还在原处
    if (sec >= LONG) this.left.set(clip.id, line);
    if (st?.stop ? line < st.stop && !this.redo : (skip && sec < LONG) || (this.all < HALF && this.all < sec * PART && line < clip.lines.length * PART)) return;
    update((l) => stopAt(l, clip.id, line, Date.now()));
  }
  /** 他自己点走的：没听到一大半，记一下，下次排在后面 */
  private skip() { const { clip, touched, error } = this.view; this.settle(); this.mark(true); if (clip && touched && !this.counted && !error && !isMade(clip.id) && !this.view.told) update((l) => pass(l, clip.id, Date.now())); }

  /* ---------- 锁屏、耳机 ---------- */
  private clock(on: boolean) { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; }
  private named = '';
  private session() {
    if (!('mediaSession' in navigator)) return;
    const { clip } = this.view; if (!clip || this.named === clip.id) return;
    this.named = clip.id;
    // 标题常常就是答案，锁屏上只写场合和地方
    const where = isMade(clip.id) ? (clip.id.startsWith('book') ? common.names.book : clip.id.startsWith('say') ? common.names.mine : common.names.phrases) : place.signs[sceneNoOf(clip.id)] ?? '';
    if ('MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata({ title: clip.scene || where, artist: clip.scene ? where : common.app, artwork: [{ src: absolute('./pwa-512.png'), sizes: '512x512', type: 'image/png' }] });
    const on = (a: MediaSessionAction, f: (() => void) | null) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { /* 不认识的按钮 */ } };
    // 锁屏上的「播放」有时在放着的时候也会来一下，不能当成开关
    on('play', () => { if (!this.view.playing) this.toggle(); }); on('pause', this.pause);
    // 一口气往下放的，前后是一段；一句一句来的，前后是一句。快退快进不接：iPhone 上接了它们，就不给前后两个键
    const byLine = () => { const { clip: c } = this.view; return !!c && (isMade(c.id) || !!this.view.range || !straight(this.ctx(c), c)); };
    on('previoustrack', () => { if (byLine()) this.back(); else this.prev(); }); on('nexttrack', () => { if (byLine() && this.hasNext()) this.forward(); else this.next(); });
    on('seekbackward', null); on('seekforward', null);
  }
}

export const deck = new Deck();
export const useDeck = (): DeckView => useSyncExternalStore(deck.subscribe, () => deck.view, () => deck.view);
/** 现在这一段是哪一段 */
export const nowId = (v: DeckView) => v.ids[v.at] as string | undefined;
