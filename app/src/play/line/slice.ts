/**
 * 只练一截：这句的录音里，第几个字在第几秒。没有逐词的时间，靠两样东西估：
 * 录音里真的停了的地方，跟句子里的标点对上；两个停顿之间，按拍数平均分（录音是机器念的，拍子很匀）。
 * 纯函数，测试在 slice.test.ts；拿真录音量过误差，见那里的注释。
 */
import { BREAK, rubyParts, segsOf } from '../../ui/text';
import type { Line } from '../../types';

type Text = Pick<Line, 'ja' | 'ruby' | 'w'>;
/** 第 s 到第 e 个字（不算换行点） */
export interface Bit { s: number; e: number }
export interface Gap { s: number; e: number }
export interface Heard { /** 开始有声、最后有声的秒数 */ from: number; to: number; /** 中间停了的地方 */ gaps: Gap[] }

/* ---------- 听录音 ---------- */
const FRAME = 0.01;
/** 短于这么多秒的不算停：っ、か行た行ぱ行前面本来就有一小下没声音 */
const HUSH = 0.12;
/** 每 10 毫秒多响（分贝） */
export function levels(pcm: Float32Array, rate: number): Float32Array {
  const n = Math.round(rate * FRAME), out = new Float32Array(Math.floor(pcm.length / n));
  for (let i = 0; i < out.length; i++) { let x = 0; for (let k = i * n; k < (i + 1) * n; k++) x += pcm[k] * pcm[k]; out[i] = 10 * Math.log10(x / n + 1e-10); }
  return out;
}
/** 哪里没声音。比这句平常说话的声音低 32 分贝，就当没声音 */
export function listen(pcm: Float32Array, rate: number, least = HUSH): Heard {
  const db = levels(pcm, rate), loud = [...db].sort((a, b) => a - b)[Math.floor(db.length * 0.85)] ?? 0, on = (i: number) => db[i] > loud - 32;
  let from = 0, to = db.length; while (from < to && !on(from)) from++; while (to > from && !on(to - 1)) to--;
  const gaps: Gap[] = [];
  for (let i = from; i < to; i++) { if (on(i)) continue; let e = i; while (e < to && !on(e)) e++; if ((e - i) * FRAME >= least - 1e-9) gaps.push({ s: i * FRAME, e: e * FRAME }); i = e; }
  return { from: from * FRAME, to: to * FRAME, gaps };
}

/* ---------- 看句子 ---------- */
const PAUSE = /[、。，．？！?!…・\s]/, SMALL = /[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]/, beatsIn = (s: string) => [...s].filter((c) => /[\u3041-\u3096\u30a1-\u30faー]/.test(c) && !SMALL.test(c)).length;
/** 每个字念几拍。汉字块的拍数平均分给每个字；标点是 0 */
export function beatsOf(l: Text): number[] {
  const out: number[] = [];
  for (const x of rubyParts((l.ruby ?? l.ja).replaceAll(BREAK, ''))) {
    if (typeof x === 'string') for (const c of x) out.push(beatsIn(c)); else { const n = beatsIn(x[1]) / x[0].length; for (let i = 0; i < x[0].length; i++) out.push(n); }
  }
  return out;
}
/** 标点连着的算一处：[从第几个字, 到第几个字)。句尾的不算 */
export function pausesOf(ja: string): Bit[] {
  const out: Bit[] = [];
  for (let i = 0; i < ja.length; i++) if (PAUSE.test(ja[i])) { let e = i; while (e < ja.length && PAUSE.test(ja[e])) e++; if (i > 0 && e < ja.length) out.push({ s: i, e }); i = e; }
  return out;
}
/** 能点的一小块一小块：词带着后面的助词。whole：只按标点切 */
export function bitsOf(l: Text, whole = false): Bit[] {
  const out: Bit[] = [], put = (s: number, e: number, fresh: boolean) => {
    while (s < e && PAUSE.test(l.ja[s])) { s++; fresh = true; } while (e > s && PAUSE.test(l.ja[e - 1])) e--;
    if (e <= s) return;
    const last = out.at(-1);
    if (!last || fresh || PAUSE.test(l.ja.slice(last.e, s) || 'x')) out.push({ s, e }); else last.e = e;
  };
  if (whole) { let s = 0; for (const p of pausesOf(l.ja)) { put(s, p.s, true); s = p.e; } put(s, l.ja.length, true); return out; }
  for (const chunk of segsOf({ ja: l.ja, ruby: l.ruby, w: l.w })) chunk.forEach((g, i) => {
    // 一截里夹着标点的（「はい、」），在标点那里断开
    let s = g.s; for (let k = g.s; k <= g.e; k++) if (k === g.e || PAUSE.test(l.ja[k])) { if (k > s) put(s, k, s > g.s || !i || !!g.w); s = k + 1; }
  });
  return out;
}

