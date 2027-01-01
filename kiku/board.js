// 【系统：看板】爬坡图、打卡格、到 3 月 31 日的进度，阅读这几天每天多少字。只收数、只画，不碰记录也不碰别的页。字从 copy.js 拿，数从 core.js 的 board()、tally() 拿
import * as C from './core.js';
import { T } from './copy.js';
const ART = '../art/', W = T.board;
const LOOK = {
  talk: { me: 'i-wen-speak', top: 'm-agency', miles: [[100, 'i-phone'], [300, 'i-huahua-speak'], [600, 'i-key'], [900, 'm-home']] },
  listen: { me: 'i-ting-listen', top: 'm-station', miles: [[30, 'i-dango'], [90, 'i-taiyaki'], [180, 'i-ramen'], [270, 'i-tower']] },
  // 顶上的店、终点，定了目标才用得上
  read: { me: 'i-huahua', joy: 'i-huahua-joy', top: 'm-cafe', get miles() { return [[C.PLAN.goal.read, 'm-cafe']]; } },
};
/** 颜色认的类名。.read 是「看懂」那一页的，阅读换一个 */
const LIKE = { read: 'yomi' }, like = (kind) => LIKE[kind] || kind, name = (kind) => W[kind] || T[kind];
/** 五位数起三位一逗，四位数不用 */
const long = (n) => (n < 10000 ? n : n.toLocaleString('en'));
const pic = (n, c = '', at = '') => `<img class="${c}" src="${ART}${n}.webp" alt="" decoding="async" ${at}>`;
const f = (v) => +v.toFixed(1), path = (ps) => 'M' + ps.map((p) => p.map(f).join(' ')).join('L');
/** 坡。虚线是平均每天 10 句、3 篇，粗线是他。横着 14 格，跟下面的打卡格一格对一格；竖着顶到卡片最上面，标题压在左上角空着的地方，坡才陡得起来。just：刚做完一篇，这一篇走的那一截画成黄的 */
function climb(b, kind, just) {
  const w = 336, H = 248, foot = H - 3, top = 46, steep = 133, col = w / b.cells.length, k = LOOK[kind], rise = b.goal - b.start, roof = b.at * col < 170 ? 116 : top;
  // 离虚线太远，照实画会把坡压平：坡至少留 steep 高，粗线往虚线挪近一段 cut。图上只看在上面还是下面，差多少看字
  const fit = (cut) => { const lo = Math.min(b.start, b.before + cut); return [lo, Math.min((foot - top) / (b.goal - lo), (foot - roof) / (b.total + cut - lo || 1))]; };
  let cut = 0, [lo, unit] = fit(0);
  while (unit * rise < steep && Math.abs(b.ahead + cut) > 3 * b.rate) { cut -= Math.sign(b.ahead); [lo, unit] = fit(cut); }
  const X = (i) => i * col, Y = (v) => foot - (v - lo) * unit, me = (v) => Y(v + cut), gy = Y(b.goal), road = [[0, Y(b.start)], [w, gy]];
  const done = b.cells.filter((c) => c.n !== null), n = done[done.length - 1].n, last = [X(b.at), me(b.total)], was = [X(b.at - (Math.min(b.rate, n) - Math.min(b.rate, n - 1)) / b.rate), me(b.total - 1)];
  const mine = [[0, me(b.before)], ...done.slice(0, -1).map((c, i) => [X(i + 1), me(c.sum)]), ...(just ? [was] : []), last], [x, y] = last, under = (ps) => `${path(ps)}L${f(ps[ps.length - 1][0])} ${H}L${f(ps[0][0])} ${H}Z`;
  // 人走到房子跟前就站在门口，不跟房子叠在一起
  const door = x > w - 70 && y < gy + 48, mx = door ? w - 72 : Math.max(21, Math.min(w - 21, x)), i = mine.findIndex((p) => p[0] >= mx), [p, q] = [mine[i - 1], mine[i]], my = door && p ? p[1] + (q[1] - p[1]) * (mx - p[0]) / (q[0] - p[0]) : y;
  const end = b.cells[b.cells.length - 1].day, label = x < 200 && !b.last && !just;
  return `<svg class="climb" viewBox="0 0 ${w} ${H}" role="img" aria-label="${W.pace(long(Math.round(b.rate)), W.unit[kind])}">
  <path class="hill" d="${under(road)}"/><path class="fill" d="${under(mine)}"/><path class="road" d="${path(road)}"/><path class="pen" d="${path(mine)}"/><path class="ink" d="${path(mine)}"/>${just ? `<path class="rim" d="${path([was, last])}"/><path class="new" d="${path([was, last])}"/>` : `<rect class="dot" x="${f(x - 4.5)}" y="${f(y - 4.5)}" width="9" height="9" rx="1.5"/>`}
  <image href="${ART}${b.last ? k.miles[k.miles.length - 1][1] : k.top}.webp" x="${w - 48}" y="${f(gy - 43)}" width="48" height="48"/>${label ? `<text x="${w - 54}" y="${f(gy - 12)}" text-anchor="end">${W.goal(+end.slice(5, 7), +end.slice(8), long(Math.round(b.goal)), W.unit[kind])}</text>` : ''}
  <image class="${just && !door ? 'walk' : ''}" style="--x:${f(was[0] - x)}px;--y:${f(was[1] - y)}px" href="${ART}${k.me}.webp" x="${f(mx - 21)}" y="${f(my - 46)}" width="42" height="42"/></svg>`;
}
const big = (n) => `<em>${long(n)}</em>`;
/** 首页：大字是领先落后，累计在旁边。刚做完一篇：大字是累计从几到几，领先落后在旁边 */
function head(b, kind, just) {
  const u = W.unit[kind], a = Math.round(b.ahead), lead = (n) => (a ? `${a > 0 ? W.ahead : W.behind} ${n} ${u}` : W.even);
  return `<header><h2>${name(kind)} <small>${just ? lead(Math.abs(a)) : W.total(long(b.total), u)}</small></h2><p class="${just || a > 0 ? 'up' : ''}">${just ? W.step(b.total - 1, big(b.total), u) : lead(big(Math.abs(a)))}</p></header>`;
}
/** 一个月的头一天写成 2/1，别的只写日 */
const dateOf = (day) => (day.endsWith('-01') ? `${+day.slice(5, 7)}/1` : `${+day.slice(8)}`);
/** 打卡的一格。on：站在格子上的，h：格子多高，只有阅读用 */
const cell = ({ day, n, today }, on = '', h = 0) => `<li class="${n === null ? 'to' : n ? 'ok' : ''} ${today ? 'now' : ''}" title="${day}"><small>${dateOf(day)}</small>${on}<b${h ? ` style="height:${h}px"` : ''}>${n || ''}</b></li>`;
const cells = (b) => `<ol class="cells">${b.cells.map((c) => cell(c)).join('')}</ol>`;
const trip = (b, kind) => { const at = (m) => `style="left:${f(m / b.all * 100)}%"`, ms = LOOK[kind].miles; return `<div class="trip"><p>${W.end} ${long(b.all)} ${W.unit[kind]}</p><div class="track"><i style="width:${Math.min(100, b.total / b.all * 100)}%"></i>${ms.map(([m, p]) => pic(p, '', at(m))).join('')}</div><ol>${ms.map(([m], i) => `<li class="${b.total >= m ? 'ok' : ''}" ${at(m)}>${long(m)}${W.miles[kind][i] ? ` <span>${W.miles[kind][i]}</span>` : ''}</li>`).join('')}</ol></div>`; };
const face = (b, kind, just) => `<div class="top">${head(b, kind, just)}${climb(b, kind, just)}${just || b.last ? '' : `<p class="legend">${W.pace(long(Math.round(b.rate)), W.unit[kind])}</p>`}</div>${cells(b)}`;
/** 首页的一张卡。foot 是放在最下面的按钮 */
export function card(days, kind, today, foot) { const b = C.board(days, kind, today); return `<section class="card kpi ${kind}">${face(b, kind)}${trip(b, kind)}${foot}</section>`; }
/** 一篇做完时看的。3 月 31 日以后做的不算进累计，就不说从几到几 */
export function brief(days, kind, today) { const b = C.board(days, kind, today); return `<section class="card kpi ${kind}">${face(b, kind, b.cells.some((c) => c.today && c.n))}</section>`; }
/** 没有目标的看板，只有阅读：7 天，一天一根柱子。格子跟听力、对话的是同一种，读了的长高。花花站在今天那一根上，读过了拍手。
 * 柱子三段叠起来：LOW 是放数字的那一格，读得再少也有；往上照这天的字数长；这几天里每比一个更少的日子多，再垫 STEP，差得再悬殊也看得出谁多谁少。
 * ROOF 柱子最高多少，PIG 花花多高，PER 一个字最多多高：一天只读一两集，柱子就照实矮，不撑满 */
