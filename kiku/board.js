// 【系统：看板】爬坡图、打卡格、到 3 月 31 日的进度。只收数、只画，不碰记录也不碰别的页。字从 copy.js 拿，数从 core.js 的 board() 拿
import * as C from './core.js';
import { T } from './copy.js';
const ART = '../art/', W = T.board;
const LOOK = {
  talk: { me: 'i-wen-speak', top: 'm-agency', miles: [[100, 'i-phone'], [300, 'i-huahua-speak'], [600, 'i-key'], [900, 'm-home']] },
  listen: { me: 'i-ting-listen', top: 'm-station', miles: [[30, 'i-dango'], [90, 'i-taiyaki'], [180, 'i-ramen'], [270, 'i-tower']] },
  // 顶上的店、终点，定了目标才用得上
  read: { me: 'i-huahua', top: 'm-cafe', get miles() { return [[C.PLAN.goal.read, 'm-cafe']]; } },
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
const cells = (b) => `<ol class="cells">${b.cells.map(({ day, n, today }) => `<li class="${n === null ? 'to' : n ? 'ok' : ''} ${today ? 'now' : ''}" title="${day}"><small>${dateOf(day)}</small><b>${n || ''}</b></li>`).join('')}</ol>`;
const trip = (b, kind) => { const at = (m) => `style="left:${f(m / b.all * 100)}%"`, ms = LOOK[kind].miles; return `<div class="trip"><p>${W.end} ${long(b.all)} ${W.unit[kind]}</p><div class="track"><i style="width:${Math.min(100, b.total / b.all * 100)}%"></i>${ms.map(([m, p]) => pic(p, '', at(m))).join('')}</div><ol>${ms.map(([m], i) => `<li class="${b.total >= m ? 'ok' : ''}" ${at(m)}>${long(m)}${W.miles[kind][i] ? ` <span>${W.miles[kind][i]}</span>` : ''}</li>`).join('')}</ol></div>`; };
const face = (b, kind, just) => `<div class="top">${head(b, kind, just)}${climb(b, kind, just)}${just || b.last ? '' : `<p class="legend">${W.pace(long(Math.round(b.rate)), W.unit[kind])}</p>`}</div>${cells(b)}`;
/** 首页的一张卡。foot 是放在最下面的按钮 */
export function card(days, kind, today, foot) { const b = C.board(days, kind, today); return `<section class="card kpi ${kind}">${face(b, kind)}${trip(b, kind)}${foot}</section>`; }
/** 一篇做完时看的。3 月 31 日以后做的不算进累计，就不说从几到几 */
export function brief(days, kind, today) { const b = C.board(days, kind, today); return `<section class="card kpi ${kind}">${face(b, kind, b.cells.some((c) => c.today && c.n))}</section>`; }
/** 没有目标的坡，只有阅读。一共多少字就站多高，小猪一直站在右上角：没读的日子是平的，不往下掉。前几天从地上爬起来，7 天排满以后左边断开，底下垫着的是以前读的。一点没读过：站在平地上，空着的天裁掉 */
function pile(t) {
  const w = 336, H = 216, foot = H - 3, top = 50, per = .2, n = t.cells.length, col = w / n, X = (i) => (i + 1) * col - 24, gain = t.total - t.before, sky = t.total ? 0 : 88;
  // y 是今天站多高；unit 一个字多高，最多 per：一周只读了一两集，坡就照实平缓，不撑满
  let y = foot - Math.min(foot - top, t.total * per), unit; const Y = (v) => y + (t.total - v) * unit, fit = () => { unit = Math.min(per, (foot - (t.before ? 24 : 0) - y) / (gain || 1)); };
  // 左上角是大字，坡从它下面过
  for (fit(); y < 86 && t.cells.some((c, i) => X(i) < 226 && Y(c.sum) < 86); fit()) y++;
  const line = [[0, Y(t.before + (t.before ? t.cells[0].n * 24 / col : 0))], ...t.cells.map((c, i) => [X(i), Y(c.sum)]), [w, y]], x = X(n - 1);
  return `<svg class="climb" viewBox="0 ${sky} ${w} ${H - sky}" role="img" aria-label="${W.lately(n, gain, W.unit.read)}">
  <path class="fill" d="${path(line)}L${w} ${H}L0 ${H}Z"/><path class="pen" d="${path(line)}"/><path class="ink" d="${path(line)}"/><rect class="dot" x="${f(x - 4.5)}" y="${f(y - 4.5)}" width="9" height="9" rx="1.5"/>
  <image href="${ART}${LOOK.read.me}.webp" x="${f(x - 19)}" y="${f(y - 41)}" width="38" height="38"/></svg>`;
}
/** 首页的阅读。没有目标：只说一共多少字。core.js 的 PLAN.goal.read 不是 0 了，就跟听力、对话一个画法 */
export function reading(days, today, foot) {
  const open = `<section class="card kpi yomi" style="--n:`;
  if (C.PLAN.goal.read) { const b = C.board(days, 'read', today); return `${open}${b.cells.length}">${face(b, 'read')}${trip(b, 'read')}${foot}</section>`; }
  const t = C.tally(days, 'read', today);
  return `${open}${t.cells.length}"><div class="top"><header><h2>${name('read')}</h2><p class="up">${W.total(big(t.total), W.unit.read)}</p></header>${pile(t)}</div>${t.total ? cells(t) : ''}${foot}</section>`;
}
/** 记录页的九十天。一列一周，周一在最上面；列头写这一列最上面那天的日期，跟首页的格子一个写法 */
export function heat(days, kind, today) {
  const Q = C.PLAN, n = C.dayIndex(today), off = (new Date(Q.start + 'T12:00:00').getDay() + 6) % 7, weeks = Math.ceil((off + Q.days) / 7);
  const tops = Array.from({ length: weeks }, (_, i) => `<li class="${i && !dateOf(C.addDays(Q.start, i * 7 - off)).includes('/') ? '' : 'mon'}">${dateOf(C.addDays(Q.start, Math.max(0, i * 7 - off)))}</li>`).join('');
  return `<div class="heat ${like(kind)}"><b>${name(kind)}</b><div><ol class="tops">${tops}</ol><ol class="days">${'<li class="void"></li>'.repeat(off)}${Array.from({ length: Q.days }, (_, i) => { const d = C.addDays(Q.start, i), v = days[d]?.[kind] || 0; return `<li class="${i > n ? 'to' : v ? 'ok' : ''} ${i === n ? 'now' : ''}" title="${d}：${v}"></li>`; }).join('')}</ol></div></div>`;
}
