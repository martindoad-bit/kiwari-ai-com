// 只算，不碰屏幕、不碰网：打卡、领先多少、下一篇放什么、几台设备的记录怎么合
/* ---------- 目标 ---------- */
// 各人自己设，听力、对话、阅读分开：要不要、一天多少、到哪天。记在学习记录里（goal：p 哪一样，n 平均一天多少，可以带小数，0 是不要，s 从哪天，w 到哪天），几台设备一样。
// 只用来画虚线、算领先落后；打卡不看它，有 1 句、1 篇就算
export const KINDS = ['listen', 'talk', 'read'];
/** 001 从单人版带过来的：对话一天 10 句、听力一天 3 篇，到 3 月 31 日，阅读没有。他自己改过的那一样，照改的 */
export const FIRST = { talk: { n: 10, start: '2027-01-01', till: '2027-03-31' }, listen: { n: 3, start: '2027-01-01', till: '2027-03-31' } };
/** 日历从这天开始。图上一屏几天（用户：14 天「太容易爬，显得太大了」）；目标至少定多少天 */
export const PLAN = { start: '2027-01-01', wide: 30, least: 14 };
/**
 * 现在每一样的目标，没有就是 null。over：过了那天。
 * 中途改，是在原来那一份上改：起始日期不写，就照原来的。2027-01-02 头一版改了就从当天重新算，用户：「1 月 1 日的数据就没有了，体验很不好」
 */
const ISO = /^\d{4}-\d\d-\d\d$/;
export function goals(events, today, first = {}) {
  const days = daily(events), out = {};
  for (const k of KINDS) {
    let g = first[k] ? { ...first[k] } : null; for (const e of events) if (e.k === 'goal' && e.p === k && e.day <= today) g = e.n > 0 && ISO.test(e.w || '') ? { n: e.n, start: ISO.test(e.s || '') ? e.s : g?.start || e.day, till: e.w } : null;
    if (g) { g.done = Object.keys(days).reduce((a, d) => a + (d >= g.start && d <= today ? days[d][k] || 0 : 0), 0); g.days = Math.max(PLAN.least, dayIndex(g.till, g.start) + 1); g.till = addDays(g.start, g.days - 1); g.over = today > g.till; g.own = !!first[k]; }
    out[k] = g;
  }
  return out;
}
/** 大概要多少分钟，[少, 多]。一篇听完五步 5 到 10 分钟；对话 5 个来回 15 到 25 分钟；难度合适的，半小时读 1500 到 3000 字 */
const COST = { listen: [5, 10], talk: [3, 5], read: [.01, .02] };
export const minutes = (kind, n) => COST[kind].map((m) => Math.max(5, Math.round(m * n / 5) * 5));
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
/** 每天：说了几句 talk、新听完几篇 listen（同一篇只算头一次，再听不算进目标）、只盲听过几篇 blind、练了几秒 sec（只算听力）、读了多少字 read。同一集一天只算一次：几台设备上各读一遍，也是一遍 */
export function daily(events) {
  const d = {}, seen = new Set(), full = new Set(), at = (k) => (d[k] ??= { talk: 0, listen: 0, blind: 0, sec: 0, read: 0 });
  for (const e of events) {
    if (e.k === 'talk') at(e.day).talk += e.n || 0;
    else if (e.k === 'done') { const x = at(e.day); if (!full.has(e.p)) { full.add(e.p); x.listen++; } }
    else if (e.k === 'blind') at(e.day).blind++;
    else if (e.k === 'sec') at(e.day).sec += e.n || 0;
    else if (e.k === 'read' && !seen.has(e.day + e.p)) { seen.add(e.day + e.p); at(e.day).read += e.n || 0; }
  }
  return d;
}
/**
 * 一种指标到今天的样子，g 是这一样的目标（goals() 给的）。一屏 30 天，从目标的头一天起，三十天一段，人从坡底走到坡顶，走完换下一段；最后一段凑不齐，就往前凑满。目标不到 30 天，一屏就是全部。
 * total 从起始日期到今天一共多少，all 到最后一天该有多少。ahead：比虚线多几个，负数是落后。start、goal：虚线在窗口两头的数。at：人站在第几格（从窗口左边数，一天一格）
 */
