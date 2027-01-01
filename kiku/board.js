// 【系统：看板】爬坡图、打卡格、到 3 月 31 日的进度。只收数、只画，不碰记录也不碰别的页。字从 copy.js 拿，数从 core.js 的 board() 拿
import * as C from './core.js';
import { T } from './copy.js';
const ART = '../art/', W = T.board;
const LOOK = {
  talk: { me: 'i-wen-speak', top: 'm-agency', end: 'm-home', miles: [[100, 'i-phone'], [300, 'i-huahua-speak'], [600, 'i-key']] },
  listen: { me: 'i-ting-listen', top: 'm-station', end: 'i-tower', miles: [[30, 'i-dango'], [90, 'i-taiyaki'], [180, 'i-ramen']] },
};
const pic = (n, c = '', at = '') => `<img class="${c}" src="${ART}${n}.webp" alt="" decoding="async" ${at}>`;
const f = (v) => +v.toFixed(1), path = (ps) => 'M' + ps.map((p) => p.map(f).join(' ')).join('L');
/** 坡。虚线是平均每天 10 句、3 篇，粗线是他。横着 14 格，跟下面的打卡格一格对一格；竖着顶到卡片最上面，标题压在左上角空着的地方，坡才陡得起来 */
function climb(b, kind) {
  const w = 336, H = 256, foot = H - 3, top = 46, steep = 141, col = w / b.cells.length, k = LOOK[kind], rise = b.goal - b.start, roof = b.at * col < 170 ? 112 : top;
  // 离虚线太远，照实画会把坡压平：坡至少留 steep 高，把粗线往虚线挪一段 cut，中间画个断开的记号。差多少看大字
  const fit = (cut) => { const lo = Math.min(b.start, b.before + cut); return [lo, Math.min((foot - top) / (b.goal - lo), (foot - roof) / (b.total + cut - lo || 1))]; };
  let cut = 0, [lo, unit] = fit(0);
  while (unit * rise < steep && Math.abs(b.ahead + cut) > 3 * b.rate) { cut -= Math.sign(b.ahead); [lo, unit] = fit(cut); }
  const X = (i) => i * col, Y = (v) => foot - (v - lo) * unit, me = (v) => Y(v + cut), gy = Y(b.goal), road = [[0, Y(b.start)], [w, gy]];
  const mine = [[0, me(b.before)], ...b.cells.filter((c) => c.n !== null).map((c, i, all) => [X(i === all.length - 1 ? b.at : i + 1), me(c.sum)])], [x, y] = mine[mine.length - 1], under = (ps) => `${path(ps)}L${f(ps[ps.length - 1][0])} ${H}L${f(ps[0][0])} ${H}Z`;
  // 人走到房子跟前就站在门口，不跟房子叠在一起
  const door = x > w - 70 && y < gy + 48, mx = door ? w - 72 : Math.max(21, Math.min(w - 21, x)), i = mine.findIndex((p) => p[0] >= mx), [p, q] = [mine[i - 1], mine[i]], my = door && p ? p[1] + (q[1] - p[1]) * (mx - p[0]) / (q[0] - p[0]) : y;
  const line = Y(b.total - b.ahead), gap = (b.ahead < 0 ? y - 46 + line : y + line) / 2;
  return `<svg class="climb" viewBox="0 0 ${w} ${H}" role="img" aria-label="${W.goal(b.goal)}">
  <path class="hill" d="${under(road)}"/><path class="fill" d="${under(mine)}"/><path class="road" d="${path(road)}"/><path class="pen" d="${path(mine)}"/><path class="ink" d="${path(mine)}"/><rect class="dot" x="${f(x - 4.5)}" y="${f(y - 4.5)}" width="9" height="9" rx="1.5"/>
  ${cut ? `<path class="cut" d="M${f(mx - 8)} ${f(gap - 1)}q4 -5 8 0t8 0M${f(mx - 8)} ${f(gap + 4)}q4 -5 8 0t8 0"/>` : ''}
  <image href="${ART}${b.last ? k.end : k.top}.webp" x="${w - 48}" y="${f(gy - 43)}" width="48" height="48"/>${x < 200 ? `<text x="${w - 54}" y="${f(gy - 12)}" text-anchor="end">${W.goal(b.goal)}</text>` : ''}
  <image href="${ART}${k.me}.webp" x="${f(mx - 21)}" y="${f(my - 46)}" width="42" height="42"/></svg>`;
}
const head = (b, kind) => { const u = W.unit[kind], a = b.ahead; return `<header><h2>${T[kind]} <small>${W.total(b.total, u)}</small></h2><p class="${a > 0 ? 'up' : ''}">${a ? `${a > 0 ? W.ahead : W.behind} <em>${Math.abs(a)}</em> ${u}` : W.even}</p></header>`; };
const cells = (b) => `<ol class="cells">${b.cells.map(({ day, n, today }) => `<li class="${n === null ? 'to' : n ? 'ok' : ''} ${today ? 'now' : ''}" title="${day}"><small>${day.endsWith('-01') ? `${+day.slice(5, 7)}/1` : +day.slice(8)}</small><b>${n || ''}</b></li>`).join('')}</ol>`;
const trip = (b, kind) => { const k = LOOK[kind]; return `<div class="trip"><div class="track"><i style="width:${Math.min(100, b.total / b.all * 100)}%"></i>${k.miles.map(([m, p]) => pic(p, '', `style="left:${f(m / b.all * 100)}%"`)).join('')}${pic(k.end, 'end')}</div><p>${W.end}<b>${b.all} ${W.unit[kind]}</b></p></div>`; };
const face = (b, kind) => `<div class="top">${head(b, kind)}${climb(b, kind)}</div>${cells(b)}`;
/** 首页的一张卡。foot 是放在最下面的按钮 */
export function card(days, kind, today, foot) { const b = C.board(days, kind, today); return `<section class="card kpi ${kind}">${face(b, kind)}${trip(b, kind)}${foot}</section>`; }
/** 一篇做完时看的 */
export function brief(days, kind, today) { return `<section class="card kpi ${kind}">${face(C.board(days, kind, today), kind)}</section>`; }
/** 记录页的九十天 */
export function heat(days, kind, today) {
  const Q = C.PLAN, n = C.dayIndex(today), off = (new Date(Q.start + 'T12:00:00').getDay() + 6) % 7;
  return `<div class="heat ${kind}"><b>${T[kind]}</b><ol>${'<li class="no"></li>'.repeat(off)}${Array.from({ length: Q.days }, (_, i) => { const d = C.addDays(Q.start, i), v = days[d]?.[kind] || 0; return `<li class="${i > n ? 'to' : v ? 'ok' : ''} ${i === n ? 'now' : ''}" title="${d}：${v}"></li>`; }).join('')}</ol></div>`;
}
