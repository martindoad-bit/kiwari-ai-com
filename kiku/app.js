import * as C from './core.js';
import * as S from './store.js';
import * as Y from './sync.js';
import * as A from './player.js';
const { esc, ruby, mmss } = C;
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const ART = '../art/', root = $('#app');
const pic = (n, c = '', alt = '') => `<img class="${c}" src="${ART}${n}.webp" alt="${alt}" decoding="async">`;
const I = {
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', pause: '<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor" stroke="none"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', fwd: '<path d="M9 5l7 7-7 7"/>', rew: '<path d="M4 5v5h5"/><path d="M4.6 10A8 8 0 1 1 4 13.5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z"/>', ear: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="5" height="7" rx="2"/><rect x="16" y="13.5" width="5" height="7" rx="2"/>', log: '<rect x="4" y="5" width="16" height="15.5" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
};
const ic = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

/* ---------- 记录 ---------- */
// 第一天在聊天里说的 14 句，那时候还没有这个 App。编号和 Claude 那份一样，连上以后不会算两遍
const SEED = [{ id: 'talk-2027-01-01', at: 1798768200000, day: '2027-01-01', k: 'talk', n: 14 }];
const device = S.read('device', '') || (() => { const d = (/iPhone|iPad|Android/.exec(navigator.userAgent)?.[0] || 'pc').toLowerCase() + '-' + S.uid().slice(-6); S.write('device', d); return d; })();
let pieces = [], mine = S.read('mine', []), events = [];
const gather = () => { events = C.merge(SEED, mine, ...Object.values(S.read('others', {})).map((o) => o.events)); };
gather();
const today = () => C.dayOf(Date.now());
function log(k, more = {}) {
  const at = Date.now(); mine = [...S.read('mine', mine), { id: S.uid(), at, day: C.dayOf(at), k, ...more }];
  if (!S.write('mine', mine)) toast('手机存储满了，这一条没记上。清出一点空间再试');
  gather(); soon();
}
/* 练了几秒：放着录音、录着音，或者一分钟内动过手，都算 */
let acc = 0, last = 0, touched = 0;
function beat() { const n = Date.now(), gap = (n - last) / 1000; last = n; if (!P || P.over || gap > 6 || gap <= 0) return; if (((A.playing() || busy) && n - touched < 2700000) || (!document.hidden && n - touched < 60000)) acc += gap; if (acc >= 120) bank(); }
function bank() { const n = Math.round(acc); if (n >= 5) { acc = 0; log('sec', { n, p: P?.p.id }); } }
setInterval(beat, 1000);
addEventListener('pointerdown', () => { touched = Date.now(); }, true);

/* ---------- 同步 ---------- */
let syncing = null, later = 0, trouble = '';
const linked = () => !!S.read('token', '');
function soon(ms = 4000) { clearTimeout(later); if (linked()) later = setTimeout(sync, ms); }
async function sync() {
  if (!linked()) return; if (syncing) return soon(3000);
  syncing = (async () => { try { const got = await Y.run(S.read('mine', []), device); trouble = ''; if (got) gather(); return got; } catch (e) { trouble = e instanceof Y.Stop ? e.message : '同步出错了，过一会儿再试'; } })();
  const got = await syncing; syncing = null;
  if (route().at === 'log' ? !document.activeElement?.matches('input') : got && !P) draw(); return got;
}
addEventListener('online', () => soon(500));
document.addEventListener('visibilitychange', () => { if (document.hidden) { bank(); keep(); if (linked()) sync(); } else { last = Date.now(); soon(300); refresh(); if (!P) draw(); } });

/* ---------- 内容和录音 ---------- */
const urls = new Map();
const audioOf = (id) => `./audio/${id}.mp3`;
async function sound(id) {
  if (urls.has(id)) return urls.get(id);
  let b = await S.getFile('audio/' + id).catch(() => null);
  if (!b) { const r = await fetch(audioOf(id)); if (!r.ok) throw new Error(id); b = new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }); S.putFile('audio/' + id, b).catch(() => {}); saved.add(id); }
  const u = URL.createObjectURL(b); urls.set(id, u); return u;
}
const saved = new Set();
async function refresh() {
  try { const r = await fetch('./data/pieces.json', { cache: 'no-cache' }); const j = await r.json(); if (j.pieces?.length && JSON.stringify(j.pieces) !== JSON.stringify(pieces)) { pieces = j.pieces; if (!P) draw(); } } catch { /* 没网：用手里的 */ }
  stock();
}
/** 录音一篇一篇存进手机，没网也能听 */
let stocking = false;
async function stock() {
  if (stocking) return; stocking = true;
  try {
    const have = new Set(await S.fileKeys());
    for (const k of have) if (String(k).startsWith('audio/')) saved.add(String(k).slice(6));
    // 配图也先存好。钥匙名跟 sw.js 里的一样，没网时由它拿出来
    for (const n of new Set(pieces.map((p) => p.art))) { const u = new URL(`${ART}${n}.webp`, location.href).href; if (have.has('art|' + u)) continue; const r = await fetch(u); if (r.ok) await S.putFile('art|' + u, { type: 'image/webp', body: await r.arrayBuffer() }); }
    for (const p of pieces) if (!saved.has(p.id)) { const r = await fetch(audioOf(p.id)); if (!r.ok) continue; await S.putFile('audio/' + p.id, new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })); saved.add(p.id); if (route().at === 'list') draw(); }
  } catch { /* 断网了，下次接着 */ } stocking = false;
}