export function board(days, kind, today, g) {
  const rate = g.n, wide = Math.min(PLAN.wide, g.days), day = dayIndex(today, g.start), n = Math.max(0, Math.min(g.days - 1, day)), over = day >= g.days;
  const v = Array.from({ length: n + 1 }, (_, i) => days[addDays(g.start, i)]?.[kind] || 0);
  let s = 0; const sum = v.map((x) => (s += x));
  const from = Math.min(Math.floor(n / wide) * wide, g.days - wide), before = from ? sum[from - 1] : 0;
  // 今天还没过完，虚线只算到昨天为止。落后的时候，做一篇就追上一篇，当场看得见；追平以后，先补今天的量，超过今天的量才算领先。
  // 领先的时候早上打开还是昨晚那个数，不会睡一觉就少掉一天的量
  const was = s - v[n] - rate * n, gone = over ? rate : Math.max(0, Math.min(rate, was < 0 ? was + v[n] : v[n]));
  const cells = Array.from({ length: wide }, (_, j) => { const i = from + j; return { day: addDays(g.start, i), n: i <= n ? v[i] : null, sum: i <= n ? sum[i] : null, today: i === n && !over }; });
  return { total: s, all: Math.round(rate * g.days), rate, till: g.till, own: g.own, ahead: s - rate * n - gone, from, before, start: rate * from, goal: rate * (from + wide), at: n - from + gone / rate, cells, last: from + wide === g.days };
}
/**
 * 没有目标的那种：一共多少，这 30 天每天多少。头 30 天停在 1 月 1 日到 30 日，还没到的日子 n 是 null；从第 31 天起是过去 29 天加今天
 */
export function tally(days, kind, today) {
  const wide = PLAN.wide, n = Math.max(0, dayIndex(today)), from = Math.max(0, n + 1 - wide);
  const total = Object.keys(days).reduce((a, d) => a + (d <= today ? days[d][kind] || 0 : 0), 0);
  const cells = Array.from({ length: wide }, (_, j) => { const i = from + j, day = addDays(PLAN.start, i); return { day, n: i <= n ? days[day]?.[kind] || 0 : null, today: i === n }; });
  return { total, cells };
}
/** 这一篇从头听过几遍 */
export const times = (s) => Math.max(s.done, s.blind);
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
/* ---------- 选篇 ---------- */
/** 照发生的先后排一份。几台设备的记录先到后到不一样，排过以后算出来是一个结果 */
const inOrder = (events) => [...events].sort((a, b) => (a.at || 0) - (b.at || 0) || (a.id < b.id ? -1 : 1));
const levelOf = (p) => p.level || 1;
/** 超过 HIGH 算太容易，不到 LOW 算太难，中间正合适。这几个数是起点，听满 20 篇照他的记录改 */
const HIGH = .8, LOW = .5, SOFT = .65;
/** 一类连着跳过 2 篇，接下来 REST 篇不放这一类 */
const REST = 6;
/** 第二遍听懂多少句：听懂算 1，只漏了词算 0.5，没懂算 0。pct 是 0 到 100 的整数 */
export function score(piece, e) {
  const total = piece.lines.length; let got = total;
  for (const i of new Set(e.hard || [])) if (piece.lines[i]) got -= e.miss?.[i]?.length ? .5 : 1;
  return { got, total, pct: total ? Math.round(got / total * 100) : 0 };
}
/**
 * 他现在合适哪一档，1 到 7（script/难度.md），最高到手里最难的那一篇。从第 1 档起，照先后一篇一篇看，每一篇只问一句：它说明他在哪儿？
 * - 听懂超过 80%：他至少在这一篇的上面一档。篇比他的档容易，说明不了什么，不动；比他的档难，一下就跟上去，所以头几篇升得快。
 * - 不到 50%：降一档，一篇最多降一档（他点头的是「减一档」；一篇生词偏的，不该让他一下掉两档）。篇本来就比他的档难，听不懂是应该的，不动。
 * - 50% 到 80%：这一档正合适，不动。篇比他的档难，说明他已经到这一档了，升上来；篇比他的档容易还不到 65%，说明原来定高了，降到这一档。
 * 不来回跳：降过一次以后，要连着两篇超过 80% 才再升。
 * 连续剧知道前情，好猜。听懂多少照算不打折（前情帮的忙，比自己点得准不准差的还小），只多等一集：难的一集听懂一半多，连着两集才当成他到了这一档，别的类型一篇就算。
 * 同一篇只认第一遍，再听一遍懂得多，是记住了。跳过不算难也不算容易，不看。
 */
