// 只算，不碰屏幕、不碰网：打卡、领先多少、下一篇放什么、几台设备的记录怎么合
export const PLAN = { start: '2027-01-01', days: 90, talk: 10, listen: 3, talkHi: 20, listenHi: 5, window: 14 };
const DAY = 86400000;
const num = (d) => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY);
export const addDays = (d, n) => new Date((num(d) + n) * DAY).toISOString().slice(0, 10);
export const dayIndex = (d, from = PLAN.start) => num(d) - num(from);
/** 这台设备上的日子。凌晨三点前还算前一天：睡前练的不会跑到明天去 */
export function dayOf(ms) { const t = new Date(ms - 3 * 3600000); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; }
/** 同一条记录（id 一样）只留一份，按时间排 */
export function merge(...lists) {
  const m = new Map();
  for (const l of lists) for (const e of l || []) if (e && e.id && e.k && /^\d{4}-\d\d-\d\d$/.test(e.day || '')) m.set(e.id, e);
  return [...m.values()].sort((a, b) => (a.at || 0) - (b.at || 0) || (a.id < b.id ? -1 : 1));
}
/** 每天：说了几句 talk、精听完几篇 listen、只盲听过几篇 blind、练了几秒 sec */
export function daily(events) {
  const d = {}, at = (k) => (d[k] ??= { talk: 0, listen: 0, blind: 0, sec: 0 });
  for (const e of events) {
    if (e.k === 'talk') at(e.day).talk += e.n || 0;
    else if (e.k === 'done') at(e.day).listen++;
    else if (e.k === 'blind') at(e.day).blind++;
    else if (e.k === 'sec') at(e.day).sec += e.n || 0;
  }
  return d;
}
/** 一种指标到今天：累计、该到多少、领先多少，和当前 14 天那一段 */
export function board(days, kind, today, plan = PLAN) {
  const rate = plan[kind], n = Math.max(0, Math.min(plan.days - 1, dayIndex(today, plan.start)));
  const v = Array.from({ length: n + 1 }, (_, i) => days[addDays(plan.start, i)]?.[kind] || 0);
  let s = 0; const sum = v.map((x) => (s += x));
  const due = rate * (n + 1), from = Math.floor(n / plan.window) * plan.window, before = from ? sum[from - 1] : 0;
  const cells = Array.from({ length: Math.min(plan.window, plan.days - from) }, (_, j) => {
    const i = from + j, x = i <= n ? v[i] : null;
    return { day: addDays(plan.start, i), n: x, sum: i <= n ? sum[i] : null, goal: rate * (i + 1), today: i === n, level: x === null ? -1 : x <= 0 ? 0 : x < rate ? 1 : x < plan[kind + 'Hi'] ? 2 : 3 };
  });
  return { rate, n, total: s, due, ahead: s - due, from, before, start: rate * from, cells, all: rate * plan.days, over: dayIndex(today, plan.start) >= plan.days };
}
/** 每一篇现在什么样 */
export function states(pieces, events) {
  const m = new Map(pieces.map((p) => [p.id, { done: 0, blind: 0, skip: false, last: 0, hard: null }]));
  for (const e of events) {
    const s = m.get(e.p); if (!s) continue;
    if (e.k === 'done') { s.done++; s.skip = false; s.last = e.at; s.hard = e.hard || []; }
    else if (e.k === 'blind') { s.blind++; s.last = e.at; }
    else if (e.k === 'skip') { s.skip = true; s.last = e.at; }
    else if (e.k === 'back') s.skip = false;
  }
  return m;
}
/** 下一篇：没做过、没跳过的照顺序来；都做过了，挑隔得最久的。not 是刚刚那一篇 */
export function next(pieces, events, not) {
  const st = states(pieces, events), xs = pieces.filter((p) => p.id !== not && !st.get(p.id).skip);
  const fresh = xs.filter((p) => !st.get(p.id).done);
  // 刚做完第 5 篇，接着第 6 篇，不跳回前面漏下的
  const i = pieces.findIndex((p) => p.id === not), after = fresh.find((p) => pieces.indexOf(p) > i);
  if (fresh.length) return after || fresh[0];
  return [...xs].sort((a, b) => st.get(a.id).last - st.get(b.id).last)[0] || pieces.find((p) => p.id !== not) || pieces[0] || null;
}
/** 现在放到第几句 */
export function lineAt(lines, t) { let i = 0; for (let k = 0; k < lines.length; k++) if (t >= lines[k].a - .05) i = k; return i; }
/** 点「没听清」那一下说的是哪一句：人总是听完才点，新的一句刚开口就点，算上一句 */
export function meant(lines, t) { const i = lineAt(lines, t); return i > 0 && t - lines[i].a < .9 ? i - 1 : i; }
/** 没听清的句子，新的在前，同一句只留一次。后来完整听清过的拿掉 */
export function unclear(pieces, events) {
  const by = new Map(pieces.map((p) => [p.id, p])), m = new Map();
  for (const e of events) if (e.k === 'done' && by.has(e.p)) {
    const p = by.get(e.p), hard = new Set(e.hard || []);
    for (let i = 0; i < p.lines.length; i++) { const k = e.p + '/' + i; m.delete(k); if (hard.has(i)) m.set(k, { p, i, at: e.at, still: (e.still || []).includes(i) }); }
  }
  return [...m.values()].reverse();
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** 「お{会計|かいけい}」→ 带读音的字 */
export const ruby = (s) => esc(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');
export const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