/* ---------- 页面 ---------- */
const route = () => { const [at = '', id = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { at: at || 'home', id }; };
const go = (h, swap) => { if (swap) { history.replaceState(null, '', '#/' + h); draw(); } else location.hash = '#/' + h; };
let P = null, shown = '';
function draw() {
  const r = route();
  if (r.at === 'piece') { if (!P || P.p.id !== r.id) { const p = pieces.find((x) => x.id === r.id); if (!p) { if (pieces.length) go('home', true); return; } open(p); } return piece(); }
  if (P) leave();
  const views = { home, list, log: logs }, y = shown === r.at ? scrollY : 0;
  root.innerHTML = (views[r.at] || home)() + tabs(r.at); shown = r.at; scrollTo(0, y);
}
addEventListener('hashchange', draw);
const tabs = (at) => `<nav class="tabs">${[['home', 'home', '今天'], ['list', 'ear', '听力'], ['log', 'log', '记录']].map(([h, i, t]) => `<a href="#/${h}" ${at === h ? 'aria-current="page"' : ''}>${ic(i, 23)}<span>${t}</span></a>`).join('')}</nav>`;
let toasting = 0;
function toast(t, acts = '') { const el = $('#toast'); el.innerHTML = `<span>${esc(t)}</span>${acts}`; el.hidden = false; clearTimeout(toasting); toasting = setTimeout(() => { el.hidden = true; }, acts ? 6000 : 3200); }

/* 爬坡图 */
function climb(b, kind) {
  const W = 330, H = 132, L = 27, R = W - 20, T = 40, B = H - 4, n = b.cells.length, lo = Math.min(b.start, b.before), hi = Math.max(b.cells[n - 1].goal, b.total), x = (i) => L + (R - L) * (i + 1) / n, y = (v) => B - (B - T) * (v - lo) / (hi - lo || 1);
  const pts = [[x(-1), y(b.before)], ...b.cells.filter((c) => c.n !== null).map((c, i) => [x(i), y(c.sum)])], [ex, ey] = pts[pts.length - 1], d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L');
  const mid = Math.round((b.start + b.cells[n - 1].goal) / 2), gx = x(n - 1), gy = y(b.cells[n - 1].goal), me = kind === 'talk' ? 'i-wen-speak' : 'i-ting-listen', near = ex > gx - 54;
  return `<svg class="climb ${kind}" viewBox="0 0 ${W} ${H}" role="img" aria-label="累计 ${b.total}，今天该到 ${b.due}">
  ${[b.start, mid].map((v) => `<path class="grid" d="M${L} ${y(v).toFixed(1)}H${R}"/><text class="ax" x="${L - 5}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v}</text>`).join('')}
  <path class="goal" d="M${x(-1).toFixed(1)} ${y(b.start).toFixed(1)}L${gx.toFixed(1)} ${gy.toFixed(1)}"/>
  <path class="fill" d="${d}L${ex.toFixed(1)} ${B}L${pts[0][0].toFixed(1)} ${B}Z"/><path class="pen" d="${d}"/><path class="ink" d="${d}"/>
  ${near ? '' : `<image href="${ART}${kind === 'talk' ? 'm-agency' : 'm-station'}.webp" x="${gx - 27}" y="${gy - 38}" width="42" height="42"/>`}<text class="ax" x="${gx + 13}" y="${gy + 17}" text-anchor="end">${b.cells[n - 1].goal}</text>
  <rect class="dot" x="${ex - 4}" y="${ey - 4}" width="8" height="8" rx="1"/><image href="${ART}${me}.webp" x="${ex - 17}" y="${ey - 39}" width="34" height="34"/></svg>`;
}
const cells = (b, kind) => `<ol class="cells ${kind}">${b.cells.map((c) => `<li class="lv${c.level} ${c.today ? 'now' : ''}" title="${c.day}"><small>${+c.day.slice(8)}</small><b>${c.n ?? ''}</b>${c.level > 1 ? pic('i-flower', 'fl') : ''}</li>`).join('')}</ol>`;
const lead = (b, u) => (b.ahead === 0 ? '刚好到线' : `${b.ahead > 0 ? '领先' : '还差'} <em class="${b.ahead > 0 ? '' : 'less'}">${Math.abs(b.ahead)}</em> ${u}`);
const MILES = { talk: [[100, '加语音'], [300, '和老师聊'], [600, '约看房'], [900, '租到房']], listen: [[30, ''], [90, ''], [180, ''], [270, '']] };
const bar = (b, kind) => `<div class="prog ${kind}"><div class="track"><i style="width:${Math.min(100, b.total / b.all * 100)}%"></i>${MILES[kind].slice(0, 3).map(([m]) => `<s style="left:${m / b.all * 100}%"></s>`).join('')}</div><p>${MILES[kind].map(([m, t]) => `<span style="left:${m / b.all * 100}%" class="${b.total >= m ? 'ok' : ''}">${m}${t ? `<br>${t}` : ''}</span>`).join('')}</p></div>`;
function card(kind, name, u, foot) {
  const d = C.daily(events), b = C.board(d, kind, today()), t = d[today()]?.[kind] || 0;
  return `<section class="card kpi ${kind}"><header>${pic(kind === 'talk' ? 'i-wen-speak' : 'i-ting-listen', 'who')}<div><h2>${name}</h2><p class="lead">${lead(b, u)}</p></div><p class="side">今天 <b>${t}</b> ${u}<br>累计 ${b.total}，该到 ${b.due}</p></header>${climb(b, kind)}${cells(b, kind)}${foot}<details><summary>到 3 月 31 日</summary>${bar(b, kind)}</details></section>`;
}
const draft = () => { const d = S.read('draft', null), p = d && pieces.find((x) => x.id === d.p); return p && d.step > 0 ? { ...d, name: p.name } : null; };
function home() {
  const d = C.daily(events)[today()] || {}, w = draft(), n = pieces.length ? C.next(pieces, events) : null, m = Math.round((d.sec || 0) / 60), [, mo, da] = today().split('-');
  return `<main class="home"><div class="sky"><h1>每日日语</h1><p>${+mo} 月 ${+da} 日 · 第 ${C.dayIndex(today()) + 1} 天${m ? ` · 听力 ${m} 分钟` : ''}</p></div><div class="two">
  ${card('listen', '听力', '篇', n ? `<button class="btn primary wide" data-do="start" data-p="${w ? w.p : n.id}">${ic('play', 20)}${w ? `接着听：${esc(w.name)}` : `听下一篇：${esc(n.name)}`}</button>` : '<p class="muted pad">正在读对话…</p>')}
  ${card('talk', '对话', '句', `<a class="btn wide" href="https://claude.ai/recents" target="_blank" rel="noopener">打开 Claude 练对话</a>${linked() ? '' : '<p class="muted small">句数由 Claude 记。<a class="u" href="#/log">连上同步</a>以后会自动出现在这里。</p>'}`)}</div>${install()}</main>`;
}
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const install = () => (standalone() || S.read('noinstall', false) || !/iPhone|iPad|Android/.test(navigator.userAgent) ? '' : `<section class="card tip"><p><b>加到主屏幕</b><br>${/Android/.test(navigator.userAgent) ? '点浏览器右上角的菜单，选「添加到主屏幕」。' : '点 Safari 的分享键，选「添加到主屏幕」。'}这样没网也能打开，录音和记录也不会被系统清掉。</p><button class="btn small" data-do="noinstall">知道了</button></section>`);
function list() {
  const st = C.states(pieces, events); let g = '';
  return `<main><h1 class="h1">听力</h1><p class="muted">${pieces.length} 篇，${pieces.filter((p) => saved.has(p.id)).length === pieces.length ? '都已存进手机，没网也能听' : `已存 ${pieces.filter((p) => saved.has(p.id)).length} 篇到手机`}</p>
  <button class="btn wide" data-do="stream">${ic('ear', 20)}连着泛听</button>
  ${pieces.map((p) => { const s = st.get(p.id), h = p.group !== g ? `<h2 class="h2">${esc(g = p.group)}</h2>` : ''; return `${h}<button class="item" data-do="start" data-p="${p.id}">${pic(p.art, 'th')}<span><b>${esc(p.name)}</b><small>${mmss(p.sec)} · ${p.lines.length} 句</small></span><em class="${s.done ? 'ok' : ''}">${s.done ? `精听 ${s.done} 次` : s.skip ? '跳过了' : s.blind ? '听过' : ''}</em></button>`; }).join('')}</main>`;
}
const SHAPE = { talk: '对话', listen: '听力' };
function heat(d, kind) {
  const P0 = C.PLAN, n = C.dayIndex(today()), off = (new Date(P0.start + 'T12:00:00').getDay() + 6) % 7;
  return `<div class="heat ${kind}"><b>${SHAPE[kind]}</b><ol>${'<li class="no"></li>'.repeat(off)}${Array.from({ length: P0.days }, (_, i) => { const k = C.addDays(P0.start, i), v = d[k]?.[kind] || 0; return `<li class="${i > n ? 'lv-1' : 'lv' + (v <= 0 ? 0 : v < P0[kind] ? 1 : v < P0[kind + 'Hi'] ? 2 : 3)} ${i === n ? 'now' : ''}" title="${k}：${v}"></li>`; }).join('')}</ol></div>`;
}
function logs() {
  const d = C.daily(events), n = C.dayIndex(today()), days = Array.from({ length: Math.min(14, n + 1) }, (_, i) => C.addDays(today(), -i)), un = C.unclear(pieces, events).slice(0, 40), at = S.read('synced', 0);
  return `<main><h1 class="h1">记录</h1><section class="card pad"><div class="heats">${heat(d, 'listen')}${heat(d, 'talk')}</div><table><thead><tr><th>日期</th><th>精听</th><th>泛听</th><th>听力时间</th><th>对话</th></tr></thead><tbody>${days.map((k) => { const v = d[k] || {}; return `<tr><td>${+k.slice(5, 7)}/${+k.slice(8)}</td><td>${v.listen || '–'}</td><td>${v.blind || '–'}</td><td>${v.sec ? Math.max(1, Math.round(v.sec / 60)) + ' 分' : '–'}</td><td>${v.talk || '–'}</td></tr>`; }).join('')}</tbody></table></section>
  <h2 class="h2">没听清的句子</h2>${un.length ? `<section class="card pad lines">${un.map((u) => { const l = u.p.lines[u.i]; return `<button class="row" data-do="say" data-p="${u.p.id}" data-i="${u.i}">${ic('play', 16)}<span><span lang="ja">${ruby(l.ruby)}</span><small>${esc(l.zh)}</small></span></button>`; }).join('')}</section>` : '<p class="muted">精听时标过的句子会收在这里。下次整篇听清，它就自己拿掉。</p>'}
  <h2 class="h2">同步</h2><section class="card pad sync">${linked() ? `<p><b>${trouble ? '没同步上' : '已连接'}</b> ${esc(S.read('repo', Y.REPO))}<br><small>${trouble ? esc(trouble) : at ? `上次同步 ${new Date(at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : '还没同步过'}</small></p><div class="pair"><button class="btn" data-do="sync">现在同步</button><button class="btn text" data-do="unlink">断开</button></div>` : `<p>记录存在你自己的 GitHub 私有仓库里，手机、电脑和 Claude 看到的是同一份。没连之前，记录只在这台设备上。</p><ol class="how"><li><a class="u" target="_blank" rel="noopener" href="https://github.com/new?name=jp-log&visibility=private">新建仓库 jp-log</a>，选 Private，勾上 Add a README</li><li><a class="u" target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?name=jp-log&expires_in=365&contents=write">做一把钥匙</a>：只选 jp-log 这个仓库，Contents 选 Read and write</li><li>把钥匙贴在下面。它只存在这台设备里</li></ol><form data-form="link"><label>仓库<input name="repo" value="${esc(S.read('repo', Y.REPO))}" autocapitalize="off" autocorrect="off" spellcheck="false"></label><label>钥匙<input name="token" type="password" placeholder="github_pat_…" autocomplete="off"></label><p class="err" hidden></p><button class="btn primary wide">连接</button></form>`}</section></main>`;
}

/* ---------- 听一篇 ---------- */
const STEPS = ['盲听', '标记', '看懂', '再听', '跟读'];
let busy = false, run = 0, hold = 0;
const ls = () => P.p.lines;
function open(p, step = null) {
  A.stop(); const d = S.read('draft', null), old = d?.p === p.id ? d : null;
  P = { p, step: step ?? old?.step ?? 0, hard: new Set(old?.hard), got: new Set(old?.got), still: new Set(old?.still), ended: false, t: 0, rate: 1, all: false, full: false, at: 0, rec: S.read('rec', true) && A.canRecord(), text: true, auto: false, over: false, phase: '', tape: new Map() };
  last = Date.now(); touched = last; sound(p.id).catch(() => {});
}
function keep() { if (P && !P.over && P.step > 0) S.write('draft', { p: P.p.id, step: P.step, hard: [...P.hard], got: [...P.got], still: [...P.still] }); }
function leave() { run++; busy = false; A.stop(); A.hangUp(); beat(); bank(); keep(); for (const u of P.tape.values()) URL.revokeObjectURL(u); P = null; acc = 0; media(); }
function setStep(n) { run++; busy = false; A.stop(); A.hangUp(); P.step = n; P.ended = false; P.t = 0; P.phase = ''; P.at = 0; P.auto = false; if (n === 3) P.still = new Set(); keep(); piece(); scrollTo(0, 0); }
async function whole(from = 0) {
  const me = ++run, p = P.p; P.ended = false;
  let u; try { u = await sound(p.id); } catch { toast('这篇还没存进手机，现在又没有网。先听别的，或者连上网再来'); return; }
  if (me !== run || !P) return;
  media(); paint();
  const ok = await A.play(u, { from, rate: P.rate, tick: (t) => { P && (P.t = t); beat(); paint(); }, state: paint });
  if (me !== run || !P) return;
  if (!ok) { paint(); return; }
  P.ended = true; P.t = 0; hold = Date.now() + 400;
  if (P.step === 0) { log('blind', { p: p.id }); if (P.auto) return stream(p.id); }
  piece();
}
/** 连着听：一篇放完自动接下一篇 */
function stream(not) {
  const st = C.states(pieces, events), xs = pieces.filter((p) => !st.get(p.id).skip), i = pieces.findIndex((p) => p.id === not), p = xs.find((x) => pieces.indexOf(x) > i) || xs[0];
  if (!p) return toast('都跳过了，没有能放的');
  if (not && Date.now() - touched > 3600000) { piece(); return; } // 一小时没动过，多半睡着了
  beat(); bank(); run++; open(p, 0); P.auto = true; history.replaceState(null, '', '#/piece/' + p.id); piece(); whole();
  const n = xs[(xs.indexOf(p) + 1) % xs.length]; if (n) sound(n.id).catch(() => {});
}
function media() {
  const ms = navigator.mediaSession; if (!ms) return;
  if (!P) { ms.metadata = null; return; }
  try {
    ms.metadata = new MediaMetadata({ title: P.p.name, artist: '每日日语', artwork: [{ src: new URL(ART + P.p.art + '.webp', location.href).href, sizes: '615x406', type: 'image/webp' }] });
    const hit = (f) => () => { touched = Date.now(); f(); };
    ms.setActionHandler('play', hit(toggle)); ms.setActionHandler('pause', hit(toggle)); ms.setActionHandler('nexttrack', hit(() => P && P.step === 0 && skip())); ms.setActionHandler('previoustrack', () => P && P.step < 4 && whole());
  } catch { /* 老浏览器 */ }
}
function toggle() { if (!P) return; if (P.step === 4) return busy ? halt() : shadow(); if (A.playing()) A.pause(); else if (A.active()) A.resume(); else whole(P.t); paint(); }
function skip() {
  const id = P.p.id, auto = P.auto; log('skip', { p: id }); S.drop('draft');
  if (auto) stream(id); else { const n = C.next(pieces, events, id); beat(); bank(); run++; A.stop(); open(n, 0); history.replaceState(null, '', '#/piece/' + n.id); piece(); whole(); }
  toast('跳过了', ['太难', '太简单', '没意思'].map((w) => `<button data-do="why" data-p="${id}" data-w="${w}">${w}</button>`).join(''));
}
const marked = () => [...P.hard].sort((a, b) => a - b);
const chips = (set) => `<div class="chips" role="group" aria-label="每一句，点一下标记或取消">${ls().map((l, i) => `<button data-do="chip" data-i="${i}" class="${l.me ? 'me' : ''} ${set.has(i) ? 'on' : ''} ${P.step === 3 && P.hard.has(i) ? 'was' : ''}" aria-pressed="${set.has(i)}">${i + 1}</button>`).join('')}</div>`;
const deck = (big = true) => `<div class="deck"><div class="seek"><i></i></div><div class="time"><span class="now">0:00</span><span>${mmss(P.p.sec)}</span></div><div class="keys"><button class="key" data-do="rate" aria-label="速度">${P.rate}×</button><button class="key big" data-do="toggle" aria-label="播放或暂停">${ic('play', 34)}</button><button class="key" data-do="rew" aria-label="退回上一句">${ic('rew', 24)}</button></div></div>`;
const words = (l) => `${l.w.length ? `<dl>${l.w.map(([w, r, z]) => `<div><dt lang="ja">${esc(w)}${r !== w ? `<small>${esc(r)}</small>` : ''}</dt><dd>${esc(z)}</dd></div>`).join('')}</dl>` : ''}${l.g.map(([j, z, n]) => `<p class="gram"><b lang="ja">${esc(j)}</b> ${esc(z)}${n ? `<small>${esc(n)}</small>` : ''}</p>`).join('')}`;
function piece() {
  const { p, step } = P; shown = 'piece';
  if (P.over) { root.innerHTML = over(); return; }
  const top = `<header class="bar"><button class="iconbtn" data-do="exit" aria-label="返回">${ic('back', 26)}</button><div><b>${esc(p.name)}</b><small>${P.auto ? '连着泛听' : p.group}</small></div>${step ? '<button class="btn text small" data-do="skip">换一篇</button>' : '<span></span>'}</header><ol class="steps">${STEPS.map((s, i) => `<li><button data-do="step" data-i="${i}" ${i === step ? 'aria-current="step"' : ''} class="${i < step ? 'past' : ''}">${s}</button></li>`).join('')}</ol>`;
  const scene = (c = '') => `<figure class="scene ${c}">${pic(p.art)}<figcaption>${esc(p.scene)}</figcaption></figure>`;
  let body = '', foot = '';
  if (step === 0) {
    body = scene() + deck() + '<p class="muted mid">先整篇听一遍，不看字。</p>';
    foot = P.ended ? `<button class="btn primary wide" data-do="step" data-i="1">再听一遍，标出没听清的</button><div class="pair"><button class="btn" data-do="again">再盲听一遍</button><button class="btn" data-do="skip">换一篇</button></div>`
      : `<div class="pair"><button class="btn" data-do="step" data-i="1">精听这篇</button><button class="btn" data-do="skip">换一篇</button></div>`;
  } else if (step === 1 || step === 3) {
    const set = step === 1 ? P.hard : P.still;
    body = `${scene('thin')}${deck()}<button class="tap" data-do="mark">${step === 1 ? '没听清' : '还是没听清'}<small>听到哪句不清楚，就点这里</small></button>${chips(set)}<p class="muted mid">${step === 3 && P.hard.size ? '橙色框是上次没听清的。' : ''}点数字可以标上或取消。</p>`;
    foot = footer();
  } else if (step === 2) {
    const show = P.hard.size ? marked() : [], rest = ls().map((_, i) => i).filter((i) => !P.hard.has(i)), all = P.all || !show.length;
    const one = (i) => { const l = ls()[i], ok = P.got.has(i); return `<article class="card study ${ok ? 'ok' : ''}" data-i="${i}"><header><span class="no">${i + 1}</span><span class="muted">${esc(l.who)}</span><button class="key" data-do="hear" data-i="${i}" data-r="1" aria-label="放这句">${ic('play', 18)}</button><button class="key" data-do="hear" data-i="${i}" data-r="0.7">慢</button></header><p class="ja" lang="ja">${ruby(l.ruby)}</p><p class="zh">${esc(l.zh)}</p>${ok ? '' : words(l)}<button class="btn small ${ok ? 'got' : ''}" data-do="got" data-i="${i}">${ok ? ic('check', 18) + '懂了' : '懂了'}</button></article>`; };
    body = `${show.map(one).join('')}${show.length ? `<button class="btn text" data-do="all">${all ? '收起其他句子' : `看其他 ${rest.length} 句`}</button>` : '<p class="muted">还没有标过的句子，下面是全文。点一句可以听。</p>'}${all ? `<section class="card pad lines">${(show.length ? rest : ls().map((_, i) => i)).map((i) => { const l = ls()[i]; return `<div class="row2"><button class="row" data-do="hear" data-i="${i}" data-r="1"><span class="no">${i + 1}</span><span><span lang="ja">${ruby(l.ruby)}</span><small>${esc(l.zh)}</small></span></button><button class="btn small" data-do="pull" data-i="${i}">细看</button></div>`; }).join('')}</section>` : ''}`;
    foot = `<button class="btn primary wide" data-do="step" data-i="3">合上字，再听一遍</button>`;
  } else {
    const xs = order(), i = xs[P.at] ?? xs[0], l = ls()[i], has = P.hard.size > 0 && P.hard.size < ls().length;
    body = `<div class="seg" role="group"><button data-do="full" data-v="" aria-pressed="${!P.full}">单句循环</button><button data-do="full" data-v="1" aria-pressed="${P.full}">全篇循环</button></div>
    <section class="card pad say"><header><span class="no">${i + 1}</span><span class="muted">${esc(l.who)}</span><span class="muted cnt">${P.at + 1} / ${xs.length}</span></header><div class="txt">${P.text ? `<p class="ja" lang="ja">${ruby(l.ruby)}</p><p class="zh">${esc(l.zh)}</p>` : '<p class="muted">字盖住了</p>'}</div><ol class="phase">${(P.rec ? ['原声', '你说', '原声', '你的'] : ['原声', '你说']).map((s, k) => `<li data-k="${k}">${s}</li>`).join('')}</ol><div class="meter"><i></i></div>
    <div class="keys"><button class="key" data-do="prev" aria-label="上一句">${ic('back', 24)}</button><button class="key big" data-do="toggle" aria-label="开始或停下">${ic(busy ? 'pause' : 'play', 34)}</button><button class="key" data-do="nexts" aria-label="下一句">${ic('fwd', 24)}</button></div></section>
    <div class="opts"><button data-do="rec" aria-pressed="${P.rec}">${ic('mic', 18)}录音对比</button><button data-do="text" aria-pressed="${P.text}">${ic('eye', 18)}看字</button><button data-do="rate">${P.rate}×</button>${has ? `<button data-do="only" aria-pressed="${!!P.only}">只练标过的</button>` : ''}</div><p class="muted mid">${P.rec ? (P.full ? '一句一句跟完，再从头对比原声和你的声音。' : '听原声，跟着说，再对比。一直循环，到你点下一句。') : '听原声，空出来的时间你来说。'}</p>`;
    foot = `<button class="btn primary wide" data-do="finish">完成这篇</button>`;
  }
  root.innerHTML = `<div class="task">${top}<div class="body s${step}">${body}</div><footer class="foot">${foot}</footer></div>`; paint();
}
function paint() {
  if (!P || P.over) return;
  const on = A.playing() || (P.step === 4 && busy), b = $('.key.big'); if (b && b.dataset.on !== String(on)) { b.dataset.on = on; b.innerHTML = ic(on ? 'pause' : 'play', 34); }
  const s = $('.seek i'); if (s) { s.style.width = Math.min(100, P.t / P.p.sec * 100) + '%'; $('.time .now').textContent = mmss(P.t); }
  if (P.step === 1 || P.step === 3) { const i = A.active() ? C.lineAt(ls(), P.t) : -1; $$('.chips button').forEach((c, k) => c.classList.toggle('now', k === i)); }
}
function mark() {
  if (!A.active() && !P.t) { whole(); return; }
  const i = C.meant(ls(), P.t), set = P.step === 1 ? P.hard : P.still; set.add(i); keep();
  const c = $(`.chips [data-i="${i}"]`); c?.classList.add('on'); c?.setAttribute('aria-pressed', 'true'); if (navigator.vibrate) navigator.vibrate(12);
  const f = $('.tap small'); if (f) f.textContent = `第 ${i + 1} 句标上了`; clearTimeout(mark.t); mark.t = setTimeout(() => { const g = $('.tap small'); if (g) g.textContent = '听到哪句不清楚，就点这里'; }, 1600);
  footOnly();
}
/** 标记、再听这两步底下的按钮 */
function footer() {
  const n = (P.step === 1 ? P.hard : P.still).size, e = P.ended;
  if (P.step === 1) return n ? `<button class="btn primary wide" data-do="step" data-i="2">看没听清的 ${n} 句</button>` : e ? '<button class="btn primary wide" data-do="step" data-i="4">都听清了，直接跟读</button>' : '<button class="btn wide" data-do="step" data-i="2">先看全文</button>';
  return n ? `<button class="btn primary wide" data-do="relearn">再看这 ${n} 句</button><button class="btn wide" data-do="step" data-i="4">先跟读</button>` : `<button class="btn ${e ? 'primary' : ''} wide" data-do="step" data-i="4">${e ? '都听清了，跟读' : '直接跟读'}</button>`;
}
/** 只换底下，不打断正在放的 */
const footOnly = () => { const f = $('.foot'); if (f) f.innerHTML = footer(); };
async function hear(id, i, rate, el) {
  const p = pieces.find((x) => x.id === id), l = p?.lines[i]; if (!l) return;
  run++; $$('.playing').forEach((x) => x.classList.remove('playing')); el?.classList.add('playing');
  try { await A.play(await sound(id), { from: l.a, to: l.b, rate, tick: beat }); } catch { toast('录音还没存进手机，连上网再听'); }
  el?.classList.remove('playing');
}

/* 跟读 */
const order = () => (P.only && P.hard.size ? marked() : ls().map((_, i) => i));
const halt = () => { run++; busy = false; A.stop(); A.hangUp(); P.phase = ''; phase(-1); paint(); };
function phase(k, sec = 0) { $$('.phase li').forEach((x) => x.classList.toggle('on', +x.dataset.k === k)); const m = $('.meter i'); if (m) { m.style.transition = 'none'; m.style.width = '0'; if (sec) { void m.offsetWidth; m.style.transition = `width ${sec}s linear`; m.style.width = '100%'; } } }
const wait = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
async function shadow() {
  const me = ++run, live = () => me === run && P && P.step === 4; busy = true; paint();
  let u; try { u = await sound(P.p.id); } catch { toast('录音还没存进手机，连上网再来'); return halt(); }
  const say = (i) => A.play(u, { from: ls()[i].a, to: ls()[i].b, rate: P.rate, tick: beat });
  /** 录他的一遍；不录就空着等他说 */
  const turn = async (i) => {
    const l = ls()[i], room = (l.b - l.a) / P.rate * 1.25 + .9;
    if (!P.rec) { phase(1, room); await wait(room); return; }
    let r; try { r = await A.record(); } catch (e) { P.rec = false; if (live()) { toast(e?.name === 'NotAllowedError' ? '没有麦克风权限，先不录音。要录，在系统设置里打开这个网站的麦克风' : '麦克风打不开，先不录音'); piece(); busy = true; paint(); } phase(1, room); await wait(room); return; }
    if (!live()) { A.hangUp(); return; }
    phase(1, room); await wait(room); if (!live()) return;
    const b = await r.stop(); if (b) { if (P.tape.has(i)) URL.revokeObjectURL(P.tape.get(i)); P.tape.set(i, URL.createObjectURL(b)); }
  };
  const both = async (i) => { if (!P.rec || !P.tape.has(i)) return; phase(2); await say(i); if (!live()) return; await wait(.15); if (!live()) return; phase(3); await A.play(P.tape.get(i)); };
  const show = (k) => { if (P.at !== k) { P.at = k; piece(); } };
  while (live()) {
    if (!P.full) { const i = order()[P.at] ?? 0; phase(0); if (!(await say(i)) && live()) return halt(); if (!live()) return; await turn(i); if (!live()) return; await both(i); if (!live()) return; await wait(.5); } else {
      const xs = order();
      for (let k = P.at; k < xs.length; k++) { show(k); phase(0); if (!(await say(xs[k])) && live()) return halt(); if (!live()) return; await turn(xs[k]); if (!live()) return; }
      if (P.rec) for (let k = 0; k < xs.length; k++) { show(k); await both(xs[k]); if (!live()) return; }
      show(0); await wait(.6);
    }
  }
}
function move(d) { const n = order().length, was = busy; P.at = (P.at + d + n) % n; halt(); piece(); if (was) shadow(); }
function finish() {
  run++; busy = false; A.stop(); A.hangUp(); beat(); bank();
  log('done', { p: P.p.id, hard: marked(), still: [...P.still] }); P.over = true; S.drop('draft'); media(); piece(); scrollTo(0, 0); soon(300);
}
function over() {
  const d = C.daily(events)[today()], b = C.board(C.daily(events), 'listen', today()), n = C.next(pieces, events, P.p.id), h = P.hard.size;
  return `<main class="over"><div class="stamp">${pic('i-stamp')}</div><h1 class="h1">今天第 ${d.listen} 篇</h1><p class="muted">${esc(P.p.name)}，${h ? `标了 ${h} 句，都收在「记录」里` : '一句都没标'}</p><section class="card kpi listen"><header>${pic('i-ting-done', 'who')}<div><h2>听力</h2><p class="lead">${lead(b, '篇')}</p></div><p class="side">累计 ${b.total}<br>该到 ${b.due}</p></header>${climb(b, 'listen')}${cells(b, 'listen')}</section><button class="btn primary wide" data-do="start" data-p="${n.id}">下一篇：${esc(n.name)}</button><a class="btn wide" href="#/home">回到今天</a></main>`;
}

/* ---------- 点了什么 ---------- */
const RATES = [1, 1.25, .75];
const DO = {
  start: (b) => { const p = pieces.find((x) => x.id === b.dataset.p), in_ = route().at === 'piece'; if (P) leave(); open(p); if (in_) { history.replaceState(null, '', '#/piece/' + p.id); draw(); } else { go('piece/' + p.id); piece(); } scrollTo(0, 0); if (P.step === 0) whole(); },
  stream: () => { go('piece/' + pieces[0]?.id); const st = C.states(pieces, events), xs = pieces.filter((p) => !st.get(p.id).skip && !st.get(p.id).blind); stream(xs[0] ? pieces[pieces.indexOf(xs[0]) - 1]?.id : undefined); },
  exit: () => { if (history.length > 1 && shownFrom) history.back(); else go('home', true); },
  step: (b) => { const n = +b.dataset.i; setStep(n); if (n === 1 || n === 3) whole(); }, toggle, skip, mark, again: () => whole(), finish,
  rew: () => { const i = C.lineAt(ls(), P.t), k = P.t - ls()[i].a > 1.2 ? i : Math.max(0, i - 1), t = ls()[k].a; P.t = t; if (A.active()) A.seek(t); paint(); },
  rate: () => { P.rate = RATES[(RATES.indexOf(P.rate) + 1) % RATES.length]; A.setRate(P.rate); $$('[data-do=rate]').forEach((x) => { x.textContent = P.rate + '×'; }); },
  chip: (b) => { const i = +b.dataset.i, set = P.step === 1 ? P.hard : P.still; set.has(i) ? set.delete(i) : set.add(i); b.classList.toggle('on', set.has(i)); b.setAttribute('aria-pressed', set.has(i)); keep(); footOnly(); },
  hear: (b) => hear(P.p.id, +b.dataset.i, +b.dataset.r, b), say: (b) => hear(b.dataset.p, +b.dataset.i, 1, b),
  got: (b) => { const i = +b.dataset.i, y = scrollY; P.got.has(i) ? P.got.delete(i) : P.got.add(i); keep(); piece(); scrollTo(0, y); },
  all: () => { const y = scrollY; P.all = !P.all; piece(); scrollTo(0, y); }, pull: (b) => { P.hard.add(+b.dataset.i); P.got.delete(+b.dataset.i); keep(); piece(); $(`.study[data-i="${b.dataset.i}"]`)?.scrollIntoView({ block: 'center' }); },
  relearn: () => { for (const i of P.still) { P.hard.add(i); P.got.delete(i); } for (const i of P.hard) if (!P.still.has(i)) P.got.add(i); setStep(2); },
  prev: () => move(-1), nexts: () => move(1), full: (b) => { halt(); P.full = !!b.dataset.v; P.at = 0; piece(); },
  rec: () => { if (!P.rec && !A.canRecord()) return toast('这个浏览器不能录音。用 Safari 或 Chrome 打开'); const w = busy; halt(); P.rec = !P.rec; S.write('rec', P.rec); piece(); if (w) shadow(); }, text: () => { P.text = !P.text; const k = busy; piece(); busy = k; paint(); }, only: () => { halt(); P.only = !P.only; P.at = 0; piece(); },
  why: (b) => { log('why', { p: b.dataset.p, w: b.dataset.w }); $('#toast').hidden = true; }, noinstall: () => { S.write('noinstall', true); draw(); },
  sync: async (b) => { b.disabled = true; b.textContent = '同步中…'; await sync(); draw(); toast(trouble || '同步好了'); }, unlink: () => { Y.leave(); trouble = ''; draw(); toast('断开了。这台设备上的记录还在'); },
};
let shownFrom = false; addEventListener('hashchange', () => { shownFrom = true; });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled && !(Date.now() < hold && b.closest('.foot'))) DO[b.dataset.do]?.(b); });
$('#app').addEventListener('pointerdown', (e) => { const s = e.target.closest('.seek'); if (!s || !P) return; const r = s.getBoundingClientRect(), t = Math.max(0, Math.min(.995, (e.clientX - r.left) / r.width)) * P.p.sec; P.t = t; if (A.active()) A.seek(t); paint(); });
document.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target, b = $('button', f), err = $('.err', f), token = f.token.value.trim(), repo = f.repo.value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, '');
  const bad = (t) => { err.textContent = t; err.hidden = false; b.disabled = false; b.textContent = '连接'; };
  if (!token) return bad('先把钥匙贴进来'); if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return bad('仓库写成 名字/仓库名，比如 martindoad-bit/jp-log');
  b.disabled = true; b.textContent = '连接中…'; err.hidden = true;
  try { await Y.check(token, repo); } catch (x) { return bad(x.message); }
  S.drop('sent'); S.write('token', token); S.write('repo', repo); await sync(); document.activeElement?.blur(); draw(); toast(trouble || '连上了，记录已经同步');
});

/* ---------- 开始 ---------- */
(async () => {
  try { const r = await fetch('./data/pieces.json'); pieces = (await r.json()).pieces || []; } catch { root.innerHTML = '<main><h1 class="h1">没有打开</h1><p>第一次要连着网打开，以后没网也能用。</p></main>'; }
  if (pieces.length) draw();
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  stock(); soon(200); setInterval(() => { if (!document.hidden) soon(100); }, 300000);
})();