export function level(pieces, events) {
  const by = new Map(pieces.map((p) => [p.id, p])), seen = new Set(); let lv = 1, fell = false, run = 0, tale = 0, old = false; const top = Math.max(4, ...pieces.map(levelOf));
  const to = (l, down = false) => { const was = lv; lv = Math.max(1, Math.min(top, l)); if (!down || lv < was) fell = down; run = tale = 0; };
  for (const e of inOrder(events)) {
    const p = by.get(e.p); if (e.k !== 'done' || e.quick || !p || seen.has(e.p)) continue; seen.add(e.p); // quick：没走过标记和看懂就点了完成，不知道听懂多少，不算
    const l = levelOf(p), { got, total } = score(p, e), x = got / total;
    // 最早那十篇是波波岛的老对话，他以前听过，听懂多少说明不了他在哪一档：头一回听新写的，从这一篇的档重新找起
    if (!p.old && old) { lv = Math.min(lv, l); fell = false; run = tale = 0; } old = !!p.old;
    if (x > HIGH) { if (l > lv || (l === lv && (++run > 1 || !fell))) to(l + 1); }
    else if (x < LOW) { if (l <= lv) to(Math.max(l, lv) - 1, true); else if (p.ep) tale = 0; }
    else if (l > lv) { if (!(p.ep > 1) || ++tale > 1) to(l); }
    else if (l === lv) run = 0;
    else if (x < SOFT) to(l, true);
  }
  return lv;
}
/** 为了漏过的词挑篇：整句没懂的，每个词算 FAINT；该轮到的那一类先，别的类够它的 TURN 也一起挑 */
const FAINT = .2, TURN = .5;
/** 一句里他可能漏的词，词典形。数字、人名地名不算：漏了也不用专门再碰一次 */
const wordsOf = (l) => l.seg?.filter(([, w, , zh]) => w && zh && !/人名|地名|（姓）/.test(zh)).map(([, w]) => w) || [];
/**
 * 他漏过、还没补上的词：词典形 → 分量。
 * - 点出来的词（miss）算 1。整句没懂的，不知道卡在哪个词，句子里的每个词算 FAINT；同一篇别的句子里听懂了的、以前在别的篇里听懂过的，不算。
 * - 后来在别的篇里又碰到，那句听懂了，就是补上了，拿掉。同一篇再听一遍听懂的是记住了那句话，不拿掉。
 * - 没走过标记就点完成的（quick）、只盲听过的，不知道漏没漏，不看。
 */
