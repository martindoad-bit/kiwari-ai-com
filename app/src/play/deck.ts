// 【系统：播放｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/**
 * 播放页的声音，全 App 只有一个，换页面也不断。
 * 界面用 useDeck() 看现在的样子，用 deck.xxx() 叫它做事。怎么放、多快存在 prefs 里，改了马上生效，不用告诉它。
 *
 * 两种放法：中间一句都不用停的，放整段录音；要停、要留空的，一句一个录音地放（锁屏时定时器不准，靠「放完」来接最稳）。
 * 停顿放的是无声录音：手机在后台会把没有声音的页面停掉。
 */
import { useSyncExternalStore } from 'react';
import { crowdOff, crowdOn } from '../audio/crowd';
import { absolute, rest, setRate, start, UNLOADED, type Job } from '../audio/engine';
import { preload } from '../audio/one';
import { clampLine, factorOf, lineAt, nextEdge, paced, seekOf, slowly, stopOf } from '../audio/timing';
import { readOut, readyToSay } from '../audio/voice';
import { getHas } from '../content';
import { common, play as words } from '../copy';
import { headOf, hear, isLong, listenMore, pass, stopAt, unstop, visit, type Has } from '../engine';
import { dayNo } from '../engine/day';
import { isStored } from '../offline';
import { later, soon } from '../quiet';
import { spoken } from '../steps/ear';
import { getLearn, keep, setPrefs, sub as watchLearn, update } from '../store';
import { stir } from '../time';
import type { Clip, Prefs } from '../types';
import { asStep, stepOf, type Dial } from './level';
import { baseOf, filling, isMade, isStray, nextAt, placeOf, queueOf, stayKey, switched, turns, unitAt, type Source } from './list';
import { missed } from './missed';
import { readSaved, type Saved } from './queue';
import { after, enter, follow, goesOn, PLAIN, playOf, restOf, straight, type Act, type Ctx, type Cur } from './steps';
import { nextStored } from './stored';
import { whereOf } from './title';
import { loadClip } from './virtual';

export type Timer = number | 'clip' | null;
/** 从播放页里点出去听别的之前，停在哪。live：那时候正放着，听完就自己接上 */
export interface Before { src: Source | null; ids: string[]; at: number; line: number; end?: true; live?: true }
/** 单独放一句。rate 放几倍；then 放完停在那儿，再点「放」做什么；end 本来就停在这一段的结尾，放完回到那里；go 中间他停过、又按了放：这句放完接着往下走，不停了 */
export interface Solo { line: number; rate?: number; then?: Act; end?: true; go?: true }
export interface DeckView {
  src: Source | null;
  ids: string[]; at: number;
  /** 现在这一段。null：还在读，或者读不出来（看 bad） */
  clip: Clip | null;
  /** failed 没读出来，能再试；missing 没有这一段 */
  bad: 'failed' | 'missing' | null;
  /** 正在放（留空、停顿也算） */
  playing: boolean;
  /** 点了还没出声：录音还在读 */
  loading: boolean;
  line: number; round: number;
  /** idle 停着；line 正在放一句；gap 句子后面的停顿；echo 空着给你跟着说；turn 轮到你说；between 马上放这一段（先看一眼场合）；rest 放完一段留几秒，他不碰就接下一段 */
  phase: 'idle' | 'line' | 'gap' | 'echo' | 'turn' | 'between' | 'rest';
  /** 停下来等他点：点「放」或者「下一句」就接着走 */
  waiting: boolean;
  /** 这一次停顿几秒，画倒数用 */
  hush: number;
  solo: Solo | null;
  /** 停在这一段的结尾（留着那几秒的时候也算） */
  ended: boolean;
  /** 停在结尾以后又点开看的那一句 */
  picked: number | null;
  /** 这一段放过任何一句 */
  touched: boolean;
  /** 这一段从头到尾放完过 */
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
  /** 在补这件事里前面漏下的几段：接下来只放没听过的 */
  fill: boolean;
  /** 这一段里按过几次「没听懂」（从头再来，重新数）；clean 换到这一段以后一次都没按过 */
  misses: number; clean: boolean;
  /** 从播放页里点出去听别的（一问的各种说法、词卡里的例句）：原来那一处。goBack() 回去 */
  before: Before | null;
  /** 正在放的是「说完放示范」的示范 */
  model: boolean;
  /** 换到一段、跳到半路，每次加一：画面直接到那一句，不当成他自己翻走的 */
  visit: number;
  /** 他自己换到哪一句（上一句、下一句、句子条），每次加一。展开着的工具跟着过去；自己往下放的不加 */
  hop: number;
  /** 有一句、一段放不出来，自己跳过去了；stored：没网，跳到了后面存下来的。每跳一次换一个新的，界面拿它说一声 */
  skipped: { what: 'line' | 'clip' | 'stored' } | null;
  /** 一段放完，正在问第几句（asker 给的）。这时候 ended、told 一直是 true；playing 且 phase 是 rest，就是在倒数 */
  asking: number | null;
  /** 问了他没答，倒数到最后几秒：马上接下一段了，不给答案。只在 asking 有、正倒数的时候才会是 true；碰一下屏幕就收回去 */
  leaving: boolean;
  /** 记下「停在哪」的那一段，是拨在几档的时候放起来的。跟现在拨的不一样，就是他后来自己拨过了。null 不知道。放出来的都是 1 到 5；还认老的三堆，是等页·首页的测试换完，换完只剩 Step */
  dial: Dial | null;
}
const CLIP = { clip: null, bad: null, line: 0, round: 1, phase: 'idle', waiting: false, hush: 0, solo: null, ended: false, picked: null, touched: false, told: false, furthest: 0, error: null, offline: false, weak: false, model: false, misses: 0, clean: true, asking: null, leaving: false } as const;
const FRESH: DeckView = { src: null, ids: [], at: 0, ...CLIP, playing: false, loading: false, timer: null, fill: false, before: null, visit: 0, hop: 0, skipped: null, dial: null };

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

/* ---------- 存着的 ---------- */
const KEY = 'kiwari.queue';
/** dial 是播放自己多记的（DeckView 里的），以前存的没有；旧版存的是老的三堆，换成档 */
type Kept = Saved & { dial?: Dial };
const read = (): Kept | null => { try { const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { dial?: unknown } | null, x = readSaved(raw), dial = asStep(raw?.dial); return x && { ...x, ...(dial ? { dial } : {}) }; } catch { return null; } };
/** 一处能放的几段。拼起来的只有它自己 */
const idsOf = (src: Source | null, id: string) => (!src || src.by === 'made' ? [id] : queueOf(src));

