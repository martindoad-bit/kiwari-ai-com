// 【系统：看板】爬坡图、打卡格、到 3 月 31 日的进度。只收数、只画，不碰记录也不碰别的页。字从 copy.js 拿，数从 core.js 的 board() 拿
import * as C from './core.js';
import { T } from './copy.js';
const ART = '../art/', W = T.board;
const pic = (n, c = '') => `<img class="${c}" src="${ART}${n}.webp" alt="" decoding="async">`;
function climb(b, kind) {
  const W_ = 330, H = 132, L = 27, R = W_ - 20, T_ = 40, B = H - 4, n = b.cells.length, lo = Math.min(b.start, b.before), hi = Math.max(b.cells[n - 1].goal, b.total), x = (i) => L + (R - L) * (i + 1) / n, y = (v) => B - (B - T_) * (v - lo) / (hi - lo || 1);
  const pts = [[x(-1), y(b.before)], ...b.cells.filter((c) => c.n !== null).map((c, i) => [x(i), y(c.sum)])], [ex, ey] = pts[pts.length - 1], d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
  const mid = Math.round((b.start + b.cells[n - 1].goal) / 2), gx = x(n - 1), gy = y(b.cells[n - 1].goal), me = kind === 'talk' ? 'i-wen-speak' : 'i-ting-listen', near = ex > gx - 54;
  return `<svg class="climb ${kind}" viewBox="0 0 ${W_} ${H}" role="img" aria-label="${W.aria(b.total, b.due)}">
  ${[b.start, mid].map((v) => `<path class="grid" d="M${L} ${y(v).toFixed(1)}H${R}"/><text class="ax" x="${L - 5}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v}</text>`).join('')}
  <path class="goal" d="M${x(-1).toFixed(1)} ${y(b.start).toFixed(1)}L${gx.toFixed(1)} ${gy.toFixed(1)}"/>
  <path class="fill" d="${d}L${ex.toFixed(1)} ${B}L${pts[0][0].toFixed(1)} ${B}Z"/><path class="pen" d="${d}"/><path class="ink" d="${d}"/>
  ${near ? '' : `<image href="${ART}${kind === 'talk' ? 'm-agency' : 'm-station'}.webp" x="${gx - 27}" y="${gy - 38}" width="42" height="42"/>`}<text class="ax" x="${gx + 13}" y="${gy + 17}" text-anchor="end">${b.cells[n - 1].goal}</text>
  <rect class="dot" x="${ex - 4}" y="${ey - 4}" width="8" height="8" rx="1"/><image href="${ART}${me}.webp" x="${ex - 17}" y="${ey - 39}" width="34" height="34"/></svg>`;
}
const cells = (b, kind) => `<ol class="cells ${kind}">${b.cells.map((c) => `<li class="lv${c.level} ${c.today ? 'now' : ''}" title="${c.day}"><small>${+c.day.slice(8)}</small><b>${c.n ?? ''}</b>${c.level > 1 ? pic('i-flower', 'fl') : ''}</li>`).join('')}</ol>`;
const lead = (b, u) => (b.ahead === 0 ? W.even : `${b.ahead > 0 ? W.ahead : W.behind} <em class="${b.ahead > 0 ? '' : 'less'}">${Math.abs(b.ahead)}</em> ${u}`);
const bar = (b, kind) => `<div class="prog ${kind}"><div class="track"><i style="width:${Math.min(100, b.total / b.all * 100)}%"></i>${W.miles[kind].slice(0, 3).map(([m]) => `<s style="left:${m / b.all * 100}%"></s>`).join('')}</div><p>${W.miles[kind].map(([m, t]) => `<span style="left:${m / b.all * 100}%" class="${b.total >= m ? 'ok' : ''}">${m}${t ? `<br>${t}` : ''}</span>`).join('')}</p></div>`;
const head = (days, b, kind, today) => `<header>${pic(kind === 'talk' ? 'i-wen-speak' : 'i-ting-listen', 'who')}<div><h2>${T[kind]}</h2><p class="lead">${lead(b, W.unit[kind])}</p></div><p class="side">${W.today} <b>${days[today]?.[kind] || 0}</b> ${W.unit[kind]}<br>${W.sum(b.total, b.due)}</p></header>`;
/** 首页的一张卡。foot 是放在打卡格下面的按钮 */
export function card(days, kind, today, foot) { const b = C.board(days, kind, today); return `<section class="card kpi ${kind}">${head(days, b, kind, today)}${climb(b, kind)}${cells(b, kind)}${foot}<details><summary>${W.end}</summary>${bar(b, kind)}</details></section>`; }
/** 一篇做完时看的 */
export function brief(days, kind, today) { const b = C.board(days, kind, today); return `<section class="card kpi ${kind}">${head(days, b, kind, today)}${climb(b, kind)}${cells(b, kind)}</section>`; }
/** 记录页的九十天 */
export function heat(days, kind, today) {
  const Q = C.PLAN, n = C.dayIndex(today), off = (new Date(Q.start + 'T12:00:00').getDay() + 6) % 7;
  return `<div class="heat ${kind}"><b>${T[kind]}</b><ol>${'<li class="no"></li>'.repeat(off)}${Array.from({ length: Q.days }, (_, i) => { const k = C.addDays(Q.start, i), v = days[k]?.[kind] || 0; return `<li class="${i > n ? 'lv-1' : 'lv' + (v <= 0 ? 0 : v < Q[kind] ? 1 : v < Q[kind + 'Hi'] ? 2 : 3)} ${i === n ? 'now' : ''}" title="${k}：${v}"></li>`; }).join('')}</ol></div>`;
}