function slips(pieces, events) {
  const by = new Map(pieces.map((p) => [p.id, p])), out = new Map(), knew = new Map();
  for (const e of events) {
    const p = by.get(e.p); if (e.k !== 'done' || e.quick || !p) continue;
    const hard = new Set(e.hard || []), lost = new Set(), faint = new Set(), heard = new Set();
    p.lines.forEach((l, i) => { const ws = wordsOf(l), m = hard.has(i) ? e.miss?.[i] || [] : []; for (const w of ws) (m.includes(w) ? lost : hard.has(i) && !m.length ? faint : heard).add(w); });
    for (const w of lost) out.set(w, { n: 1, p });
    for (const w of heard) if (!lost.has(w)) { if (out.has(w) && out.get(w).p !== p) out.delete(w); if (!knew.has(w)) knew.set(w, p); }
    for (const w of faint) if (!lost.has(w) && !heard.has(w) && !out.has(w) && (knew.get(w) || p) === p) out.set(w, { n: FAINT, p });
  }
  return new Map([...out].map(([w, { n }]) => [w, n]));
}
/**
 * 下一篇。not 是刚刚那一篇；没给，就当是记录里最后做完或者跳过的那一篇，所以首页和做完那一页说的是同一篇。
 * 放哪些：没听过、没跳过的新篇；新的放完了（或者只剩歇着的那一类）才轮到 old 那十篇；再没有了，从隔得最久的开始再听，上次没超过 80% 的先来。全跳过了，才把跳过的拿出来。
 * 连续剧以外的：不跟刚刚那篇同一类，照他的档挑。这一档没有新的了，上一篇听懂一半以上就往难的找，不到一半往容易的找，先找差一档的。
 *   一样合适的，先放剩得多、又好久没放的那一类，前面有变化，最后也不会全剩一类。跟它差不多该轮到的几类放在一起，先放里面有他漏过的词的；
 *   还有很多篇都会碰到的词，不用专门挑，分量照篇数摊薄。都没有漏过的词，就照轮到的先后、编好的先后。
 * 连续剧：接着他最近听完的那一集往后放。他自己点到后面去了，就从那儿接着；后面没有了，再回头补漏下的。
 * - 连续剧：一次只跟一部（follow），一部听完再换下一部。
 *   他到了第一集那一档，马上开始（刚入门的先听容易的），以后隔一篇或者两篇放一集，照剩下的匀开，跟别的差不多一起放完。集数定死了，不能挑难易，只管什么时候放：
 *   刚听懂 80% 以上，先给他一篇更难的，再下一篇才放剧；比他的档难一档的，上一篇听懂一半以上才放；难两档的，等别的也只剩这么难的。
 * 一类连着跳过两篇，歇 6 篇；歇完又跳，歇 12 篇，再跳 18 篇。听完一篇这一类的，就不歇了。
 * 挑不出来的时候，先放宽「歇着」，再放宽「不同类」。不用随机，不看现在几点。
 */
