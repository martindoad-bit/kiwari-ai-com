// 【系统：看板】听力、对话、阅读各一张卡：定了目标的画爬坡图，没定的画这几天每天多少；设目标那一页。只收数、只画，不碰记录也不碰别的页。字从 copy.js 拿，数从 core.js 的 goals()、board()、tally() 拿
import * as C from './core.js';
import { T } from './copy.js';
const ART = '../art/', W = T.board;
/** me 站在坡上的人，joy 今天练过了的样子，top 坡顶，way 路上的几个记号，end 终点 */
const LOOK = {
  talk: { me: 'i-wen-speak', joy: 'i-wen-done', top: 'm-agency', way: ['i-phone', 'i-huahua-speak', 'i-key'], end: 'm-home' },
  listen: { me: 'i-ting-listen', joy: 'i-ting-done', top: 'm-station', way: ['i-dango', 'i-taiyaki', 'i-ramen'], end: 'i-tower' },
  read: { me: 'i-huahua', joy: 'i-huahua-joy', top: 'm-cafe', way: ['i-toast', 'i-milk', 'i-sandwich'], end: 'm-florist' },
};
/** 长进度上的几个点：[多少, 图, 到那儿要做的事]。001 有他自己定的几个数，别人的平分四段。离终点太近的不要，字会叠 */
function miles(b, kind) {
  const k = LOOK[kind], own = b.own && W.miles[kind], xs = own ? own.slice(0, -1).filter(([m]) => m < b.all * .88).map(([m, t], i) => [m, k.way[i], t]) : [.25, .5, .75].map((x, i) => [round(b.all * x), k.way[i], '']);
  return [...xs, [b.all, k.end, own && b.all >= own.at(-1)[0] ? own.at(-1)[1] : '']];
}
const round = (n) => { const u = n >= 20000 ? 1000 : n >= 2000 ? 100 : n >= 200 ? 10 : 1; return Math.round(n / u) * u; };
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
  <image href="${ART}${b.last ? k.end : k.top}.webp" x="${w - 48}" y="${f(gy - 43)}" width="48" height="48"/>${label ? `<text x="${w - 54}" y="${f(gy - 12)}" text-anchor="end">${W.goal(+end.slice(5, 7), +end.slice(8), long(Math.round(b.goal)), W.unit[kind])}</text>` : ''}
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
const trip = (b, kind) => { const at = (m) => `style="left:${f(m / b.all * 100)}%"`, ms = miles(b, kind); return `<div class="trip"><p>${W.end(+b.till.slice(5, 7), +b.till.slice(8))} ${long(b.all)} ${W.unit[kind]}${set}</p><div class="track"><i style="width:${Math.min(100, b.total / b.all * 100)}%"></i>${ms.map(([m, p]) => pic(p, '', at(m))).join('')}</div><ol>${ms.map(([m, , t]) => `<li class="${b.total >= m ? 'ok' : ''}" ${at(m)}>${long(m)}${t ? ` <span>${t}</span>` : ''}</li>`).join('')}</ol></div>`; };
const face = (b, kind, just) => `<div class="top">${head(b, kind, just)}${climb(b, kind, just)}${just || b.last ? '' : `<p class="legend">${W.pace(long(Math.round(b.rate)), W.unit[kind])}</p>`}</div>${cells(b)}`;
/** 去设目标的键，两种卡上都有 */
const set = `<a class="set" href="#/goal">${W.set}</a>`;
/** 首页的一张卡。g 是这一样的目标，没有、或者过了日子，就只画这几天每天多少。foot 是放在最下面的按钮 */
export function card(days, kind, today, g, foot) {
  const open = `<section class="card kpi ${like(kind)}">`; if (g && !g.over) { const b = C.board(days, kind, today, g); return `${open}${face(b, kind)}${trip(b, kind)}${foot}</section>`; }
  const t = C.tally(days, kind, today), was = g && C.board(days, kind, today, g);
  return `${open}<header class="sum"><h2>${name(kind)}</h2><p>${W.total(big(t.total), W.unit[kind])}</p>${set}</header>${was ? `<p class="muted small was">${W.past(+g.till.slice(5, 7), +g.till.slice(8), long(was.total), long(was.all), W.unit[kind])}</p>` : ''}${week(t, kind)}${foot}</section>`;
}
/** 一篇做完时看的。没有目标就只画这几天 */
export function brief(days, kind, today, g) { if (!g || g.over) return card(days, kind, today, g, ''); const b = C.board(days, kind, today, g); return `<section class="card kpi ${like(kind)}">${face(b, kind, b.cells.some((c) => c.today && c.n))}</section>`; }
/** 没有目标的看板：7 天，一天一根柱子。格子跟爬坡图下面的是同一种，练了的长高。人站在今天那一根上，练过了换一张。
 * 柱子三段叠起来：LOW 是放数字的那一格，读得再少也有；往上照这天的字数长；这几天里每比一个更少的日子多，再垫 STEP，差得再悬殊也看得出谁多谁少。
 * ROOF 柱子最高多少，PIG 人多高，PER 一个字、一句、一篇最多多高：一天只读一两集，柱子就照实矮，不撑满 */
