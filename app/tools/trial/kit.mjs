// 【系统：试用】一个人、一部手机：开、看、按、走、回来，边用边把屏幕上的变化记成时间线。
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), APP = path.resolve(HERE, '../..');
export const ROOT = path.resolve(APP, '..');
const QUIZ = JSON.parse(fs.readFileSync(path.join(HERE, '../grade/quiz.json'), 'utf8')), EYES = fs.readFileSync(path.join(HERE, 'eyes.js'), 'utf8'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const MIN = 60, HOUR = 3600, DAY = 86400;

/* ---------- 浏览器从哪来 ---------- */
export function findPlaywright() {
  const env = process.env.PLAYWRIGHT, tried = [...(env ? [env, path.join(env, 'node_modules')] : []), path.join(APP, 'node_modules'), path.join(ROOT, 'node_modules'), '/opt/npm-tools/node_modules'];
  for (const dir of tried) for (const name of ['playwright', 'playwright-core']) {
    // PLAYWRIGHT 可以写到包里面，也可以写到装它的 node_modules
    for (const at of [path.join(dir, name), ...(path.basename(dir) === name ? [dir] : [])]) if (fs.existsSync(path.join(at, 'package.json'))) return createRequire(path.join(at, 'package.json'))(at).chromium;
  }
  throw new Error(`没找到 playwright。找过：\n${tried.map((x) => `  ${x}`).join('\n')}\n装在项目外面就行，不要加进 package.json：\n  mkdir -p ~/pw && cd ~/pw && npm init -y && npm i playwright && npx playwright install chromium\n  PLAYWRIGHT=~/pw/node_modules node tools/trial/run.mjs`);
}

/* ---------- 把成品起成网站 ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
export async function serve(dir) {
  // 出包目录里没有录音、图、内容的，用仓库里的
  const homes = [dir, ROOT, path.join(APP, 'site')], state = { down: false };
  if (!homes.some((h) => fs.existsSync(path.join(h, 'audio')))) console.log('！没找到录音（audio/）：下面看到的「没放出来」是这个原因，不是产品的毛病');
  if (!fs.existsSync(path.join(dir, 'sw.js'))) console.log('！这个目录里没有 sw.js：没网的时候关掉再开，一定是空白，不是产品的毛病。要试这个，得用正式出的包');
  const find = (p) => { const at = state.dir ?? dir, rel = p === '/' ? 'index.html' : p.slice(1), own = path.join(at, rel), borrow = /^\/(audio|art|content)\//.test(p); return (borrow ? [at, ...homes.slice(1)].map((h) => path.join(h, rel)) : [own]).find((f) => fs.existsSync(f) && fs.statSync(f).isFile()); };
  const server = http.createServer((req, res) => {
    if (state.down) { req.socket.destroy(); return; }
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { p = '/..'; }
    const f = p.split('/').includes('..') ? undefined : find(p); if (!f) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end(); return; }
    const all = fs.readFileSync(f), head = { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=0', 'Accept-Ranges': 'bytes' }, m = /^bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
    if (m && Number(m[1]) < all.length) { const a = Number(m[1]), b = m[2] ? Math.min(Number(m[2]), all.length - 1) : all.length - 1; res.writeHead(206, { ...head, 'Content-Range': `bytes ${a}-${b}/${all.length}`, 'Content-Length': b - a + 1 }); res.end(all.subarray(a, b + 1)); return; }
    res.writeHead(200, { ...head, 'Content-Length': all.length }); res.end(all);
  });
  await new Promise((ok, no) => { server.once('error', no); server.listen(0, '127.0.0.1', ok); });
  return { url: `http://127.0.0.1:${server.address().port}/`, state, close: () => { server.closeAllConnections?.(); server.close(); } };
}

/* ---------- 产品说的话 ---------- */
/** 产品在替他下判断、劝他的话：每出现一次，把「到这时他做过什么」记在旁边。凭什么这么说，由看时间线的人判。btn：只算按钮 ／ text：不算按钮（「听懂了」是按钮的时候，是他在说） */
const CLAIMS = [
  { re: /提高难度|降低难度/, on: 'btn' }, { re: /试 ?\d+ ?个新句子/ },
  { re: /听懂了|说出来了|认识了|都答对|听懂的|没听懂的|没说出来的|不认识的|需要再练|练熟/, on: 'text' },
  { re: /^答对了|没答对|已加入复习/, on: 'text' }, { re: /已掌握/ }, { re: /复习完成|^今天要复习 /, on: 'text' }, { re: /^(昨天|前天|前几天|前一阵)/ },
];
const claimIn = (l) => CLAIMS.some((c) => (c.on === 'btn' ? l.btn : c.on === 'text' ? !l.btn : true) && c.re.test(l.t));
const cut = (s, n = 46) => { const a = [...s]; return a.length > n ? `${a.slice(0, n).join('')}…` : s; };
const show = (l) => (l.btn ? `${l.green ? '绿' : ''}【${l.icon ? '图标 ' : ''}${cut(l.t)}${l.on ? ' ✓' : ''}${l.off ? '（按不了）' : ''}】` : cut(l.t));
const same = (s) => s.normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '');