/** 真放了这么多，才算听过一遍 */
const ENOUGH = 0.6;
/** 这么长的（秒）才算长：他自己跳走的短对话，不记停在哪，那多半是不想听了 */
const LONG = 30;
/** 真放了三成，或者这么多秒，或者走过了三成的句子，才算「没听完」；翻两下就走的不算 */
const PART = 0.3, HALF = 20;
/** 一句开头这么多秒以内再按「上一句」，退到上一句；过了就回这句开头 */
const BACK = 1;
/** 循环这段：放完隔几秒再来 */
const LAP = 1.4;
/** 听一件事，一段放完留几秒：再来一遍、换你说、下一段。有「这段常用的」那张卡的，多留一会儿，看得完；长对话后面还能去做题，留十五秒。碰一下屏幕就不走了 */
const LINGER = 6, READ = 12, FAR = 15;
/** 一段放完问一句：先停一下，再放那一句；放完一共等他这么多秒，不答就接下一段，不给答案（裁决 131）。想八秒还没选，多半是不打算答了（裁决 126 的八秒）；最后这么多秒，让他看得出要走了 */
const PAUSE = 0.6, WAIT = 12, GOING = 4;
/** 场合至少看这么多秒：他自己点的下一段 ／ 留过那几秒、自己接下去的 */
const GLANCE = 1, LOOK = 2;
/** 耳机上的「上一首」：这一段放过这么多秒，回这段开头；不到，去上一段 */
const AGAIN = 2;
/** 没网时：隔几秒试一次，一共等多久（毫秒）。录音读得到、却放不出来的，试这么多次就跳过去；连着几段都没有录音，就停下 */
const RETRY = 5, HOLD = 180_000, TRIES = 2, DEAD = 3;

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
  /** 一句一个的录音读不到（没网，只存过整段的）：这一段改从整段录音里一句一句地放 */
  private byTrack = '';
  /** 这一段放了几秒：all 全部，whole 不算单独点的句子；paid 已经记进去的 */
  private all = 0; private whole = 0; private paid = 0; private counted = false;
  private saveTimer = 0;
  /** 哪一句放不出来、几次了；连着几段都没有 */
  private stuck = { key: '', n: 0 }; private gone = 0; private dead = 0;
  /** 没网时连着跳了几次都没放出一段来：别一直跳 */
  private hops = 0;
  /** 真放过的几段，先后照放的来，各是哪张单子里的。「上一段」照它走 */
  private trail: { id: string; src: Source | null; ids: string[] }[] = [];
  /** 换了单子、还没换段的时候：眼前这一段原来在的那张 */
  private book: { src: Source | null; ids: string[] } | null = null;
  /** 手机正在念的那一句，叫一下就不念了 */
  private tongue: (() => void) | null = null;
  /** 因为点词、开文桑停下的：放到哪一句；叠着开了几层 */
  private kept: { id: string; line: number; solo: Solo | null } | null = null; private holds = 0;
  /** 没网等着的时候：马上再试一次 */
  private probe = () => {};
  /** 这一段读好了要不要放。还在读的时候他按了停，读好了也不出声 */
  private wants = false;
  /** 正在放的这句是自己放下来的，不是他点过来的 */
  private flowed = false;
  /** 从搜索、复习点进来看一眼的那一段：不改「停在哪」，接着往下听到别的段才算 */
  private peek: string | null = null;
  /** 这次打开以后放完过、跳过去的几段：补漏的时候不再叫他听。没真听的，下次打开还在 */
  private ran = new Set<string>();
  /** 他自己点进来的是哪一处。自己接过去的别的事，只记那件事停在哪，首页的「接着听」不换成它 */
  private own: string | null = null;
  /** 一段放完，问他第几句；null 不问。播放页装上，离开时拿掉。一段放完一次只叫一次 */
  asker: ((clip: Clip) => number | null) | null = null;
  /** 提问的时候：calm 他碰过屏幕，不再倒数；chose 他选了，在等页面叫 answered */
  private calm = false; private chose = false;
  /** 正在放示范的是第几句，放完要空着给他跟着说；-1 不用。停在半句再接着放，也还记着 */
  private room = -1;
  /** 这一遍里他自己往后跳过：不是整段放下来的，放完不问 */
  private jumped = false;

  /* ---------- 画面 ---------- */
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  private set(v: Partial<DeckView>) {
    const old = this.view; this.view = { ...old, ...v };
    // 不在倒数了（选了、碰了、收了题、再放一遍），「要走了」也收回去
    if (this.view.leaving && (this.view.asking === null || !this.view.playing || this.view.phase !== 'rest')) this.view.leaving = false;
    if (v.line !== undefined || v.at !== undefined || v.ids || v.ended !== undefined || v.before !== undefined) { if (this.view.touched) this.view.furthest = Math.max(this.view.furthest, this.view.line); this.save(); }
    this.subs.forEach((f) => f());
  }
  private save(now?: boolean) {
    clearTimeout(this.saveTimer);
    const go = () => {
      const { src, ids, at, ended, before: b, dial } = this.view, line = this.spot(), id = ids[at]; if (!id || !src) return;
      const saved: Kept = { src, id, line, t: Date.now(), ...(ended ? { end: true } : {}), ...(this.peek === id ? { peek: true } : {}), ...(b?.src ? { before: { src: b.src, id: b.ids[b.at], line: b.line, ...(b.end ? { end: true } : {}), ...(b.live ? { live: true } : {}) } } : {}), ...(dial ? { dial } : {}) };
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* 存不了，下次从记下的那一处接 */ }
    };
    if (now) go(); else this.saveTimer = window.setTimeout(go, 400);
  }
  /** 打开 App：把上次的接回来，不出声 */
  boot() {
    const x = read(); later(loadHas);
    if (x) {
      const spot = (s: NonNullable<Saved['before']>): Before => { const ids = idsOf(s.src, s.id); return { src: s.src, ids, at: Math.max(0, ids.indexOf(s.id)), line: s.line, ...(s.end ? { end: true } : {}), ...(s.live ? { live: true } : {}) }; };
      const { line } = x, me = this.serial, ids = idsOf(x.src, x.id), at = Math.max(0, ids.indexOf(x.id));
      this.view = { ...FRESH, src: x.src, ids, at, line, before: x.before ? spot(x.before) : null, fill: filling(x.src, ids, at, this.isPast), dial: x.dial ?? stepOf(getLearn().prefs) };
      // 放法不跨天：昨天换成跟读、换你说的，今天还是从听开始
      if (dayNo(x.t) !== dayNo(Date.now())) setPrefs({ way: PLAIN });
      // 上次是被手机关掉的，没来得及记：从这里补上
      if (x.peek) this.peek = x.id;
      const k = stayKey(x.src, ids, at); if (k && !x.end && !x.peek && !x.before && x.t > (getLearn().stays[k]?.at ?? 0)) this.stay(k, x.id, line, x.t);
      this.load(x.id).then((c) => {
        if (me !== this.serial || this.view.clip) return;
        if (!c) { this.set({ bad: 'missing' }); return; }
        this.set({ clip: c, line: clampLine(c.lines.map((_, i) => i), this.view.line), ...(x.end ? { ended: true, touched: true, told: true, clean: false, furthest: c.lines.length } : {}) });
      }, () => { if (me === this.serial) this.set({ bad: 'failed' }); });
    }
    const away = () => { this.settle(); this.mark(); this.save(true); };
    addEventListener('pagehide', away);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') return; away(); if (this.view.asking !== null) this.offstage(); else if (this.view.phase === 'rest' && this.view.playing) this.on(LOOK); });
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
   * 放。line：从第几句，不写就从头。换过来的都从听开始：上回拨的跟读、换你说、每句停一下、循环，不带过来。aside：从播放页里点出去听一会儿别的，原来那一处留在 before 里，只留一层。
   * peek：从搜索、复习点进来的这一段，不改这件事停在哪。
   * 要在点击里直接叫
   */
  open(src: Source, ids: string[], at = 0, o: { line?: number; play?: boolean; aside?: boolean; peek?: boolean } = {}) {
    if (!ids.length) return;
    readyToSay();
    const v = this.view, before: Before | null = o.aside && v.ids.length && v.bad !== 'missing' ? v.before ?? { src: v.src, ids: v.ids, at: v.at, line: this.spot(), ...(v.ended ? { end: true } : {}), ...(v.playing ? { live: true } : {}) } : null;
    this.mark(); this.swap(src, ids, before);
    // 先放下旧的那一段，再改放法：反过来的话，停在「轮到你」的那段一看不用等了，自己就接着放
    if (!o.aside && src.by !== 'made') setPrefs({ way: PLAIN });
    if (!o.aside) { this.peek = o.peek ? ids[at] : null; this.own = this.whose(src, ids, at); }
    this.goto(Math.min(Math.max(0, at), ids.length - 1), { line: o.line, play: o.play ?? true });
  }
  private swap(src: Source | null, ids: string[], before: Before | null) {
    this.settle(); this.serial++; this.drop(); crowdOff(); this.then = null; this.held = null; this.trail = [];
    this.set({ ...CLIP, src, ids, at: 0, before, playing: false, loading: false });
  }
  /** 回到点出去之前，从原来那一句接着。soft：自己接上的，先看一眼场合 */
  goBack = (o: { play?: boolean; soft?: boolean } = {}) => {
    const b = this.view.before, play = o.play ?? !!b?.live; if (!b) return;
    this.mark(); this.swap(b.src, b.ids, null);
    if (b.end && play && this.more()) { this.view = { ...this.view, at: b.at }; this.on(); return; }
    this.goto(b.at, { line: b.line, play: play && !b.end, between: o.soft });
    if (b.end) this.set({ ended: true, touched: true, told: true, clean: false, furthest: b.line + 1 });
  };
  /** 离开播放页：点出去听的到此为止，回到原来那一处。原来正放着、刚才也没按停的，接着出声 */
  leave = () => { const { before, playing, ended } = this.view; this.settle(); this.mark(); if (before) this.goBack({ play: !!before.live && (playing || ended) }); else if (this.view.asking !== null) this.offstage(); };
  /** 「接着听」：从停的那句放 */
  resume = () => { if (this.view.before) this.goBack({ play: true }); else if (!this.view.playing) this.toggle(); };
  hasMore = () => this.more();
  /** 后面还有没有 */
  private more() { return this.view.ids.length > 1 && turns(this.view.src); }
  /** 放完了，这个地方又没有别的事（邮局、药店）：接下去还是它自己，那就停下，不从头转圈 */
  private alone() { const { src, ids, at } = this.view, x = this.ahead(); return x.done && unitAt(x.src, x.ids, x.to) === unitAt(src, ids, at); }
  /** 这张单子里，接下来是第几段；done 这一档一段不剩了，to 是下一件的（list.ts 的 nextAt） */
  private step() { const { src, ids, at, fill } = this.view; return nextAt(src, ids, at, this.isPast, fill); }
  /** 接下来放哪张单子的第几段。开关拨到另一档去了的，从那一档里放起（list.ts 的 switched） */
  ahead = (): { src: Source | null; ids: string[]; to: number; done: boolean } => {
    const { src, ids, at, dial } = this.view, level = stepOf(getLearn().prefs), x = switched(src, ids, at, level, this.isPast);
    // 听完的是别的档的一段（单子上点的、旧版停下的：list.ts 的 isStray），拨着的这一档又都听过了：这件事就算放完，不把听过的从头再放。他刚拨过来的不算，那是他要的
    if (x) return x.src.by === 'unit' && isStray(unitAt(src, ids, at), ids[at], level, dial) && this.isPast(x.ids[x.to]) ? { ...x, ...nextAt(x.src, x.ids, x.to, this.isPast, true) } : { ...x, done: false };
    const here = { src, ids, ...this.step() }; if (!here.done || src?.by !== 'unit' || src.level === level) return here;
    // 这件事没有他拨的那一档，放的是退到的几段，也放完了：下一件照开关来，不照原来那张单子
    const to = { by: 'unit', unit: unitAt(src, ids, at), level } as const, all = queueOf(to); return { src: to, ids: all, ...nextAt(to, all, all.indexOf(ids[at]), this.isPast, true) };
  };
  /** 播放列表里摆哪张单子。at 是 -1：正放着的这段不在里面 */
  list = (): { src: Source | null; ids: string[]; at: number } => { const { src, ids, at } = this.view, x = this.ahead(); return x.ids === ids ? { src, ids, at } : { src: x.src, ids: x.ids, at: x.ids.indexOf(ids[at]) }; };
  private isPast = (id: string) => this.ran.has(id) || !!getLearn().clips[id]?.heard;
  /** 哪件事、哪个地方，不管哪一档 */
  private whose(src: Source | null, ids: string[], i: number) { const k = stayKey(src, ids, i); return k && baseOf(k); }
  /** 换成另一张单子。声音还没换，goto 才换 */
  private adopt({ src, ids, to }: { src: Source | null; ids: string[]; to: number }) { const { src: was, ids: old } = this.view; if (ids === old) return; this.book = { src: was, ids: old }; this.view = { ...this.view, src, ids, at: to, fill: false }; }
  /** 去第 i 段。between：自己接着放下来的，先停一下让他看一眼场合 */
  private goto(i: number, o: { line?: number; play?: boolean; /** 几秒；true 照场合的长短给 */ between?: boolean | number; /** 刚才点错了、点回来的：还在原来那句 */ resume?: boolean; /** 往回走的，不算新放的 */ back?: boolean }) {
    const n = this.view.ids.length; if (!n) return;
    this.settle(); this.drop();
    const at = ((i % n) + n) % n, id = this.view.ids[at], me = ++this.serial, hit = isMade(id) ? undefined : this.ready.get(id), { clip: was, touched } = this.view;
    if (was && touched && !o.back && was.id !== id) this.trail = [...this.trail, { id: was.id, src: this.view.src, ids: this.view.ids, ...this.book }].slice(-100);
    this.book = null;
    const first = o.line ?? (o.resume ? this.left.get(id) : undefined) ?? 0;
    this.all = this.whole = this.paid = 0; this.counted = false; this.then = null; this.held = null; this.wants = !!o.play; this.flowed = !!o.between; this.pos = 0; this.jumped = false;
    // 没网等到了，还在原来那一句的，不算换了地方
    const moved = was?.id !== id || this.view.line !== first;
    this.set({ ...CLIP, ...(moved ? { visit: this.view.visit + 1 } : {}), at, ...(was?.id === id ? {} : { fill: filling(this.view.src, this.view.ids, at, this.isPast) }), playing: !!o.play, loading: !hit && !!o.play, line: first });
    const begin = (clip: Clip) => {
      const line = clampLine(clip.lines.map((_, k) => k), first);
      this.set({ clip, line, loading: false, bad: null }); this.pin(true);
      if (!this.wants) return;
      if (o.between) { const secs = typeof o.between === 'number' ? o.between : restOf(clip.scene); this.set({ phase: 'between', hush: secs }); this.quiet(secs, () => { if (this.late()) this.doze(); else this.run(enter(this.ctx(clip), line), true); }); } else this.run(enter(this.ctx(clip), line));
      this.warmNext();
    };
    if (hit) { begin(hit); return; }
    const wait = () => this.load(id).then((c) => { if (me !== this.serial) return; if (c) { this.gone = 0; begin(c); } else if (o.between && n > 1 && ++this.gone < Math.min(n, 5)) this.goto(at + 1, o); else this.fail('missing'); }, () => { if (me !== this.serial) return; if (this.wants && (o.between || (this.flows() && !navigator.onLine))) this.stall(at, first); else this.fail('failed'); });
    // 自己接着放时，内容还在读也别没了声音
    if (o.between) this.quiet(2, () => {}, { show: false });
    void wait();
  }
  private fail(bad: 'failed' | 'missing') { this.drop(); this.set({ bad, playing: false, loading: false }); this.clock(false); }
  /** 再试一次读这一段 */
  reload = () => this.goto(this.view.at, { line: this.view.line, play: true });
  /** 这一段从头来 */
  restart = () => { this.set({ visit: this.view.visit + 1, furthest: 0, line: 0, misses: 0 }); this.playFrom(0); };
  /** 后面两段先读着。眼前这段还没出声时等一等，别抢它的 */
  private warmNext() { soon(() => { const { ids, to } = this.ahead(); if (ids.length > 1) this.warm(ids[to]); if (ids[to + 1]) this.warm(ids[to + 1]); }); }
  /** 点了列表里的一段（list 给的那张单子） */
  jump = (i: number) => { const x = this.list(); this.skip(); this.own = this.whose(x.src, x.ids, i); this.adopt({ ...x, to: i }); this.goto(i, { play: true }); };
  /** 这件事放完了，他点了下一件 */
  nextThing = () => { const { src, ids, to } = this.ahead(); this.own = this.whose(src, ids, to); this.next(); };
  /** 下一段，从头。点错了、点「上一段」回来的，还在原来那句（prev）：地铁上单手，一定会点错 */
  next = () => { if (!this.more()) return; const x = this.ahead(); this.skip(); this.adopt(x); if (navigator.onLine) this.goto(x.to, { play: true, between: GLANCE }); else this.stall(x.to); };
  /** 刚才真放过的那一段，在哪张单子的第几个；没有了，才是列表里的上一段。一段都没有，to 是 -1 */
  private earlier(): { src: Source | null; ids: string[]; to: number } {
    const { ids, at, src } = this.view;
    while (this.trail.length) { const x = this.trail.at(-1)!, to = x.ids.indexOf(x.id); if (to >= 0 && x.id !== ids[at]) return { src: x.src, ids: x.ids, to }; this.trail.pop(); }
    return { src, ids, to: at > 0 ? at - 1 : ids.length > 1 && turns(src) ? ids.length - 1 : -1 };
  }
  /** 耳机上的「上一首」：放了一会儿了，多半是刚才没听清，回这段开头；刚开头又按，去上一段 */
  again = () => {
    const { clip, touched, told, ended, phase, line } = this.view, secs = this.held?.pos ?? this.pos;
    if (clip && touched && (phase === 'between' ? told : ended || line > 0 || secs > AGAIN)) this.restart(); else this.prev();
  };
  prev = (line?: number) => { const x = this.earlier(); if (x.to < 0) { this.playFrom(0); return; } this.skip(); this.trail.pop(); this.adopt(x); this.goto(x.to, { play: true, back: true, ...(line === undefined ? { resume: true } : { line }) }); };

  /* ---------- 放 ---------- */
  /** 拼起来的「连着放」有自己的放法：一句两遍 */
  private how(clip = this.view.clip): Pick<Ctx, 'play' | 'slow' | 'twice'> {
    const { way, pace } = getLearn().prefs, play = playOf(way);
    return clip && isMade(clip.id) ? { play: { mode: 'listen', stop: false, loop: play.loop }, twice: true } : { play, slow: pace === 'slow' };
  }
  /** 放完一段接着往下。你一句都不用说的（广播），换你说也没有要停的 */
  private flows() { const { play } = this.how(); return goesOn(play) || (play.mode === 'role' && !this.view.clip?.lines.some((l) => l.isMe)); }
  private ctx(clip = this.view.clip!): Ctx { return { ...this.how(clip), lines: clip.lines, len: (i) => this.len(clip, i) }; }
  private rate(i: number, clip = this.view.clip!) { const l = clip.lines[i]; return this.view.solo?.rate ?? paced(l?.rate ?? factorOf(clip, l?.isMe), getLearn().prefs.pace); }
  /** 第 i 句大约几秒，算上速度 */
  private len(clip: Clip, i: number) {
    const s = clip.track?.starts, l = clip.lines[i], secs = s && i + 1 < s.length ? s[i + 1] - s[i] - 0.3 : (l?.kana.length ?? 8) * 0.13 + 0.4;
    return Math.max(0.8, secs / this.rate(i, clip));
  }
  /** flowed：自己放下来的 */
  private run(a: Act, flowed = false) {
    this.then = null; this.held = null;
    const { clip } = this.view; if (!clip) return;
    if (a.do === 'line') { this.flowed = flowed; this.room = a.echo ? a.line : -1; this.sing(a.line, a.round, undefined, a.model); return; }
    if (a.do === 'end') { this.over(); return; }
    crowdOff();
    if (a.do === 'wait') { this.drop(); this.then = a.then; this.set({ playing: false, loading: false, waiting: true, phase: a.as, line: a.line, round: 1, touched: true, ended: false, hush: 0, model: false }); this.clock(false); return; }
    this.then = a.then;
    this.set({ playing: true, loading: false, waiting: false, phase: a.as, line: a.line, touched: true, ended: false, hush: a.secs });
    // 空着给他说的那几秒，两头各说一声：开口的页挂着，这一截算开口（time/index.ts）
    const mine = a.as === 'echo'; if (mine) stir();
    // 放完时再看接着做什么：留空的时候换了放法，这里已经换掉了
    this.quiet(a.secs, () => { if (mine) stir(); if (this.late()) this.doze(); else if (this.then) this.run(this.then, true); });
  }
  /** 从整段录音里放，还是一句一个录音 */
  private byWhole(clip: Clip) { return !!clip.track && (!!this.view.solo || straight(this.ctx(clip), clip) || this.byTrack === clip.id); }
  /** 放第 i 句。整段能一口气放的，从这句一直放下去 */
  private sing(i: number, round: number, from?: number, model = false) {
    const clip = this.view.clip!, { solo } = this.view, me = this.jobFor(i, round);
    const flat = straight(this.ctx(), clip), whole = this.byWhole(clip);
    this.kept = null; this.holds = 0;
    if (!whole && !clip.lines[i].recording) { this.speak(i, round, model); return; }
    this.job = me; this.onTrack = whole;
    this.stopAt = whole && (solo || !flat) ? stopOf(clip.track!.starts, i) : null;
    this.pos = from ?? (whole ? seekOf(clip.track!.starts, i) : 0);
    this.set({ playing: true, waiting: false, phase: 'line', line: i, round, ended: this.view.asking !== null, touched: true, error: null, offline: false, hush: 0, model });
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
    this.set({ playing: true, loading: false, waiting: false, phase: 'line', line: i, round, ended: this.view.asking !== null, touched: true, error: null, offline: false, hush: 0, model });
    this.session(); this.clock(true); crowdOff();
    start(me, silence(30), 0, 1);
    // 照哪一种写法念，跟练习页是同一条（steps/ear.ts 的 spoken）：整句照原文，短短一个词才念假名
    const off = readOut(spoken(l), this.rate(i), () => { if (this.job !== me) return; this.tongue = null; rest(me); this.job = null; this.lineOver(i, round); });
    if (off) { this.tongue = off; return; }
    rest(me); this.job = null;
    // 这台设备没有日语声音：跳过这句。一句都放不了，停下
    if (this.view.asking !== null) { this.unheard(words.now.failed); return; }
    if (solo || clip.lines.every((x) => !x.recording)) { this.set({ solo: null, playing: false, phase: 'idle', error: words.now.failed }); this.clock(false); return; }
    this.lineOver(i, 9);
  }
  private quit() { const f = this.tongue; this.tongue = null; f?.(); }
  private jobFor(i: number, round: number): Job {
    const mine = (f: () => void) => { if (this.job === me) f(); };
    const me: Job = {
      stays: true,
      tick: (t) => mine(() => {
        // 锁屏时一秒多才报一次；真的跳句子会重新开始放，不从这里过
        const gone = t - this.pos; if (gone > 0 && gone < 4) this.dead = 0;
        // 问的时候多放的那一句，不算他听的
        if (gone > 0 && gone < 4 && this.view.asking === null) { this.all += gone; if (!this.view.solo) this.whole += gone; }
        this.pos = t;
        if (!this.onTrack) return;
        // 定时到了：放完这一句就停
        if (this.stopAt === null && this.late()) this.stopAt = stopOf(this.view.clip!.track!.starts, this.view.line);
        const starts = this.view.clip!.track!.starts;
        if (this.stopAt !== null && t >= this.stopAt) { rest(me); this.job = null; this.lineOver(this.view.line, round); return; }
        const line = lineAt(starts, t);
        if (line === this.view.line) return;
        // 放到一半改成了「每句停一下」这些：到这句开头才发现，从这句起照新的来
        if (!this.view.solo && !straight(this.ctx(), this.view.clip!)) { rest(me); this.job = null; this.lineOver(this.view.line, round); return; }
        this.flowed = true; this.set({ line, round: 1 }); setRate(me, this.rate(line)); this.check();
      }),
      edge: (t) => (this.onTrack ? nextEdge(this.view.clip!.track!.starts, t, this.stopAt) : null),
      loading: (on) => mine(() => { if (on !== this.view.loading) this.set({ loading: on }); }),
      stopped: (t) => mine(() => { this.job = null; this.pos = t; this.halted(); }),
      failed: (why, t) => mine(() => {
        this.job = null; this.pos = t;
        if (why !== UNLOADED) { this.halted(); return; } // 来电话、拔耳机、浏览器不让自己放：停下，等他点
        const { clip } = this.view;
        if (!this.onTrack && clip?.track && this.byTrack !== clip.id) { this.byTrack = clip.id; this.sing(i, round, undefined, this.view.model); return; }
        crowdOff();
        if (this.view.asking !== null) { this.unheard(UNLOADED); return; }
        if (this.flows() && !this.view.solo) { this.stall(this.view.at, this.onTrack ? this.view.line : i, this.onTrack); return; }
        this.held = { track: this.onTrack, pos: t }; this.set({ playing: false, loading: false, phase: 'idle', error: UNLOADED }); this.clock(false);
      }),
      ended: () => mine(() => { this.job = null; this.stuck.key = ''; this.lineOver(this.onTrack ? this.view.clip!.lines.length - 1 : i, round); }),
    };
    return me;
  }
  /** 停在半路上：再点就从这里接着放 */
  private halted() { crowdOff(); this.held = { track: this.onTrack, pos: this.pos }; this.set({ playing: false, loading: false }); this.clock(false); this.check(); this.pin(); }
  private cur(line: number, round: number): Cur { return { line, round, ...(line === this.room ? { echo: true } : {}) }; }
  private lineOver(i: number, round: number) {
    if (this.view.asking !== null) { this.wait(); return; }
    this.check();
    const { solo } = this.view, c = this.ctx();
    if (solo) {
      const then = solo.then ?? follow(c, i);
      crowdOff(); this.set({ solo: null });
      if (this.late()) this.set({ timer: null });
      else if (solo.go && !solo.end) { this.run(then.do === 'line' ? { do: 'hush', secs: 0.4, as: 'gap', line: i, then } : then, true); return; }
      this.set({ playing: false, loading: false, phase: 'idle', ...(solo.end ? { ended: true, picked: i } : {}) }); this.clock(false); if (solo.end) return;
      // 本来就停着等他的（轮到你说），回到那里去等
      if (then.do === 'wait') this.run(then); else this.then = then;
      return;
    }
    const then = after(c, this.cur(i, round));
    // 定时到了，放完这一句就停；正好是最后一句，就当这一段放完了
    if (this.late() && follow(c, i).do !== 'end') { this.then = then; this.doze(); return; }
    this.run(then, true);
  }
  /** 时间到了，停下。再点「放」从停的地方接着 */
  private doze() { this.drop(); crowdOff(); this.set({ timer: null, playing: false, loading: false, waiting: false, phase: 'idle', hush: 0 }); this.clock(false); this.pin(); }
  /** 算放完了一遍 */
  private finish() {
    this.check(true);
    const { clip } = this.view, n = clip!.lines.length;
    this.ran.add(clip!.id);
    this.all = this.whole = this.paid = 0; this.counted = false; this.gone = this.hops = 0;
    this.set({ told: true, furthest: n });
    this.left.delete(clip!.id); if (!isMade(clip!.id)) update((l) => unstop(l, clip!.id));
    this.passOn(); return n;
  }
  /** 这一段放完了 */
  private over() {
    crowdOff(); const n = this.finish(), { timer, before } = this.view, { play } = this.how();
    if (this.late() || timer === 'clip') { this.set({ timer: null }); this.rest(n); return; }
    // 复习的连着放：从头再来，直到他停，或者定时到
    if (play.loop || isMade(this.view.clip!.id)) { this.view.furthest = 0; this.set({ line: 0, round: 1, misses: 0, phase: 'between', hush: LAP, playing: true, model: false }); this.quiet(LAP, () => { if (this.late()) this.doze(); else this.run(enter(this.ctx(), 0), true); }); return; }
    // 点出去听的放完了：原来那一处本来在放，就接着放；本来停着的，停在这里等他返回
    if (before) { if (before.live) this.goBack({ play: true, soft: true }); else this.rest(n); return; }
    const i = this.asker && play.mode === 'listen' && !this.jumped && this.lingers() ? this.asker(this.view.clip!) : null;
    if (i !== null && this.view.clip!.lines[i]) { this.ask(i); return; }
    // 一件事都放完了，他就在播放页上：停下，不替他换一件。锁着、切走的，在别的页听着小播放条的，照旧接着放
    if (this.flows() && this.more() && !this.alone()) { if (!this.lingers()) this.on(); else if (this.ahead().done) this.rest(n); else this.linger(n); return; }
    this.rest(n);
  }
  /** 看着播放页、听的是一件事，才留。混着听的、锁着屏的、去了别的页面的，直接接下去 */
  private lingers() { return this.view.src?.by === 'unit' && !document.hidden && location.hash.startsWith('#/play'); }
  private linger(n: number, secs = isLong(this.view.clip!.id) ? FAR : this.view.clip!.picks?.length ? READ : LINGER) {
    this.drop(); this.then = null; this.held = null;
    this.set({ playing: true, loading: false, waiting: false, phase: 'rest', ended: true, picked: null, line: n - 1, hush: secs, asking: null });
    this.quiet(secs, () => { if (this.late()) { this.set({ timer: null }); this.rest(n); } else this.on(LOOK); });
  }
  /** 留着的那几秒里他碰了屏幕：不自己往下接了，停在这儿等他。提问的时候也是：倒数停掉，正放着的那一句放完，题还在 */
  still = () => { if (this.view.asking !== null) { this.calm = true; if (this.view.phase === 'rest') this.park(); } else if (this.view.phase === 'rest') this.rest(this.view.clip!.lines.length); };
  /** 往下接一段 */
  private on(between: number | true = true) { const x = this.ahead(); this.adopt(x); if (navigator.onLine || isStored(x.ids[x.to])) this.goto(x.to, { play: true, between }); else this.stall(x.to); }
  private rest(n: number) { this.drop(); this.then = null; this.held = null; this.set({ playing: false, loading: false, waiting: false, phase: 'idle', ended: true, picked: null, line: n - 1, hush: 0, asking: null }); this.view.furthest = n; this.clock(false); }

  /* ---------- 一段放完问一句。题和对错归页面，这里只管声音和等 ---------- */
  /** 停在第几句。提问的时候 line 指着问的那句，别处要的还是这一段的结尾 */
  private spot() { const { asking, line, clip } = this.view; return asking === null || !clip ? line : clip.lines.length - 1; }
  /** 不问的话，这会儿会自己接下一段。这件事放完了、每句都停的，不接 */
  private flowing() { return this.flows() && this.more() && !this.ahead().done; }
  private ask(i: number) {
    this.drop(); this.then = null; this.held = null; this.calm = false;
    this.set({ playing: true, loading: false, waiting: false, phase: 'gap', ended: true, picked: null, line: i, hush: PAUSE, asking: i });
    this.quiet(PAUSE, () => { if (this.late()) { this.set({ timer: null }); this.rest(this.view.clip!.lines.length); } else this.single(i); });
  }
  /** 那一句放完了：等他答。不答就接下一段，不给答案，什么都不记（裁决 131）；定时到了的，停下。碰过屏幕的、后面不自己接的，停着等 */
  private wait() {
    crowdOff(); if (this.calm || !this.flowing()) { this.park(); return; }
    this.set({ solo: null, playing: true, loading: false, phase: 'rest', hush: WAIT });
    this.quiet(WAIT, () => { if (this.late() || !this.flowing()) { if (this.late()) this.set({ timer: null }); this.rest(this.view.clip!.lines.length); } else this.on(LOOK); }, { tick: (t) => { if (t >= WAIT - GOING && !this.view.leaving) this.set({ leaving: true }); } });
  }
  /** 停声音、停倒数，题还在 */
  private park() { this.drop(); crowdOff(); this.held = null; this.set({ solo: null, playing: false, loading: false, phase: 'idle', hush: 0, error: null }); this.clock(false); }
  /** 问的那一句放不出来：他没碰过的，不问了，照常往下；他自己点的，照实说，题还在 */
  private unheard(error: string) {
    const n = this.view.clip!.lines.length; this.set({ solo: null });
    if (this.calm) { this.set({ playing: false, loading: false, error }); this.clock(false); } else if (this.flowing()) this.linger(n); else this.rest(n);
  }
  /** 收掉这一题，停着。正放着那一句的，让它放完 */
  private shut() { const { solo, playing, clip } = this.view; if (solo && playing) this.set({ asking: null }); else this.rest(clip!.lines.length); }
  /** 锁屏、去了别的页：不问了。没碰过的马上接下一段；他已经选了的，等页面叫 answered 再接 */
  private offstage() { const { chose } = this; if (this.view.playing && !this.calm && this.flowing()) { this.on(LOOK); return; } this.shut(); this.chose = chose; }
  /** 问的那一句再放一遍，放完重新倒数（碰过屏幕的不倒数） */
  replayAsked = () => { const { asking } = this.view; if (asking === null) return; this.awake(); this.single(asking); };
  /** 他选了一个：停声音、停倒数，等页面叫 answered。这中间页面可以自己放一句别的说法 */
  holdAsk = () => { if (this.view.asking === null) return; this.calm = true; this.park(); this.chose = true; };
  /** 答完了。flow：过几秒自己接下一段；不然停着等他点。题已经收掉了的（他点了下一段），什么都不做 */
  answered = (flow: boolean) => {
    if (this.view.asking === null && !this.chose) return;
    if (!flow || !this.flowing()) this.shut(); else if (this.lingers()) this.linger(this.view.clip!.lines.length, LINGER); else this.on(LOOK);
  };
  private late() { return typeof this.view.timer === 'number' && Date.now() >= this.view.timer; }

  /** 放一段无声，放完做 then。tick 走到第几秒了 */
  private quiet(secs: number, then: () => void, { show = true, tick }: { show?: boolean; tick?(t: number): void } = {}) {
    this.drop();
    const mine = (f: () => void) => () => { if (this.job === me) { this.job = null; f(); } };
    const stop = mine(() => { if (show) this.set({ playing: false, loading: false }); else this.set({ playing: false }); this.clock(false); });
    const me: Job = { stays: true, tick: (t) => { if (this.job === me) tick?.(t); }, ended: mine(then), failed: (why) => mine(why === UNLOADED ? then : () => { this.set({ playing: false, loading: false }); this.clock(false); })(), stopped: stop };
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
    this.set({ playing: true, loading: false, offline: true, weak: navigator.onLine, error: null, phase: 'idle', waiting: false, hush: 0, asking: null });
    const mine = () => me === this.serial && this.view.offline, whole = () => straight(this.how(), { track: { path: '', starts: [] } });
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
    if (ids.length > 1 && ++this.gone < 5 && ++this.dead < DEAD) { this.goto(at + 1, { play: true, between: true }); this.set({ skipped }); return; }
    this.gone = this.dead = 0; this.drop(); this.set({ playing: false, offline: false, error: UNLOADED }); this.clock(false);
  }
  /** 放下现在的声音，不改画面 */
  private drop() { const j = this.job; this.job = null; this.chose = false; if (j) rest(j); this.quit(); }
  private crowd() { const { clip } = this.view; if (clip?.noise === 1 && getLearn().prefs.noise) crowdOn(clip.lv); else crowdOff(); }

  /* ---------- 按钮 ---------- */
  /** 放、停。停着的时候，按了就接着往下走：停在半句的从半句接，一段放完了的去下一段 */
  toggle = () => {
    const v = this.view; if (!v.clip) { if (v.ids.length && !v.playing) this.reload(); else if (v.playing) this.pause(); return; }
    if (v.playing) { this.pause(); return; }
    this.awake();
    // 问的那一句还没放完就停了的（按了停、来电话、没读到），先把它放完
    if (v.asking !== null && (v.phase === 'line' || v.phase === 'gap')) { this.single(v.asking); return; }
    if (v.ended) { if (this.more() && !v.before && !this.how().play.loop) this.on(GLANCE); else this.restart(); return; }
    if (!v.touched) { this.playFrom(v.line); return; }
    if (this.held && v.phase === 'line') { const { track, pos } = this.held; this.held = null; if (v.solo) this.set({ solo: { ...v.solo, go: true } }); if (track === this.byWhole(v.clip)) this.sing(v.line, v.round, pos, v.model); else this.sing(v.line, v.round, undefined, v.model); return; }
    // 最后一句过去了才停的（点了「没听懂」、按了停）：跟自己放完一样，先到段尾。要从头来的，马上来，不空那一下
    if (this.then?.do === 'end') { if (this.how().play.loop || isMade(v.clip.id)) { this.finish(); this.restart(); } else this.over(); return; }
    if (this.then) { const a = this.then; if (v.waiting) this.set({ hop: v.hop + 1 }); this.run(a); return; }
    this.playFrom(v.line);
  };
  /**
   * 轮到你的这一句，好了：放示范，走的就是「说完了」那条路。echo：放完再空几秒跟着说，然后往下。不是轮到你的时候，什么都不做。
   * 要在点击里直接叫
   */
  spoke = ({ echo }: { echo: boolean }) => {
    if (this.view.phase !== 'turn' || this.then?.do !== 'line') return;
    if (echo) this.then = { ...this.then, echo: true };
    this.toggle();
  };
  /** 停着的时候定时已经过了：这会儿他又来放，那个定时不算了 */
  private awake() { if (!this.view.playing && this.late()) this.set({ timer: null }); }
  pause = () => {
    // 去了「复述」「和文桑聊」：题不留着
    if (this.view.asking !== null && !location.hash.startsWith('#/play')) { this.rest(this.view.clip!.lines.length); return; }
    if (!this.view.playing) return;
    if (this.view.phase === 'rest') { this.still(); return; }
    const j = this.job; this.wants = false;
    if (!j) { this.set({ playing: false, loading: false, offline: false }); this.clock(false); return; } // 对话还在读：让它读完，只是不放
    if (this.view.offline) this.serial++;
    const t = rest(j); if (t !== null || this.tongue) j.stopped(t ?? 0);
    if (this.view.offline) this.set({ offline: false, error: UNLOADED });
  };
  /** 从第 i 句开始，照现在的放法往下放 */
  playFrom = (i: number) => {
    const { clip } = this.view; if (!clip) return;
    this.awake(); this.jumped = i > 0 && (this.jumped || this.view.ended || i > Math.max(this.view.furthest, this.view.line));
    this.drop(); this.set({ solo: null, asking: null, hop: this.view.hop + 1 });
    this.run(enter(this.ctx(), Math.max(0, Math.min(clip.lines.length - 1, i))));
  };
  /** 只放第 i 句，放完停着。这一段已经放完了的，放完还回到结尾 */
  only = (i: number, o: Omit<Solo, 'line'> = {}) => { const { clip, ended, solo } = this.view; if (!clip?.lines[i]) return; if (ended || solo?.end) o = { ...o, end: true }; if (i > Math.max(this.view.furthest, this.view.line)) this.jumped = true; if (this.view.asking !== null) this.set({ asking: null }); this.single(i, o); };
  private single(i: number, o: Omit<Solo, 'line'> = { end: true }) { this.drop(); this.then = null; this.flowed = false; this.room = -1; this.set({ solo: { line: i, ...o } }); this.sing(i, 1); }
  /**
   * 「没听懂」：停住，把那一句慢放一遍，放完停着；再点「放」从那句后面接着走。连着按，还是那一句，从头再慢放。
   * 返回说的是哪一段的第几句，字露到哪由界面管（missed.ts 里写着怎么认是哪一句）
   */
  lost = (): { clip: Clip; line: number; /** 慢放一遍大约几秒 */ secs: number } | null => {
    const v = this.view; if (!v.clip) return null;
    const { lines, track } = v.clip, pos = this.held?.pos ?? this.pos, secs = (this.onTrack && track ? pos - track.starts[v.line] : pos) / this.rate(v.line);
    const again = v.phase === 'between' && v.told, line = v.asking ?? missed({ lines, line: v.line, phase: v.solo ? 'idle' : v.phase, secs, flowed: this.flowed && !v.model, again }), c = this.ctx();
    // 放完以后接着做什么：轮到你说的还是轮到你；停着等他点的照旧；不然就是下一句
    const o: Omit<Solo, 'line'> = v.solo ? { then: v.solo.then, ...(v.solo.end ? { end: true } : {}) } : v.ended ? { end: true } : v.phase === 'turn' ? { then: enter(c, v.line) } : !v.playing && this.then ? { then: this.then } : { then: again ? enter(c, 0) : follow(c, line) };
    if (v.asking !== null) this.calm = true;
    this.set({ solo: null, misses: v.misses + 1, clean: false }); const rate = slowly(this.rate(line)); this.single(line, { ...o, rate });
    return { clip: v.clip, line, secs: this.len(v.clip, line) };
  };
  /** 上一句。这句放了一会儿了，或者已经放完、停着等他点，先回这句开头：多半是刚才没听清。第一句再往前，是上一段的最后一句 */
  back = () => {
    const { phase, clip, touched, told, ended } = this.view, line = this.spot(); if (!clip) return;
    if (phase === 'between' && told) { this.playFrom(clip.lines.length - 1); return; }
    const pos = this.held?.pos ?? this.pos, from = this.onTrack && clip.track ? pos - clip.track.starts[line] : pos;
    const again = touched && (ended || phase === 'gap' || phase === 'echo' || phase === 'idle' || (phase === 'line' && from > BACK));
    if (again || line) this.playFrom(again ? line : line - 1); else this.prev(1e6);
  };
  /** 还有下一句可以去 */
  hasNext = () => { const { clip } = this.view, line = this.spot(); return !!clip && (line + 1 < clip.lines.length || this.how().play.loop || this.more()); };
  /** 下一句。停着等的时候，就是「好了，走」。最后一句再往后，是下一段 */
  forward = () => {
    const { line, clip, phase, waiting, ended, hop } = this.view; if (!clip || !this.hasNext()) return;
    if (waiting && this.then && this.then.do !== 'end') { this.run(this.then); this.set({ hop: hop + 1 }); return; }
    if (phase === 'between') { this.playFrom(0); return; }
    if (!ended && line + 1 < clip.lines.length) this.playFrom(line + 1); else if (this.how().play.loop) this.playFrom(0); else this.next();
  };
  setTimer = (timer: Timer) => this.set({ timer });
  /** 点词、开文桑：先停下，记住放到哪。本来就停着的不记 */
  hold = () => { if (!this.holds++) this.kept = null; const { playing, clip, line, solo } = this.view; if (!playing || !clip) return; this.pause(); this.kept = { id: clip.id, line, solo }; };
  /** 关掉了：因为它才停的，从那一句开头接着放。这中间他自己点过别的，就不管了 */
  unhold = () => {
    if (this.holds) this.holds--; const k = this.kept; if (this.holds || !k) return;
    this.kept = null; if (this.view.playing || this.view.clip?.id !== k.id) return;
    if (this.view.asking !== null) this.replayAsked(); else if (k.solo) this.only(k.line, k.solo); else this.playFrom(k.line);
  };
  /** 怎么放、多快变了：马上生效，正在放的那句不断 */
  private apply(old: Prefs) {
    const { clip, playing, line, round, waiting, phase, solo, hush } = this.view, now = getLearn().prefs; if (!clip) return;
    if (this.view.asking !== null && now.way !== old.way) { this.rest(clip.lines.length); return; }
    // 单独放着一句的时候换了放法：放完以后往下走的，也照新的来
    if (now.way !== old.way && solo?.then && solo.then.do !== 'end') { solo.then = enter(this.ctx(), solo.then.line); }
    if (this.job && phase === 'line') { setRate(this.job, this.rate(line)); this.crowd(); if (this.onTrack && !solo) this.stopAt = straight(this.ctx(), clip) ? null : stopOf(clip.track!.starts, line); return; }
    if (now.way === old.way || solo) return;
    const c = this.ctx();
    // 停着等、留空的时候换了放法：照新的重新想。新的放法在这里不用等，就接着走，不用他再点一下
    if (waiting || (playing && (phase === 'gap' || phase === 'echo'))) {
      const a = phase === 'turn' ? enter(c, line) : after(c, this.cur(line, round));
      const same = waiting ? a.do === 'wait' : a.do === 'hush' && Math.abs(a.secs - hush) < 0.1;
      if (same && 'as' in a && a.as === phase && a.line === line) this.then = a.then; else this.run(a, true);
    } else if (!playing && this.then && !this.view.ended) this.then = follow(c, line);
  }

  /** 清空记录：停下，什么都不留。放过几秒不补记，那是正要清掉的 */
  clear = () => {
    this.serial++; this.drop(); crowdOff(); clearTimeout(this.saveTimer);
    this.then = null; this.held = null; this.all = this.whole = this.paid = 0; this.named = ''; this.trail = []; this.kept = null; this.ran.clear();
    this.view = FRESH; this.subs.forEach((f) => f());
    try { localStorage.removeItem(KEY); } catch { /* 本来就没存进去 */ }
    if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; }
  };

  /* ---------- 记下停在哪、听了多少 ---------- */
  private stay(k: string, clip: string, line: number, at: number) { const s = getLearn().stays[k]; if (s?.clip === clip && s.line === line) return; update((l) => ({ ...l, stays: { ...l.stays, [k]: { clip, line, at } } })); }
  /** 停在哪，跟着这件事走：首页、地图、搜索，从哪进来都是同一个位置。点出去听的不算。start 刚换到这一段：记一笔开关在哪 */
  private pin(start = false) {
    const { src, ids, at, clip, line, before, ended } = this.view, k = stayKey(src, ids, at); if (!k || !clip || before || ended || clip.id === this.peek || ids[at] !== clip.id) return;
    this.peek = null; if (start) this.set({ dial: stepOf(getLearn().prefs) });
    this.stay(k, clip.id, line, Date.now()); if (baseOf(k) === this.own) update((l) => visit(l, placeOf(k)));
  }
  /** 放完一段：停在下一段的开头。这件事全放完了，就不记了，下次从头 */
  private passOn() {
    const { src, ids, at, before } = this.view, k = stayKey(src, ids, at); if (!k || before || ids[at] === this.peek) return;
    const { to, done } = this.step(); if (!done && stayKey(src, ids, to) === k) { this.stay(k, ids[to], 0, Date.now()); return; }
    update((l) => { const { [k]: _, ...stays } = l.stays; return { ...l, stays }; });
  }
  private check(done = false) {
    const { clip } = this.view; if (!clip || isMade(clip.id)) return;
    const sec = headOf(clip.id)?.sec ?? 10;
    if (this.counted || (!done && this.whole < sec * ENOUGH) || (done && this.whole < sec * 0.3)) return;
    this.counted = true; const secs = this.all - this.paid; this.paid = this.all;
    update((l) => hear(l, clip.id, secs, Date.now(), has)); keep();
  }
  /** 离开、关掉之前，把放过的时间补上 */
  private settle() { if (!this.view.clip) return; this.check(); const secs = this.all - this.paid; if (secs >= 1) { this.paid = this.all; update((l) => listenMore(l, secs, Date.now())); } }
  /** 没放完就走：记住停在第几句。放完过的、最后一句的不算；刚听两句的，不算「没听完的」 */
  private mark(skip = false) {
    const { clip, line, touched, ended, told } = this.view; if (!clip || !touched) return;
    if (!skip) this.pin();
    if (isMade(clip.id) || ended || told) return;
    if (line >= clip.lines.length - 1) { this.left.delete(clip.id); update((l) => unstop(l, clip.id)); return; }
    const sec = headOf(clip.id)?.sec ?? 0, st = getLearn().clips[clip.id];
    // 长的，不管听了多久，这一次打开里都记得刚才在哪句：点错了「下一段」，点回来还在原处
    if (sec >= LONG) this.left.set(clip.id, line);
    if (st?.stop ? line < st.stop : (skip && sec < LONG) || (this.all < HALF && this.all < sec * PART && line < clip.lines.length * PART)) return;
    update((l) => stopAt(l, clip.id, line, Date.now()));
  }
  /** 他自己点走的：没听到一大半，记一下，下次排在后面 */
  private skip() { const { clip, touched, error } = this.view; this.settle(); this.mark(true); if (clip && touched) this.ran.add(clip.id); if (clip && touched && !this.counted && !error && !isMade(clip.id) && !this.view.told) update((l) => pass(l, clip.id, Date.now())); }

  /* ---------- 锁屏、耳机 ---------- */
  private clock(on: boolean) { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; }
  private named = '';
  private session() {
    if (!('mediaSession' in navigator)) return;
    const { clip } = this.view; if (!clip || this.named === clip.id) return;
    this.named = clip.id;
    // 标题常常就是答案，锁屏上只写场合和地方
    const where = whereOf(this.view);
    if ('MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata({ title: clip.scene || where, artist: clip.scene ? where : common.app, artwork: [{ src: absolute('./pwa-512.png'), sizes: '512x512', type: 'image/png' }] });
    const on = (a: MediaSessionAction, f: (() => void) | null) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { /* 不认识的按钮 */ } };
    // 锁屏上的「播放」有时在放着的时候也会来一下，不能当成开关
    on('play', () => { if (!this.view.playing) this.toggle(); }); on('pause', this.pause);
    // 一口气往下放的，前后是一段；一句一句来的，前后是一句。快退快进不接：iPhone 上接了它们，就不给前后两个键
    const byLine = () => { const { clip: c } = this.view; return !!c && (isMade(c.id) || playOf(getLearn().prefs.way).mode !== 'listen' || playOf(getLearn().prefs.way).stop); };
    on('previoustrack', () => { if (byLine()) this.back(); else this.again(); }); on('nexttrack', () => { if (byLine() && this.hasNext()) this.forward(); else this.next(); });
    on('seekbackward', null); on('seekforward', null);
  }
}

export const deck = new Deck();
export const useDeck = (): DeckView => useSyncExternalStore(deck.subscribe, () => deck.view, () => deck.view);
/** 现在这一段是哪一段 */
export const nowId = (v: DeckView) => v.ids[v.at] as string | undefined;