const ROOF = 124, PIG = 42, LOW = 24, STEP = 3, PER = { read: .06, talk: 4, listen: 14 };
function week(t, kind) {
  const u = W.unit[kind], past = t.cells.filter((c) => c.n !== null), base = (c) => LOW + STEP * new Set(past.filter((o) => o.n && o.n < c.n).map((o) => o.n)).size;
  const unit = Math.min(PER[kind], ...past.map((c) => ((c.today ? ROOF - PIG : ROOF) - base(c)) / (c.n || 1))), tall = (c) => c.n && Math.round(base(c) + c.n * unit);
  const say = past.map((c) => `${T.date(+c.day.slice(5, 7), +c.day.slice(8), C.dayIndex(c.day) + 1)}：${c.n} ${u}`).join('；');
  return `<div class="week" role="img" aria-label="${W.lately(name(kind), past.length, past.reduce((n, c) => n + c.n, 0), u)}。${say}"><ol class="cells">${t.cells.map((c) => cell(c, c.today ? pic(c.n ? LOOK[kind].joy : LOOK[kind].me) : '', tall(c))).join('')}</ol></div>`;
}
/** 记录页的格子，十三四周。头九十天从 1 月 1 日画起，满了以后跟着今天往后挪。一列一周，周一在最上面；列头写这一列最上面那天的日期，跟首页的格子一个写法 */
export function heat(days, kind, today) {
  const DAYS = 90, n0 = C.dayIndex(today), mon = (d) => (new Date(d + 'T12:00:00').getDay() + 6) % 7, from = n0 < DAYS ? C.PLAN.start : C.addDays(today, -mon(today) - 7 * 12), n = C.dayIndex(today, from), all = n0 < DAYS ? DAYS : 7 * 13, off = mon(from), weeks = Math.ceil((off + all) / 7);
  const tops = Array.from({ length: weeks }, (_, i) => `<li class="${i && !dateOf(C.addDays(from, i * 7 - off)).includes('/') ? '' : 'mon'}">${dateOf(C.addDays(from, Math.max(0, i * 7 - off)))}</li>`).join('');
  return `<div class="heat ${like(kind)}"><b>${name(kind)}</b><div><ol class="tops">${tops}</ol><ol class="days">${'<li class="void"></li>'.repeat(off)}${Array.from({ length: all }, (_, i) => { const d = C.addDays(from, i), v = days[d]?.[kind] || 0; return `<li class="${i > n ? 'to' : v ? 'ok' : ''} ${i === n ? 'now' : ''}" title="${d}：${v}"></li>`; }).join('')}</ol></div></div>`;
}

/* ---------- 设目标 ---------- */
/** 加减键一下走到哪。对话、听力的数小，一个一个走；字数走整的 */
const STEPS = { listen: [1, 2, 3, 4, 5, 6, 8, 10, 15], talk: [1, 2, 3, 5, 8, 10, 15, 20, 30, 40, 50], read: [300, 500, 1000, 1500, 2000, 3000, 4000, 5000, 8000, 10000] }, SHAPE = { listen: 3, talk: 10, read: 1500 };
/** 正在改的：{ listen: { on, n, till } … }，还没保存。从现在的目标来 */
export const draft = (gs, today) => Object.fromEntries(C.KINDS.map((k) => [k, { on: !!gs[k] && !gs[k].over, n: gs[k]?.n || SHAPE[k], till: gs[k] && !gs[k].over ? gs[k].till : C.addDays(today, 89) }]));
export const move = (d, kind, by) => { const xs = STEPS[kind], x = d[kind]; x.n = by > 0 ? xs.find((n) => n > x.n) ?? x.n : xs.filter((n) => n < x.n).at(-1) ?? x.n; };
/** 改过的那几样，写成记录。没动的不记：一记就从今天重新算 */
export const changes = (gs, d) => C.KINDS.filter((k) => { const g = gs[k] && !gs[k].over ? gs[k] : null, x = d[k]; return g ? !x.on || x.n !== g.n || x.till !== g.till : x.on; }).map((k) => ({ p: k, n: d[k].on ? d[k].n : 0, ...(d[k].on ? { w: d[k].till } : {}) }));
const range = ([a, b]) => W.goalPage.about(a, b);
export function goalPage(d, today, ready) {
  const G = W.goalPage, sum = C.KINDS.filter((k) => d[k].on).map((k) => C.minutes(k, d[k].n)).reduce((a, m) => [a[0] + m[0], a[1] + m[1]], [0, 0]);
  return `<main class="goals"><header class="uphead"><a class="iconbtn" href="#/home" aria-label="${T.back}">‹</a><h1 class="h1">${G.title}</h1></header><p class="muted">${G.hint}</p>${C.KINDS.map((k) => {
    const x = d[k], u = W.unit[k], i = STEPS[k].indexOf(x.n), days = C.dayIndex(x.till, today) + 1;
    return `<section class="card pad goal ${like(k)}"><div class="cap"><b>${name(k)}</b><button class="sw" role="switch" data-do="goalOn" data-k="${k}" aria-checked="${x.on}">${x.on ? G.on : G.off}<i></i></button></div>${x.on ? `<div class="step"><span>${G.each}</span><button class="key" data-do="goalBy" data-k="${k}" data-v="-1" ${i === 0 ? 'disabled' : ''} aria-label="${G.less}">−</button><output>${big(x.n)} ${u}</output><button class="key" data-do="goalBy" data-k="${k}" data-v="1" ${i === STEPS[k].length - 1 ? 'disabled' : ''} aria-label="${G.more}">＋</button></div>
      <label class="till"><span>${G.till}</span><input type="date" data-k="${k}" value="${x.till}" min="${C.addDays(today, C.PLAN.least - 1)}" max="${C.addDays(today, 365)}"></label><p class="muted small">${range(C.minutes(k, x.n))}${G.sum(days, long(x.n * days), u)}</p>` : ''}<p class="muted small">${G.tip[k]}</p></section>`;
  }).join('')}${sum[1] ? `<p class="mid">${G.all}${range(sum)}</p>` : ''}<button class="btn primary wide" data-do="goalSave" ${ready ? '' : 'disabled'}>${G.save}</button><p class="muted small">${G.after}</p></main>`;
}