const ROOF = 124, PIG = 42, LOW = 24, STEP = 3, PER = .06;
function week(t) {
  const u = W.unit.read, past = t.cells.filter((c) => c.n !== null), base = (c) => LOW + STEP * new Set(past.filter((o) => o.n && o.n < c.n).map((o) => o.n)).size;
  const unit = Math.min(PER, ...past.map((c) => ((c.today ? ROOF - PIG : ROOF) - base(c)) / (c.n || 1))), tall = (c) => c.n && Math.round(base(c) + c.n * unit);
  const say = past.map((c) => `${T.date(+c.day.slice(5, 7), +c.day.slice(8), C.dayIndex(c.day) + 1)}：${c.n} ${u}`).join('；');
  return `<div class="week" role="img" aria-label="${W.lately(past.length, past.reduce((n, c) => n + c.n, 0), u)}。${say}"><ol class="cells">${t.cells.map((c) => cell(c, c.today ? pic(c.n ? LOOK.read.joy : LOOK.read.me) : '', tall(c))).join('')}</ol></div>`;
}
/** 首页的阅读。没有目标：一共多少字，这几天每天多少字。core.js 的 PLAN.goal.read 不是 0 了，就跟听力、对话一个画法 */
export function reading(days, today, foot) {
  const open = '<section class="card kpi yomi">';
  if (C.PLAN.goal.read) { const b = C.board(days, 'read', today); return `${open}${face(b, 'read')}${trip(b, 'read')}${foot}</section>`; }
  const t = C.tally(days, 'read', today);
  return `${open}<header class="sum"><h2>${name('read')}</h2><p>${W.total(big(t.total), W.unit.read)}</p></header>${week(t)}${foot}</section>`;
}
/** 记录页的九十天。一列一周，周一在最上面；列头写这一列最上面那天的日期，跟首页的格子一个写法 */
export function heat(days, kind, today) {
  const Q = C.PLAN, n = C.dayIndex(today), off = (new Date(Q.start + 'T12:00:00').getDay() + 6) % 7, weeks = Math.ceil((off + Q.days) / 7);
  const tops = Array.from({ length: weeks }, (_, i) => `<li class="${i && !dateOf(C.addDays(Q.start, i * 7 - off)).includes('/') ? '' : 'mon'}">${dateOf(C.addDays(Q.start, Math.max(0, i * 7 - off)))}</li>`).join('');
  return `<div class="heat ${like(kind)}"><b>${name(kind)}</b><div><ol class="tops">${tops}</ol><ol class="days">${'<li class="void"></li>'.repeat(off)}${Array.from({ length: Q.days }, (_, i) => { const d = C.addDays(Q.start, i), v = days[d]?.[kind] || 0; return `<li class="${i > n ? 'to' : v ? 'ok' : ''} ${i === n ? 'now' : ''}" title="${d}：${v}"></li>`; }).join('')}</ol></div></div>`;
}