/* ---------- 对上 ---------- */
export interface Timing { /** 第几个字之前，在第几秒 */ at(i: number): number; /** 对得上，能一个词一个词切。对不上的只按标点切 */ fine: boolean; /** 每处标点停在哪；没停的是 null */ stops: (Gap | null)[] }
export function align(l: Text, h: Heard): Timing {
  const beats = beatsOf(l), sum = [0]; for (const b of beats) sum.push(sum.at(-1)! + b);
  const ps = pausesOf(l.ja), gs = h.gaps, quiet = gs.reduce((n, g) => n + g.e - g.s, 0), pace = Math.max(0.05, (h.to - h.from - quiet) / Math.max(1, sum.at(-1)!));
  // 标点（可能没停）和停顿（可能不在标点上）一对一往后对：对上以后每一截的快慢越匀越好
  interface Way { cost: number; from: [number, number] | null }
  const best = new Map<string, Way>(), key = (p: number, g: number) => `${p},${g}`, stop = (p: number) => (/[。？！…?!]/.test(l.ja.slice(ps[p].s, ps[p].e)) ? 1.6 : 0.5);
  /** 从上一处（第 a 个标点、第 b 个停顿）到这一处，这一截的快慢差多少；中间跳过去的要罚 */
  const leg = (a: number, b: number, p: number, g: number) => {
    const c0 = a < 0 ? 0 : ps[a].e, c1 = p >= ps.length ? l.ja.length : ps[p].s, t0 = b < 0 ? h.from : gs[b].e, t1 = g >= gs.length ? h.to : gs[g].s, n = sum[c1] - sum[c0];
    let skipped = 0, inside = 0; for (let k = b + 1; k < g; k++) { inside += gs[k].e - gs[k].s; skipped += Math.min(2.5, (gs[k].e - gs[k].s) * 5); } for (let k = a + 1; k < p; k++) skipped += stop(k);
    const off = Math.log(Math.max(0.03, t1 - t0 - inside) / Math.max(0.03, n * pace));
    return skipped + off * off * 3 * Math.min(6, Math.max(1, n)) / 3;
  };
  best.set(key(-1, -1), { cost: 0, from: null });
  for (let p = 0; p <= ps.length; p++) for (let g = 0; g <= gs.length; g++) {
    if ((p === ps.length) !== (g === gs.length)) continue;
    let w: Way = { cost: Infinity, from: null };
    for (let a = -1; a < p; a++) for (let b = -1; b < g; b++) { const x = best.get(key(a, b)); if (!x) continue; const c = x.cost + leg(a, b, p, g); if (c < w.cost) w = { cost: c, from: [a, b] }; }
    if (w.from) best.set(key(p, g), w);
  }
  const stops: (Gap | null)[] = ps.map(() => null); let used = 0;
  for (let k = best.get(key(ps.length, gs.length))?.from; k && k[0] >= 0; k = best.get(key(...k))!.from) { stops[k[0]] = gs[k[1]]; used++; }
  // 几个定住的点，中间按拍子分
  const pins: { c: number; t: number }[] = [{ c: 0, t: h.from }];
  ps.forEach((p, i) => { const g = stops[i]; if (g) pins.push({ c: p.s, t: g.s }, { c: p.e, t: g.e }); });
  pins.push({ c: l.ja.length, t: h.to });
  // 句尾的标点不占时间
  const at = (i: number) => {
    let k = 1; while (k < pins.length - 1 && pins[k].c < i) k++;
    const a = pins[k - 1], b = pins[k], n = sum[b.c] - sum[a.c];
    return i <= a.c ? a.t : n ? a.t + ((b.t - a.t) * (sum[i] - sum[a.c])) / n : i >= b.c ? b.t : a.t;
  };
  // 每一截的快慢差不多，才信得过
  let fine = !gs.some((g) => g.e - g.s > 0.28 && !stops.includes(g));
  for (let k = 1; k < pins.length; k += 2) { const n = sum[pins[k].c] - sum[pins[k - 1].c], r = (pins[k].t - pins[k - 1].t) / (n * pace); if (n >= 3 && (r < 0.62 || r > 1.6)) fine = false; }
  return { at, fine, stops };
}
/** 两头各多留一点：估得不会正好，切掉半个音比多听半个音难受 */
const BEFORE = 0.07, AFTER = 0.08;
export function spanOf(t: Timing, h: Heard, b: Bit): [number, number] { return [Math.max(0, t.at(b.s) - BEFORE), Math.min(h.to + AFTER, t.at(b.e) + AFTER)]; }
