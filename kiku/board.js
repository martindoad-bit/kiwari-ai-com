// 【系统：看板】听力、对话、阅读各一张卡：定了目标的画爬坡图，没定的画这几天每天多少；设目标那一页。只收数、只画，不碰记录也不碰别的页。字从 copy.js 拿，数从 core.js 的 goals()、board()、tally() 拿
import * as C from './core.js';
import { T } from './copy.js';
const ART = '../art/', W = T.board;
/** me 站在坡上的人，joy 今天练过了的样子，top 一段坡的坡顶，end 整个目标的终点 */
const LOOK = {
  talk: { me: 'i-wen-speak', joy: 'i-wen-done', top: 'm-agency', end: 'm-home' },
  listen: { me: 'i-ting-listen', joy: 'i-ting-done', top: 'm-station', end: 'i-tower' },
  read: { me: 'i-huahua', joy: 'i-huahua-joy', top: 'm-cafe', end: 'm-florist' },
};
/** 颜色认的类名。.read 是「看懂」那一页的，阅读换一个 */
const LIKE = { read: 'yomi' }, like = (kind) => LIKE[kind] || kind, name = (kind) => W[kind] || T[kind];
/** 五位数起三位一逗，四位数不用 */
const long = (n) => (n < 10000 ? n : n.toLocaleString('en'));
const pic = (n, c = '', at = '') => `<img class="${c}" src="${ART}${n}.webp" alt="" decoding="async" ${at}>`;
const f = (v) => +v.toFixed(1), path = (ps) => 'M' + ps.map((p) => p.map(f).join(' ')).join('L');
/** 纵坐标写哪一两个数：从 lo 到 hi，挑整的。顶上留给房子，不写 */
export function marks(lo, hi) { const span = hi - lo || 1; let u = 1; for (const k of [1, 2, 3, 5]) for (let e = 0; e < 7; e++) { const v = k * 10 ** e; if (span / v <= 3.05 && (u === 1 || v < u)) u = v; } const out = []; for (let v = Math.ceil((lo + span * .08) / u) * u; v < hi - span * .16; v += u) out.push(v); return out.slice(0, 2); }
/**
 * 坡。虚线是平均每天几篇、几句，粗线是他，一格一天。竖着照实画，旁边淡淡写一两个数。标题压在左上角空着的地方。just：刚做完一篇，这一篇走的那一截画成黄的。
 * 2027-01-02 以前离虚线太远会把粗线往虚线挪近一段；有了纵坐标就不能挪，差多少就是多少
 */