export function next(pieces, events, not) {
  const by = new Map(pieces.map((p) => [p.id, p])), place = new Map(pieces.map((p, i) => [p, i])), ev = inOrder(events), st = states(pieces, ev);
  const log = ev.filter((e) => (e.k === 'done' || e.k === 'skip') && by.has(e.p)).map((e) => ({ skip: e.k === 'skip', e, p: by.get(e.p) })), size = log.length;
  const last = by.get(not) || log[size - 1]?.p, done = new Map(log.filter((r) => !r.skip).map((r) => [r.p, r.e])), part = (p) => { const e = done.get(p), s = score(p, e); return e.quick ? SOFT : s.got / s.total; };
  const other = (p) => !last || p.type !== last.type;
  // 这一类隔了几篇没放（从没放过，从头数）；这一类是不是歇着
  const since = (type) => { let i = size; while (i && log[i - 1].p.type !== type) i--; return size - i; };
  const resting = (p) => { const xs = log.filter((r) => r.p.type === p.type); let n = 0; while (n < xs.length && xs[xs.length - 1 - n].skip) n++; return n > 1 && since(p.type) < REST * (n - 1); };
  const open = pieces.filter((p) => p !== last && !st.get(p.id).skip), fresh = open.filter((p) => !done.has(p)), again = open.filter((p) => done.has(p));
  const pool = [fresh.filter((p) => !p.old), fresh.filter((p) => p.old)].find((xs) => xs.some((p) => !resting(p))) || (again.length ? [] : fresh);
  if (!pool.length) {
    const old = (xs) => xs.sort((a, b) => st.get(a.id).last - st.get(b.id).last || place.get(a) - place.get(b)), weak = again.filter((p) => part(p) <= HIGH), xs = old(weak.length ? weak : again);
    return xs.find((p) => other(p) && !resting(p)) || xs.find(other) || xs[0] || old(pieces.filter((p) => p !== last))[0] || last || null;
  }
  // x：刚刚那篇听懂多少。far：离他的档多远，0 最合适
  const lv = level(pieces, ev), x = last && done.has(last) && !st.get(last.id).skip ? part(last) : null, fine = x === null || x >= LOW;
  const far = (p) => { const d = levelOf(p) - lv; return d ? Math.abs(d) * 2 - (d > 0 === fine ? 1 : 0) : 0; };
  const rest = pool.filter((p) => !p.ep), due = new Map(); for (const p of rest) due.set(p.type, (due.get(p.type) || 0) + 1 + since(p.type));
  rest.sort((a, b) => far(a) - far(b) || due.get(b.type) - due.get(a.type) || place.get(a) - place.get(b));
  const fit = rest.filter((p) => other(p) && !resting(p)), lost = slips(pieces, ev), has = new Map(pool.map((p) => [p, new Set(p.lines.flatMap(wordsOf).filter((w) => lost.has(w)))]));
  const spread = (w) => pool.filter((p) => has.get(p).has(w)).length, worth = new Map(fit.map((p) => [p, [...has.get(p)].reduce((n, w) => n + lost.get(w) / spread(w), 0)]));
  const o = fit.filter((p) => far(p) === far(fit[0]) && due.get(p.type) >= due.get(fit[0].type) * TURN).sort((a, b) => worth.get(b) - worth.get(a))[0];
  const all = pool.filter((p) => p.ep), tale = follow(all, log, lv), eps = all.filter((p) => p.show === tale).sort((a, b) => a.ep - b.ep), at = log.filter((r) => r.p.ep && r.p.show === tale && !r.skip).pop()?.p.ep || 0, ep = eps.find((p) => p.ep > at) || eps[0];
  if (ep && !resting(ep)) {
    if (!o) return ep;
    const gap = since(ep.type), first = gap === size, near = far(ep) <= far(o);
    const turn = first ? near || levelOf(ep) <= lv : gap > 1 || (gap === 1 && !(x > HIGH && !near) && (all.length * 3 >= rest.length * 2 || far(ep) < far(o)));
    if (other(ep) && turn && (near || levelOf(ep) <= lv + (fine ? 1 : 0))) return ep;
  }
  return o || rest.find(other) || ep || rest[0] || null;
}
/**
 * 连续剧好几部，跟哪一部：正听着的听完再换；一部连着跳过两集，就当不想听了。别的里头，听过一半的先（最近听的那部），再是没开头的：离他的级最近的，一样近先容易的，再照排的先后。
 * all：还能放的那些集；log：做过、跳过的，照先后。回哪一部的编号，都没有就是 undefined
 */
export function follow(all, log, lv) {
  const mine = (id) => log.filter((r) => r.p.ep && r.p.show === id), quit = (id) => { const xs = mine(id); return xs.length > 1 && xs.slice(-2).every((r) => r.skip); }, ids = [...new Set(all.map((p) => p.show))], on = ids.filter((id) => !quit(id)), hot = log.filter((r) => r.p.ep && on.includes(r.p.show)).pop()?.p.show;
  if (hot !== undefined) return hot; const far = (id) => { const d = levelOf(all.find((p) => p.show === id)) - lv; return Math.abs(d) * 2 + (d > 0 ? 1 : 0); };
  return (on.length ? on : ids).sort((a, b) => far(a) - far(b))[0];
}
/**
 * 听力走到哪一级了：只认听懂多少，不认听了多少。头一遍就听懂八成以上的，在这一级满 THREE 篇，就算站稳；更难的听懂了，也算到容易的里。站稳了就不收回。
 * 每一级：lv，n 已经几篇，day 站稳的那天（还没有就是空的）
 */