/* ---------- 一个人 ---------- */
export class Person {
  constructor({ browser, url, name, out, server, secs, sharp = 1 }) {
    Object.assign(this, { browser, url, name, out, server, secs, sharp }); fs.mkdirSync(out, { recursive: true });
    this.log = []; this.errors = new Map(); this.claims = new Map(); this.shots = 0; this.taps = 0; this.lost = 0; this.inClip = 0; this.inPage = 0; this.answers = [];
    /** 他的钟比真的快几秒 */
    this.shift = 0; this.t0 = 0; this.last = null; this.wait1 = null; this.clip = ''; this.still = 0; this.quietAt = 0; this.net = true;
    this.lines = new Map(); this.tracks = new Map(); this.asks = new Map(); this.facts = new Map(); this.heard = ''; this.tally = []; this.again = false; this.trail = Promise.resolve();
  }
  now() { return Math.round((Date.now() - this.t0) / 1000); }
  put(text, at = this.now()) { const row = `${String(at).padStart(4)}秒  ${text}`; this.log.push({ row, at: this.epoch * 1e6 + at }); }
  /** 他心里想的、手上做的，写进时间线 */
  think(text) { this.put(`（${text}）`); }

  /* ----- 开、关 ----- */
  async start() {
    this.epoch = 0;
    this.ctx = await this.browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: this.sharp, isMobile: true, hasTouch: true, locale: 'zh-CN', timezoneId: 'Asia/Tokyo' });
    // 起点那十句打在程序里，网页上读不到：从源码里拿，不然听懂了的人没法答
    for (const q of QUIZ) this.lines.set(q.hear.recording, { ja: q.hear.ja, zh: q.hear.zh, q: [], right: q.opts.find((o) => o.right)?.zh });
    // 页面自己读到的内容，顺手记下来：老实答题的人靠它知道刚才那句录音在说什么
    this.ctx.on('response', (r) => { if (/\/content\/[^/]+\.json/.test(r.url()) && r.ok()) void r.json().then((x) => this.learnFrom(x), () => {}); });
  }
  learnFrom(x) {
    if (!x || typeof x !== 'object') return;
    this.gather(x);
    for (const a of x.asks ?? []) { this.asks.set(a.id, a.intent); for (const v of a.variants ?? []) if (v.recording) this.lines.set(v.recording, { ja: v.ja, zh: v.zh, q: [a.id], yes: v.yes, reply: v.reply?.ja }); for (const r of [...a.replies ?? [], ...(a.variants ?? []).map((v) => v.reply)]) if (r?.recording && !this.lines.has(r.recording)) this.lines.set(r.recording, { ja: r.ja, zh: r.zh, q: [] }); }
    for (const c of x.clips ?? (Array.isArray(x.lines) ? [x] : [])) { if (!Array.isArray(c.lines ?? [])) continue; for (const l of c.lines ?? []) if (l.recording) { const old = this.lines.get(l.recording); this.lines.set(l.recording, { ja: l.ja, zh: l.zh, ...old, q: [...new Set([...(old?.q ?? []), ...[l.q ?? []].flat()])], me: l.isMe }); } if (c.track) this.tracks.set(c.track.path, c); }
  }
  /** 内容里凡是「一句日文配一句中文」的都记下：单词、句子那些题靠它答 */
  gather(x) {
    if (!x || typeof x !== 'object') return;
    if (typeof x.ja === 'string' && typeof x.zh === 'string') this.facts.set(`${x.ja}/${x.zh}`, { ja: x.ja, zh: x.zh, kana: x.kana ?? '', recording: x.recording ?? '' });
    for (const v of Object.values(x)) this.gather(v);
  }
  /** 打开。later：离上回关掉过了多久（秒）；word：时间线上写什么；at：直接打开哪一页（'#/review'）；first：页面读记录以前先跑的一段（猜一遍用） */
  async open({ later = 0, word, at = '', first } = {}) {
    if (later) { this.shift += later; this.epoch++; }
    const p = await this.ctx.newPage(); this.page = p; this.t0 = Date.now(); this.last = null; this.wait1 = null; this.sound = null; this.clip = ''; this.quietAt = 0; this.still = 0; this.changed = Date.now();
    p.on('pageerror', (e) => this.fault(`程序报错：${cut(e.message, 120)}`));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) this.fault(`控制台：${cut(m.text(), 120)}`); });
    p.on('response', (r) => { if (r.status() >= 400) this.fault(`读不到（${r.status()}）：${cut(decodeURIComponent(new URL(r.url()).pathname), 80)}`); });
    p.on('requestfailed', (r) => { const why = r.failure()?.errorText ?? ''; if (!/ABORTED/.test(why)) this.fault(`读不到（${why}）：${cut(decodeURIComponent(new URL(r.url()).pathname), 80)}`); });
    p.on('dialog', (d) => { this.put(`弹出：${d.message()}`); void d.accept().catch(() => {}); });
    if (this.shift) await p.addInitScript(`(() => { const D = Date, by = ${this.shift * 1000}; const F = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + by); } static now() { return D.now() + by; } }; globalThis.Date = F; })()`);
    if (first) await p.addInitScript(first);
    await p.addInitScript(EYES);
    this.put(word ? `——${word}，又打开——` : '——第一次打开——');
    await p.goto(this.url + at, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch((e) => this.fault(`打不开：${cut(e.message, 100)}`));
    this.watching = true; this.loop = this.watch(); await this.wait(2.5); await this.shot('打开');
  }
  /** 走了：回桌面、关掉。跟真的一样，先离开这一页，再关 */
  async leave(why = '走了，关掉') {
    await this.shot('走的时候'); this.kept = await this.record(); this.keptMem = await this.mem(); this.put(`按：${why}`); this.watching = false; await this.loop;
    await this.page.goto('about:blank').catch(() => {}); await this.page.close().catch(() => {}); this.page = null;
  }
  async online(on) { this.net = on; if (this.server) this.server.state.down = !on; await this.ctx.setOffline(!on); this.put(on ? '——网回来了——' : '——没网了——'); }
  async finish() {
    if (this.page) { await this.wait(1); await this.shot('最后'); this.kept = await this.record() ?? this.kept; this.keptMem = await this.mem() ?? this.keptMem; this.watching = false; await this.loop; }
    await this.ctx?.close().catch(() => {}); if (this.server) this.server.state.down = false;
  }
  fault(x) { const k = this.net || !/^读不到/.test(x) ? x : '没网的时候有东西读不到。这是当然的，要看的是屏幕上说清楚了没有'; if (!this.errors.has(k)) this.put(`！${k}`); this.errors.set(k, (this.errors.get(k) ?? 0) + 1); }

  /** 屏幕上的题面和刚放的那句，对上内容里哪一条；选项里跟那一条对得上的就是它。只有一个对得上才算 */
  face() { return same(this.last?.lines.filter((l) => !l.btn).map((l) => l.t).join('') ?? ''); }
  known(opts = []) {
    const face = this.face(), shown = opts.map(same), lines = new Set(this.last?.lines.filter((l) => !l.btn).map((l) => same(l.t)));
    return [...this.facts.values()].filter((e) => (e.recording && e.recording === this.heard) || [e.zh, e.ja, e.kana].map(same).some((t) => t && !shown.includes(t) && (lines.has(t) || (t.length > 1 && face.includes(t)))));
  }
  byFact(opts, stem) {
    const xs = opts.map(same), known = this.known(opts), hit = new Set(), heard = known.filter((e) => e.recording && e.recording === this.heard);
    // 听着的题，认刚放的那一句；看着的题，认屏幕上写着的
    for (const e of heard.length ? heard : known) xs.forEach((o, i) => { if ([e.zh, e.ja, e.kana].some((t) => same(t) === o)) hit.add(i); });
    // 挖空的：哪一块填进去，跟内容里那一句一样
    const gap = (this.last?.lines.map((l) => l.t).join('\n') ?? '').split('\n').find((t) => t.includes('＿＿'));
    if (gap) for (const e of this.facts.values()) xs.forEach((o, i) => { const full = gap.replace('＿＿', opts[i]).replace(/\s/g, ''); if (same(full) === same(e.ja) || same(full) === same(e.kana)) hit.add(i); });
    return hit.size === 1 ? [...hit][0] : -1;
  }
  /** 眼前的拼句题：{ tiles 下面那几块 }。没有是 null */
  build() { return this.eyes('build'); }
  /** 拼：'懂' 照内容里那一句拼；拼不出、'乱'：前两三块随便放上去。拼完按对答案 */
  async assemble(how) {
    const b = await this.build(); if (!b) return false;
    let order = null;
    if (how === '懂') for (const e of this.known()) {
      const tiles = b.tiles.map(same), go = (left, used) => { if (!left) return used; for (let i = 0; i < tiles.length; i++) if (tiles[i] && !used.includes(i) && left.startsWith(tiles[i])) { const r = go(left.slice(tiles[i].length), [...used, i]); if (r) return r; } return null; };
      order = go(same(e.ja), []); if (order?.length > 1) break; order = null;
    }
    this.think(`拼句：${b.tiles.join('／')}。${order ? '会拼' : '拼不出，随便放两块'}`);
    for (const i of order ?? [0, 1]) await this.tap({ sel: `.qz-pool .qz-tile:nth-child(${i + 1})`, say: b.tiles[i] });
    await this.wait(0.5); await this.tap(/^对答案$/) || await this.tap('不知道'); await this.wait(0.8); return true;
  }
  text() { return this.eyes('text'); }
  store() { return this.eyes('store'); }
  /** 单词、句子的记录：自己一个键，外面包着一层 */
  async mem() { return (await this.store())?.['kiwari.mem']?.got; }

  /* ----- 看 ----- */
  async eyes(name, arg) { for (let i = 0; i < 3 && this.page; i++) { try { return await this.page.evaluate(([n, a]) => window.__eyes?.[n](a) ?? null, [name, arg]); } catch { await sleep(150); } } return null; }
  record() { return this.eyes('record'); }
  async watch() { while (this.watching) { const s = await this.eyes('look'); if (s && this.watching) await this.note(s).catch((e) => this.put(`！试用脚本自己出错：${e.message}`)); await sleep(350); } }
  /** 比上一眼多了什么、少了什么。同样的字连着看见两眼才记，一闪就过的不记 */
  async note(s) {
    this.hear(s.sound);
    const key = JSON.stringify([s.hash, s.lines.map(show)]);
    if (this.wait1?.key !== key) { this.wait1 = { key, at: this.now() }; return; }
    if (this.last?.key === key) {
      // 没声、没变、他也没按：半分钟说一次
      const idle = Math.round((Date.now() - Math.max(this.changed, this.quietAt || 0)) / 1000); if (!this.sound && idle >= 30 * (this.still + 1)) { this.still++; this.put(`…… ${idle} 秒没有声音，屏幕也没变`); }
      return;
    }
    const at = this.wait1.at, old = this.last, was = new Set(old?.lines.map(show) ?? []), is = new Set(s.lines.map(show)), add = s.lines.filter((l) => !was.has(show(l))), gone = (old?.lines ?? []).filter((l) => !is.has(show(l)));
    this.last = { key, hash: s.hash, lines: s.lines }; this.changed = Date.now(); this.still = 0;
    const moved = old?.hash !== s.hash, uniq = (ls) => [...new Set(ls.map(show))].join('｜');
    // 一屏全写；以后只写新出来的。这一页上写过的按钮、小图标，再出来不写，绿的和它劝人的话除外
    if (moved) { this.met = new Set(); this.inPage = 0; }
    const fresh = add.filter((l) => !/^第 \d+ 句|^(听|收藏)：/.test(l.t) && (!this.met.has(l.t) || !l.btn || (l.green && !l.icon) || claimIn(l))); for (const l of s.lines) this.met.add(l.t);
    const left = gone.filter((l) => !l.btn), few = [...new Set(left.map(show))];
    if (moved) this.put(`${s.hash}  屏幕上：${uniq(s.lines.filter((l) => !/^第 \d+ 句|^(听|收藏)：/.test(l.t)))}`, at); else if (fresh.length) this.put(`＋${uniq(fresh)}`, at); else if (few.length) this.put(`－${few.slice(0, 3).join('｜')}${few.length > 3 ? `……${few.length} 样` : ''}`, at);
    // 判对判错那一行：答对的一秒多就翻过去了，只能在这里当场记
    for (const l of add) if (!l.btn && /^(没答对|答对了(，不太顺)?)$/.test(l.t)) this.tally.push({ where: s.hash, again: !!this.again, ok: l.t !== '没答对' });
    const said = add.filter(claimIn); if (said.length) await this.weigh([...new Set(said.map((l) => l.t))], at, s);
    if (moved && old) await this.shot(s.hash.replace(/^#\//, '') || '首页');
    if (this.big && moved) for (const x of await this.eyes('tight') ?? []) this.put(`挤：${x}`, at);
  }
  /** 产品下了判断、劝了他：到这时他做过什么 */
  async weigh(said, at, s) {
    const r = summary(await this.record(), await this.mem()), listening = s.hash.startsWith('#/play') && this.clip, none = listening && !this.inClip && !r.answers.length, did = (n) => (n ? `按过 ${n} 下` : '一下都没碰');
    this.put(`☞ 它说「${said.map((x) => cut(x, 30)).join('」「')}」。到这时：听过 ${r.heard.length} 段，按过没听懂 ${this.lost} 次，答过 ${r.answers.length} 题${r.answers.length ? `（对 ${r.answers.filter((a) => a.ok).length}）` : ''}；${listening ? `这一段（${this.clip}）里${did(this.inClip)}` : `这一页上${did(this.inPage)}`}`, at);
    for (const x of said) { const c = this.claims.get(x) ?? { n: 0, none: 0 }; c.n++; if (none) c.none++; this.claims.set(x, c); if (c.n <= 2) await this.shot(`它说${x}`); }
  }
  /** 听见什么。整段的一段记一次，单句的一句记一次 */
  hear(x) {
    const had = this.sound; if (!x) { if (had && !this.quietAt) this.quietAt = Date.now(); if (had && Date.now() - this.quietAt > 2500) { this.put('♪ 停了', Math.round((this.quietAt - this.t0) / 1000)); this.sound = null; } return; }
    this.quietAt = 0; this.heard = x.url; const c = this.tracks.get(x.url), slow = x.rate < 0.85 ? '，慢放' : '';
    this.ear = c ? { ...c.lines[Math.max(0, c.track.starts.findLastIndex((t) => t <= x.at + 0.05))] } : this.lines.get(x.url); if (c) this.ear = { ...this.lines.get(this.ear.recording), ...this.ear, q: [this.ear.q ?? []].flat() };
    // 同一段里往回跳了：把刚才的一句又放了一遍
    const k = `${x.url}${slow}`, back = had === k && c && x.at < this.pos - 1; this.pos = x.at; if (back) this.put(`♪ 倒回第 ${c.track.starts.findLastIndex((t) => t <= x.at + 0.05) + 1} 句`); if (had === k) return; this.sound = k;
    const id = c?.id ?? /([^/]+)\.mp3$/.exec(x.url)?.[1]; if (/^full\//.test(x.url) && id !== this.clip) { this.clip = id; this.inClip = 0; }
    this.put(/^full\//.test(x.url) ? `♪ 整段 ${id}${slow}` : `♪ 一句「${cut(this.lines.get(x.url)?.ja ?? id, 30)}」${slow}`);
  }
  async shot(name) { if (!this.page || this.shots >= 40) return; const f = `${String(++this.shots).padStart(2, '0')}-${this.now()}秒-${name.replace(/[^\p{L}\p{N}.]+/gu, '-').slice(0, 30)}.png`; await this.page.screenshot({ path: path.join(this.out, f) }).then(() => { const x = this.log.at(-1); if (x) x.row += `［图 ${f.slice(0, 2)}］`; }, () => {}); }

  /* ----- 动手 ----- */
  wait(secs) { return sleep(secs * 1000); }
  /** 看得见的字里有没有。re 是正则 */
  sees(re) { return !!this.last?.lines.some((l) => re.test(l.t)); }
  /** 等到看见，最多等这么多秒 */
  async until(re, secs) { const t = Date.now() + secs * 1000; while (Date.now() < t) { if (this.sees(re)) return true; await sleep(300); } return this.sees(re); }
  /** 按一下写着这几个字的。看不见就往下找。按不到的原样记下来，那也是发现 */
  async tap(want, { quiet } = {}) {
    const say = want.sel ? want.say ?? want.sel : want instanceof RegExp ? want.source.replace(/\(\?![^)]*\)|[\^$()\\]/g, '').replaceAll('|', '／') : want, arg = want instanceof RegExp ? { re: want.source } : want.sel ? { sel: want.sel } : { t: want };
    let x = await this.eyes('find', arg);
    if (x && (!x.view || x.covered) && !x.off) { await this.eyes('find', { ...arg, scroll: true }); this.think(`滑到「${cut(x.t, 20)}」`); await this.wait(0.6); x = await this.eyes('find', arg); }
    if (!x || !x.view || x.covered || x.off) { if (!quiet) this.put(`想按「${say}」，${!x ? '没找到' : x.off ? '按不了' : x.covered ? '被挡住了' : '滑不到'}`); return false; }
    this.taps++; this.inClip++; this.inPage++; if (x.t === '没听懂') this.lost++; this.changed = Date.now(); this.still = 0;
    this.put(`按：${cut(x.t, 30)}`); await this.page.touchscreen.tap(x.x, x.y); await this.wait(0.6); return true;
  }
  /** 眼前的选择题：{ opts 几个选项的字, stem 题面, turn 是不是换你说 }。没有是 null */
  quiz() { return this.eyes('quiz'); }
  /**
   * 答眼前这道题。how：'乱' 随便挑 ／ '懂' 真听懂了的人：照刚才那句录音，在内容里查出他在说什么，跟哪个选项对得上就选哪个；对不上就猜，时间线里写「猜的」；'错' 知道哪个对，偏不选它。
   * 没有题返回 null
   */
  async answer(how) {
    const q = await this.quiz(); if (!q) return null;
    const { opts } = q, i = how === '乱' ? -1 : this.rightOf(q), any = Math.floor(Math.random() * opts.length), pick = i < 0 ? any : how === '错' ? (i + 1) % opts.length : i;
    this.think(`有题${q.stem ? `「${cut(q.stem, 30)}」` : ''}，选项：${opts.map((o) => cut(o, 20)).join('／')}。${how === '乱' ? '乱点一个' : i < 0 ? '看不出，猜的' : how === '错' ? '故意选错' : '听懂了'}`);
    if (!await this.tap(opts[pick])) return null; await this.wait(0.5);
    this.answers.push({ how: how === '乱' ? '乱点' : i < 0 ? '猜的' : how === '错' ? '故意选错' : '听懂了', pick: opts[pick] }); return opts[pick];
  }
  rightOf({ opts, stem }) {
    const xs = opts.map(same), only = (f) => { const hit = xs.flatMap((o, i) => (f(o) ? [i] : [])); return hit.length === 1 ? hit[0] : -1; };
    // 给中文、选日语的（换你说、不出声）：哪一句的中文正写在屏幕上
    if (opts.length > 2 && opts.every((o) => /[\u3040-\u30ff]/.test(o))) { const seen = same(this.last?.lines.filter((l) => !l.btn).map((l) => l.t).join('') ?? ''), i = only((o) => [...this.lines.values()].some((l) => l.zh && same(l.ja) === o && same(l.zh).length > 1 && seen.includes(same(l.zh)))); if (i >= 0) return i; }
    const f = this.byFact(opts, stem); if (f >= 0) return f;
    const x = this.ear; if (!x) return -1;
    if (x.right) return only((o) => o === same(x.right));
    const intents = (x.q ?? []).map((q) => this.asks.get(q)).filter(Boolean).map(same), no = (s) => /不|没/.test(s), core = (s) => s.replace(/^(问你你?|告诉你)/, '');
    // 「你想要一个袋子，怎么回答？」：答「はい」等于「要」还是「不要」，跟他想的对一对。两个选项里有一个是はい，就是这种
    const yes = (o) => /はい|うん/.test(o); if (stem && x.yes && opts.length === 2 && opts.filter(yes).length === 1) return opts.findIndex((o) => yes(o) === (no(x.yes) === no(stem)));
    // 选项跟内容里写的差一点：「问你，你懂了吗」写成「问你懂了吗」，「打 #7119，问你急不急」只留后半句
    for (const f of [(o) => intents.some((i) => i.endsWith(o) || core(i) === core(o)), (o) => o === same(x.zh ?? '') || o === same(x.ja ?? ''), (o) => !!x.reply && o === same(x.reply), (o) => /\d/.test(o) && (same(x.zh ?? '').match(/\d+/g) ?? []).join() === (o.match(/\d+/g) ?? []).join(), (o) => o.length > 2 && same(x.zh ?? '').includes(o)]) { const i = only(f); if (i >= 0) return i; }
    return -1;
  }
}

/* ---------- 学习记录 ---------- */
export function summary(r, mem) {
  const cards = Object.entries(r?.cards ?? {}), items = Object.entries(mem?.items ?? {}), tried = items.flatMap(([k, m]) => (m.tries ?? []).map((t) => ({ k, ok: t.g > 1, kind: t.k, day: t.day })));
  return { heard: Object.entries(r?.clips ?? {}).filter(([, c]) => c.heard > 0).map(([id, c]) => (c.heard > 1 ? `${id}×${c.heard}` : id)), cards: cards.filter(([, c]) => !c.off).map(([k, c]) => `${k}（${{ lost: '没听懂', drill: '练过', keep: '收藏' }[c.from] ?? c.from}，第 ${c.step} 关）`), answers: [...cards.flatMap(([k, c]) => (c.tried ?? []).map((t) => ({ k, ok: t.ok, how: t.how, kind: t.kind, at: t.at, day: t.day }))), ...tried], learnt: items.length, known: Object.keys(r?.blooms ?? {}), stays: Object.entries(r?.stays ?? {}).map(([k, s]) => `${k} 停在 ${s.clip} 第 ${s.line + 1} 句`), level: { easy: '简单', hard: '稍难' }[r?.level] ?? '没拨过' };
}
/** 连着按同一个键、什么也没变的，合成一行 */
const folded = (rows) => { const out = []; for (const r of rows) { const t = r.replace(/^ *\d+秒 +/, ''), was = out.at(-1); if (was && was.t === t && t.startsWith('按：')) was.n++; else out.push({ r, t, n: 1 }); } return out.map((x) => (x.n > 1 ? `${x.r} ×${x.n}` : x.r)); };
export function report(p, who) {
  const r = summary(p.kept, p.keptMem), some = (xs, n = 12) => (xs.length ? `${xs.slice(0, n).join('、')}${xs.length > n ? `……共 ${xs.length}` : ''}` : '没有'), ok = r.answers.filter((a) => a.ok).length;
  return [
    `# ${p.name}：${who}`, '', '记号：＋多出来的字　－没了的字　【】能按的　♪ 听见的　☞ 产品下了判断、劝了他，旁边是到这时他做过什么　！报错', '',
    ...folded(p.log.map((x, i) => ({ ...x, i })).sort((a, b) => a.at - b.at || a.i - b.i).map((x) => x.row)), '',
    '## 它替他下过的判断', ...(p.claims.size ? [...p.claims].map(([x, c]) => `- 「${cut(x, 40)}」${c.n} 次${c.none ? `，其中 ${c.none} 次：这一段他一下都没碰，一题都没答过` : ''}`) : ['- 没有']), '',
    '## 走的时候存下的学习记录', ...(p.kept ? [`- 听过 ${r.heard.length} 段：${some(r.heard)}`, `- 单词、句子记着 ${r.learnt} 样`, `- 复习里 ${r.cards.length} 张：${some(r.cards, 8)}`, `- 答过 ${r.answers.length} 次，对 ${ok}：${some(r.answers.map((a) => `${a.k}${a.kind ? `·${a.kind}` : ''} ${a.ok ? '对' : '没对'}`), 16)}`, `- 已掌握：${some(r.known)}；停在：${some(r.stays, 4)}；难度：${r.level}`] : ['- 读不到']), `- 他一共按了 ${p.taps} 下，其中「没听懂」${p.lost} 下；答题 ${p.answers.length} 道（${some([...new Set(p.answers.map((a) => a.how))].map((h) => `${h} ${p.answers.filter((a) => a.how === h).length}`))}）`, '',
    '## 报错', ...(p.errors.size ? [...p.errors].map(([x, n]) => `- ${x}${n > 1 ? ` ×${n}` : ''}`) : ['- 没有']), '',
  ].join('\n');
}