function climb(b, kind, just) {
  const w = 336, H = 232, foot = H - 3, top = 42, col = w / b.cells.length, k = LOOK[kind], roof = b.at * col < 190 ? 104 : top, lo = Math.min(b.start, b.before), unit = Math.min((foot - top) / (b.goal - lo), (foot - roof) / (b.total - lo || 1));
  const X = (i) => i * col, Y = (v) => foot - (v - lo) * unit, gy = Y(b.goal), road = [[0, Y(b.start)], [w, gy]];
  const done = b.cells.filter((c) => c.n !== null), n = done[done.length - 1].n, last = [X(b.at), Y(b.total)], was = [X(b.at - (Math.min(b.rate, n) - Math.min(b.rate, n - 1)) / b.rate), Y(b.total - 1)];
  const mine = [[0, Y(b.before)], ...done.slice(0, -1).map((c, i) => [X(i + 1), Y(c.sum)]), ...(just ? [was] : []), last], [x, y] = last, under = (ps) => `${path(ps)}L${f(ps[ps.length - 1][0])} ${H}L${f(ps[0][0])} ${H}Z`;
  // 人走到房子跟前就站在门口，不跟房子叠在一起
  const door = x > w - 58 && y < gy + 42 && y > gy - 76, mx = door ? w - 58 : Math.max(17, Math.min(w - 17, x)), i = mine.findIndex((p) => p[0] >= mx), [p, q] = [mine[i - 1], mine[i]], my = door && p ? p[1] + (q[1] - p[1]) * (mx - p[0]) / (q[0] - p[0]) : y;
  const end = b.cells[b.cells.length - 1].day, label = x < 210 && !b.last && !just, ms = marks(lo, Math.max(b.goal, b.total)), rule = ms.map((v) => `<path class="rule" d="M0 ${f(Y(v))}H${w}"/>`).join(''), nums = ms.map((v) => `<text class="mark" x="${w - 3}" y="${f(Y(v) - 4)}" text-anchor="end">${long(v)}</text>`).join('');
  return `<svg class="climb" viewBox="0 0 ${w} ${H}" role="img" aria-label="${W.pace(some(b.rate), W.unit[kind])}">
  <path class="hill" d="${under(road)}"/>${rule}<path class="fill" d="${under(mine)}"/>${nums}<path class="road" d="${path(road)}"/><path class="pen" d="${path(mine)}"/><path class="ink" d="${path(mine)}"/>${just ? `<path class="rim" d="${path([was, last])}"/><path class="new" d="${path([was, last])}"/>` : `<rect class="dot" x="${f(x - 3.5)}" y="${f(y - 3.5)}" width="7" height="7" rx="1.5"/>`}
  <image href="${ART}${b.last ? k.end : k.top}.webp" x="${w - 40}" y="${f(gy - 36)}" width="40" height="40"/>${label ? `<text x="${w - 45}" y="${f(gy - 10)}" text-anchor="end">${W.goal(+end.slice(5, 7), +end.slice(8), long(Math.round(b.goal)), W.unit[kind])}</text>` : ''}
  <image class="${just && !door ? 'walk' : ''}" style="--x:${f(was[0] - x)}px;--y:${f(was[1] - y)}px" href="${ART}${k.me}.webp" x="${f(mx - 17)}" y="${f(my - 37)}" width="34" height="34"/></svg>`;
}
const big = (n) => `<em>${long(n)}</em>`;
/** 首页：大字是领先落后，累计在旁边。刚做完一篇：大字是累计从几到几，领先落后在旁边 */
function head(b, kind, just) {
  const u = W.unit[kind], a = Math.round(b.ahead), lead = (n) => (a ? `${a > 0 ? W.ahead : W.behind} ${n} ${u}` : W.even);
  return `<header><h2>${name(kind)} <small>${just ? lead(Math.abs(a)) : W.total(long(b.total), u)}</small></h2><p class="${just || a > 0 ? 'up' : ''}">${just ? W.step(b.total - 1, big(b.total), u) : lead(big(Math.abs(a)))}</p></header>`;
}
/** 日期：七天标一个。换了月份的头一个写成 2/5，别的只写日 */
const dates = (cells) => { let m = ''; return `<ol class="ticks">${cells.map((c, i) => [c, i]).filter(([, i]) => i % 7 === 0).map(([c, i]) => { const [, mo, d] = c.day.split('-'), t = mo === m ? `${+d}` : `${+mo}/${+d}`; m = mo; return `<li style="left:${f((i + .5) / cells.length * 100)}%">${t}</li>`; }).join('')}</ol>`; };
const dateOf = (day) => (day.endsWith('-01') ? `${+day.slice(5, 7)}/1` : `${+day.slice(8)}`);
/** 打卡的格子：一天一小格，练了就涂上 */
const cells = (b) => `<ol class="cells" style="--n:${b.cells.length}">${b.cells.map(({ day, n, today }) => `<li class="${n === null ? 'to' : n ? 'ok' : ''} ${today ? 'now' : ''}" title="${day}：${n || 0}"></li>`).join('')}</ol>${dates(b.cells)}`;
/** 整个目标走了多少。路上不放记号：做到多少句、多少篇，说明不了会了什么，写上去是骗人 */
const trip = (b, kind) => `<div class="trip"><p>${W.end(+b.till.slice(5, 7), +b.till.slice(8))} ${long(b.all)} ${W.unit[kind]}</p>${set(true)}<div class="track"><i style="width:${Math.min(100, b.total / b.all * 100)}%"></i></div></div>`;
const face = (b, kind, just) => `<div class="top">${head(b, kind, just)}${climb(b, kind, just)}${just || b.last ? '' : `<p class="legend">${W.pace(some(b.rate), W.unit[kind])}</p>`}</div>${cells(b)}`;
/** 去设目标的键：有目标的在长进度旁边，没目标的在标题右边 */
const set = (own) => `<a class="set" href="#/goal">${own ? W.reset : W.set}</a>`;
/** 首页的一张卡。g 是这一样的目标，没有、或者过了日子，就只画这几天每天多少。foot 是放在最下面的按钮 */
export function card(days, kind, today, g, foot) {
  const open = `<section class="card kpi ${like(kind)}">`; if (g && !g.over) { const b = C.board(days, kind, today, g); return `${open}${face(b, kind)}${trip(b, kind)}${foot}</section>`; }
  const t = C.tally(days, kind, today), was = g && C.board(days, kind, today, g);
  return `${open}<header class="sum"><h2>${name(kind)}</h2><p>${W.total(big(t.total), W.unit[kind])}</p>${set(false)}</header>${was ? `<p class="muted small was">${W.past(+g.till.slice(5, 7), +g.till.slice(8), long(was.total), long(was.all), W.unit[kind])}</p>` : ''}${bars(t, kind)}${foot}</section>`;
}
/** 一篇做完时看的。没有目标就只画这几天 */
export function brief(days, kind, today, g) { if (!g || g.over) return card(days, kind, today, g, ''); const b = C.board(days, kind, today, g); return `<section class="card kpi ${like(kind)}">${face(b, kind, b.cells.some((c) => c.today && c.n))}</section>`; }
/** 没有目标的看板：30 天，一天一根细柱子，旁边淡淡写一两个数。人站在今天那一根上，练过了换一张。ROOF 柱子最高多少，PIG 人多高，PER 一个字、一句、一篇最多多高：一天只读一两集，柱子就照实矮，不撑满 */
const ROOF = 96, PIG = 34, PER = { read: .05, talk: 4, listen: 12 };
function bars(t, kind) {
  const u = W.unit[kind], past = t.cells.filter((c) => c.n !== null), most = Math.max(1, ...past.map((c) => c.n)), now = past.at(-1), unit = Math.min(PER[kind], ROOF / most, now.n ? (ROOF + 14 - PIG) / now.n : 9), tall = (n) => (n ? Math.max(4, Math.round(n * unit)) : 0), i = past.length - 1, at = Math.max(5, Math.min(95, (i + .5) / t.cells.length * 100));
  const rule = most * unit > 30 ? marks(0, most * 1.2).slice(-1).map((v) => `<hr style="bottom:${f(v * unit)}px"><small style="bottom:${f(v * unit + 1)}px">${long(v)}</small>`).join('') : '', say = past.filter((c) => c.n).map((c) => `${+c.day.slice(5, 7)}/${+c.day.slice(8)}：${c.n} ${u}`).join('；');
  return `<div class="bars" role="img" aria-label="${W.lately(name(kind), past.length, past.reduce((n, c) => n + c.n, 0), u)}。${say}"><div>${rule}<ol style="--n:${t.cells.length}">${t.cells.map(({ day, n, today }) => `<li class="${n ? 'ok' : ''} ${today ? 'now' : ''}" title="${day}：${n || 0}"><b style="height:${tall(n)}px"></b></li>`).join('')}</ol><img src="${ART}${now.n ? LOOK[kind].joy : LOOK[kind].me}.webp" alt="" decoding="async" style="left:${f(at)}%;bottom:${tall(now.n) + 1}px"></div>${dates(t.cells)}</div>`;
}
/** 听力走到哪一级：一级一格，站稳的涂上、写哪天；正在走的写几篇了。数从 core.js 的 stairs() 拿 */
export function steps(xs) {
  const L = W.stairs, now = xs.findIndex((x) => !x.day);
  return `<section class="card pad stairs"><b>${L.title}</b><ol>${xs.slice(0, Math.max(4, now + 2)).map((x, i) => `<li class="${x.day ? 'ok' : i === now ? 'now' : ''}"><b>${x.lv}</b><small>${x.day ? `${+x.day.slice(5, 7)}/${+x.day.slice(8)}` : i === now ? `${x.n}/${C.THREE}` : ''}</small></li>`).join('')}</ol><p class="muted small">${L.hint(C.THREE)}</p></section>`;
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
/** 正在改的：{ listen: { on, n, start, till } … }，还没保存。改就是在现在这一份上改；没有的，从今天开始，三个月 */
export const draft = (gs, today) => Object.fromEntries(C.KINDS.map((k) => { const g = gs[k] && !gs[k].over ? gs[k] : null; return [k, { on: !!g, n: g?.n || gs[k]?.n || SHAPE[k], start: g?.start || today, till: g?.till || C.addDays(today, 89) }]; }));
export const move = (d, kind, by) => { const xs = STEPS[kind], x = d[kind]; x.n = by > 0 ? xs.find((n) => n > x.n) ?? x.n : xs.filter((n) => n < x.n).at(-1) ?? x.n; };
const span = (x) => Math.max(C.PLAN.least, C.dayIndex(x.till, x.start) + 1), whole = (x) => Math.round(x.n * span(x));
/** 直接写一共多少：平均每天跟着变 */
export const total = (d, kind, all) => { const x = d[kind]; if (all > 0) x.n = Math.round(Math.min(all, 1e7) / span(x) * 1e4) / 1e4; };
/** 换日子。起始最晚是今天，最早一年前；结束不早于今天，跟起始至少隔两周 */
export function date(d, kind, which, day, today) {
  const x = d[kind]; if (!/^\d{4}-\d\d-\d\d$/.test(day)) return; if (which === 'start') x.start = day > today ? today : day < C.addDays(today, -365) ? C.addDays(today, -365) : day; else x.till = day;
  const least = C.addDays(x.start, C.PLAN.least - 1); if (x.till < least) x.till = least; if (x.till < today) x.till = today; if (x.till > C.addDays(today, 365)) x.till = C.addDays(today, 365);
}
/** 改过的那几样，写成记录 */
export const changes = (gs, d) => C.KINDS.filter((k) => { const g = gs[k] && !gs[k].over ? gs[k] : null, x = d[k]; return g ? !x.on || x.n !== g.n || x.start !== g.start || x.till !== g.till : x.on; }).map((k) => ({ p: k, n: d[k].on ? d[k].n : 0, ...(d[k].on ? { s: d[k].start, w: d[k].till } : {}) }));
const range = ([a, b]) => W.goalPage.about(a, b), some = (n) => long(n % 1 ? +n.toFixed(1) : n);
/** days 是每天多少（daily() 给的），算已经做了多少、起始日期以前还有多少 */
export function goalPage(d, today, ready, days = {}) {
  const G = W.goalPage, sum = C.KINDS.filter((k) => d[k].on).map((k) => C.minutes(k, d[k].n)).reduce((a, m) => [a[0] + m[0], a[1] + m[1]], [0, 0]);
  return `<main class="goals"><header class="uphead"><a class="iconbtn" href="#/home" aria-label="${T.back}">‹</a><h1 class="h1">${G.title}</h1></header>${C.KINDS.map((k) => {
    const x = d[k], u = W.unit[k], sw = `<div class="cap"><b>${name(k)}</b><button class="sw" role="switch" data-do="goalOn" data-k="${k}" aria-checked="${x.on}">${x.on ? G.on : G.off}<i></i></button></div>`; if (!x.on) return `<section class="card pad goal ${like(k)}">${sw}<p class="muted small">${G.tip[k]}</p></section>`;
    const had = Object.keys(days).filter((a) => days[a][k]).sort(), count = (f) => had.filter(f).reduce((n, a) => n + days[a][k], 0), done = count((a) => a >= x.start && a <= today), before = count((a) => a < x.start), all = whole(x), left = C.dayIndex(x.till, today) + 1, at = (v) => `${+v.slice(5, 7)}/${+v.slice(8)}`;
    const key = (v, t, off) => `<button class="key" data-do="goalBy" data-k="${k}" data-v="${v}" ${off ? 'disabled' : ''} aria-label="${t}">${v < 0 ? '−' : '＋'}</button>`, day = (w, t, min, max) => `<label class="till"><span>${t}</span><input type="date" data-k="${k}" data-w="${w}" value="${x[w]}" min="${min}" max="${max}"></label>`;
    return `<section class="card pad goal ${like(k)}">${sw}<div class="step"><span>${G.each}</span>${key(-1, G.less, x.n <= STEPS[k][0])}<output>${big(x.n % 1 ? +x.n.toFixed(1) : x.n)} ${u}</output>${key(1, G.more, x.n >= STEPS[k].at(-1))}</div>
      <label class="till"><span>${G.whole}</span><span class="num"><input type="number" inputmode="numeric" data-k="${k}" data-w="all" min="1" value="${all}">${u}</span></label>${day('start', G.start, C.addDays(today, -365), today)}${day('till', G.till, C.addDays(x.start, C.PLAN.least - 1), C.addDays(today, 365))}
      <p class="muted small">${range(C.minutes(k, x.n))}${done ? G.rest(long(done), u, some(Math.max(0, all - done) / left)) : ''}</p>${before ? `<button class="btn small" data-do="goalFrom" data-k="${k}" data-v="${had[0]}">${G.before(at(had[0]), long(before), u)}</button>` : ''}<p class="muted small">${G.tip[k]}</p></section>`;
  }).join('')}${sum[1] ? `<p class="mid">${G.all}${range(sum)}</p>` : ''}<button class="btn primary wide" data-do="goalSave" ${ready ? '' : 'disabled'}>${G.save}</button><p class="muted small">${G.after}</p></main>`;
}