export const THREE = 3;
export function stairs(pieces, events) {
  const by = new Map(pieces.map((p) => [p.id, p])), seen = new Set(), good = []; const top = Math.max(1, ...pieces.map(levelOf));
  for (const e of inOrder(events)) { const p = by.get(e.p); if (e.k !== 'done' || !p || seen.has(e.p)) continue; seen.add(e.p); if (e.quick) continue; const s = score(p, e); if (s.got / s.total >= HIGH) good.push([levelOf(p), e.day]); }
  return Array.from({ length: top }, (_, i) => { const xs = good.filter(([l]) => l > i); return { lv: i + 1, n: Math.min(THREE, xs.length), day: xs[THREE - 1]?.[1] || '' }; });
}
/** 刚做完 id 这一篇，告诉他听懂几句，下一篇比它难（1）、差不多（0）还是容易（-1）。照 next() 真放的那一篇说 */
export function verdict(pieces, events, id) {
  const p = pieces.find((q) => q.id === id), e = inOrder(events).filter((r) => r.k === 'done' && r.p === id).pop(), n = next(pieces, events, id);
  const { got, total } = p && e && !e.quick ? score(p, e) : { got: 0, total: 0 };
  return { got, total, move: p && n ? Math.sign(levelOf(n) - levelOf(p)) : 0 };
}
/** 重听一天最多几秒 */
const AGAIN = 600;
/**
 * 今天该重听的，照当初做完的先后，老的在前：听完上周的、上次的，正好接今天的新篇。today 是 '2027-01-02' 这样。
 * - 上次：今天以前最近做完过新篇的那一天，那天做完的。隔了多少天都只看那一天，中间空着的不补；那天以后已经再听过的，不再放。
 * - 上周：7 天前那一天做完的。那天没练就没有，不往前后找。
 * 加起来不超过 10 分钟，超了先留当时听懂得少的。早上定好就不变：听过一篇少一篇，不拿别的补上来。
 * 今天从头听过一遍的、跳过的、找不到的，拿掉。不听也不记，过了今天就按明天的算。
 */
export function again(pieces, events, today) {
  const by = new Map(pieces.map((p) => [p.id, p])), ev = inOrder(events), past = ev.filter((e) => e.day < today), full = (e) => e.k === 'done' || e.k === 'blind';
  const done = past.filter((e) => e.k === 'done' && by.has(e.p)), last = done.reduce((d, e) => (e.day > d ? e.day : d), ''), week = addDays(today, -7), got = new Map();
  for (const e of done) if (e.day === week || (e.day === last && !past.some((f) => full(f) && f.p === e.p && f.day > last))) { const s = score(by.get(e.p), e); got.set(e.p, { x: e.quick ? SOFT : s.got / s.total, i: got.get(e.p)?.i ?? got.size }); }
  const was = states(pieces, past), now = states(pieces, ev); let sec = 0;
  return [...got].filter(([id]) => !was.get(id).skip).sort(([, a], [, b]) => a.x - b.x || a.i - b.i).filter(([id]) => { const n = by.get(id).sec || 60; return sec + n > AGAIN ? false : (sec += n); })
    .sort(([, a], [, b]) => a.i - b.i).map(([id]) => by.get(id)).filter((p) => !now.get(p.id).skip && !ev.some((e) => full(e) && e.p === p.id && e.day === today));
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
    for (let i = 0; i < p.lines.length; i++) { const k = e.p + '/' + i; m.delete(k); if (hard.has(i)) m.set(k, { p, i, at: e.at, still: (e.still || []).includes(i), miss: e.miss?.[i] || [] }); }
  }
  return [...m.values()].reverse();
}
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** 「お{会計|かいけい}」→ 带读音的字 */
export const ruby = (s) => esc(s).replace(/\{([^|{}]+)\|([^{}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>');
export const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
