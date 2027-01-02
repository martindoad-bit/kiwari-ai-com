// 【系统：记录和同步】登录后由服务端选择记录本，001 永远沿用原来的 all。
import { DurableObject } from 'cloudflare:workers';
import { Talk } from './talk.js';
const SITE = 'https://kiwari-ai.com';
/** App 会记的几种。要加新的：先加在这里、放上去，再改 App，不然那一种传不上来。talk（对话句数）不从手机收：说了几句，是云上自己数、自己记的（talk.js） */
const KINDS = ['blind', 'done', 'skip', 'back', 'why', 'sec', 'read', 'goal', 'word', 'gram', 'slip', 'gone', 'quiz'];
/** 一次：最多几条、多大；一条多大；一共多少条（再多手机存不下，照他练的量够大半年）；一次给回多少条。同一个来源：一分钟几次、一天新加几条 */
const MAX = { batch: 500, body: 1_000_000, one: 2000, all: 20_000, page: 1000, minute: 60, day: 2000 };

const text = (n) => (s) => typeof s === 'string' && s.length <= n;
const nums = (a) => Array.isArray(a) && a.length <= 200 && a.every((n) => Number.isInteger(n) && n >= 0 && n < 1000);
/** 认得的字段，写了就要写对。不认得的照收：以后 App 多记一样，不用回来改 */
const FIELDS = {
  p: (s) => typeof s === 'string' && /^[\w-]{1,40}$/.test(s), n: (n) => Number.isFinite(n) && n >= 0 && n <= 86400, w: text(100), hard: nums, still: nums,
  miss: (o) => o && typeof o === 'object' && !Array.isArray(o) && Object.entries(o).every(([i, a]) => /^\d{1,3}$/.test(i) && Array.isArray(a) && a.every(text(60))),
};
const isDay = (d) => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
const good = (e) => e !== null && typeof e === 'object' && typeof e.id === 'string' && /^[\w.-]{1,64}$/.test(e.id) && KINDS.includes(e.k) && isDay(e.day)
  && Number.isFinite(e.at) && e.at > 0 && e.at < 4102444800000 && Object.entries(FIELDS).every(([k, ok]) => e[k] === undefined || ok(e[k]));

/** 一个账号一本，一条一行。seq 是收到的先后，别的设备照它问「这个以后还有什么」，所以几台的钟不准也不要紧 */
export class Book extends DurableObject {
  #sql; #id; #hits = new Map(); #minute = 0; #talk;
  constructor(ctx, env) {
    super(ctx, env); this.#sql = ctx.storage.sql;
    this.#sql.exec(`CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, got INTEGER NOT NULL, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS came (src TEXT PRIMARY KEY, day INTEGER NOT NULL, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS book (id TEXT NOT NULL);`);
    // 这一份的号。删掉重新放过，号就变了，手机看到会从头对一遍，把手里的都传回来
    if (!this.#one('SELECT id FROM book')) this.#sql.exec('INSERT INTO book VALUES (?)', crypto.randomUUID().slice(0, 8));
    this.#id = this.#one('SELECT id FROM book').id;
    this.#talk = new Talk(ctx, env, (e) => { if ((this.#one('SELECT MAX(seq) AS n FROM events').n || 0) < MAX.all) this.#sql.exec('INSERT OR IGNORE INTO events (id, got, body) VALUES (?, ?, ?)', e.id, Date.now(), JSON.stringify(e)); });
  }
  #one(q, ...a) { return this.#sql.exec(q, ...a).toArray()[0]; }
  #busy(src, limit = MAX.minute) {
    const m = Math.floor(Date.now() / 60000); if (m !== this.#minute) { this.#minute = m; this.#hits.clear(); }
    const n = (this.#hits.get(src) || 0) + 1; this.#hits.set(src, n); return n > limit;
  }
  // 共用独立的登录限额，按 IP 限制，一分钟最多 10 次，不占学习同步次数。
  allowLogin(src) { return !this.#busy(src, 10); }
  /** 收下没见过的，给回 after 以后的。频率超了给 null */
  sync(src, events, after, book, user) {
    if (this.#busy(src)) return null;
    const today = Math.floor(Date.now() / 86400000), last = this.#one('SELECT MAX(seq) AS n FROM events').n || 0, came = this.#one('SELECT n FROM came WHERE src = ? AND day = ?', src, today)?.n || 0;
    const room = Math.min(MAX.all - last, MAX.day - came); let n = 0, full = false;
    this.ctx.storage.transactionSync(() => {
      for (const e of events) {
        if (this.#one('SELECT 1 AS n FROM events WHERE id = ?', e.id)) continue;
        if (n >= room) { full = true; break; }
        this.#sql.exec('INSERT INTO events (id, got, body) VALUES (?, ?, ?)', e.id, Date.now(), JSON.stringify(e)); n++;
      }
      if (n) { this.#sql.exec('DELETE FROM came WHERE day < ?', today); this.#sql.exec('INSERT INTO came VALUES (?1, ?2, ?3) ON CONFLICT (src) DO UPDATE SET n = n + ?3', src, today, n); }
    });
    if ((book && book !== this.#id) || after > last + n) after = 0;
    const rows = this.#sql.exec('SELECT seq, body FROM events WHERE seq > ? ORDER BY seq LIMIT ?', after, MAX.page + 1).toArray(), more = rows.length > MAX.page; if (more) rows.pop();
    return `{"user":${JSON.stringify(user)},"events":[${rows.map((r) => r.body).join(',')}],"cursor":${rows.at(-1)?.seq ?? after},"more":${more},"book":"${this.#id}","full":${full}}`;
  }
  /** 全部，照发生的先后，一条一行 */
  log(src) {
    if (this.#busy(src)) return null;
    const rows = this.#sql.exec("SELECT body FROM events ORDER BY json_extract(body, '$.at'), id").toArray();
    return `{"count":${rows.length},"events":[\n${rows.map((r) => r.body).join(',\n')}\n]}`;
  }
  /** 对话：打开、说一句、看设置、改设置。say 回的是一条流 */
  async fetch(req) {
    const t = this.#talk; if (req.url.endsWith('/hear')) return t.hear(await req.arrayBuffer()); const j = await req.json();
    return j.do === 'say' ? t.say(j) : Response.json(await (j.do === 'settings' ? t.settings(j) : j.do === 'change' ? t.change(j) : t.open(j)));
  }
  /** 好一会儿没说话了：收一场，写一句聊了什么 */
  alarm() { return this.#talk.close('', true); }
  // 大家一共花了多少，记在单独的一本（talk-purse）里
  #purse() { this.#sql.exec('CREATE TABLE IF NOT EXISTS purse (day TEXT PRIMARY KEY, yuan REAL NOT NULL)'); return new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); }
  spent() { return this.#one('SELECT yuan FROM purse WHERE day = ?', this.#purse())?.yuan || 0; }
  /** 大家今天一共说了几秒：还放得下就记上，放不下给 false */
  listen(n, max) { this.#sql.exec('CREATE TABLE IF NOT EXISTS ears (day TEXT PRIMARY KEY, secs INTEGER NOT NULL)'); const d = this.#purse(), was = this.#one('SELECT secs FROM ears WHERE day = ?', d)?.secs || 0; if (was + n > max) return false; this.#sql.exec('INSERT INTO ears VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET secs = secs + ?2', d, n); return true; }
  spend(y) { this.#sql.exec('INSERT INTO purse VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET yuan = yuan + ?2', this.#purse(), y); }
}

/** 从哪儿来的。IPv6 一家人是一整段，只看前一半 */
const source = (req) => { const ip = req.headers.get('CF-Connecting-IP') || 'none'; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; };
/** 读到上限就停 */
async function read(req, limit = MAX.body) {
  const d = new TextDecoder(); let n = 0, s = '';
  for await (const b of req.body || []) { if ((n += b.byteLength) > limit) return null; s += d.decode(b, { stream: true }); }
  return s + d.decode();
}
const bytes = (s) => new TextEncoder().encode(s);
const equal = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === 64 && b.length === 64 &&
  /^[a-f0-9]+$/.test(a) && crypto.subtle.timingSafeEqual(bytes(a), bytes(b));
const validUser = (u) => typeof u === 'string' && /^bobodao00[1-5]$/.test(u);
async function verify(user, password, entry) {
  if (!entry || typeof password !== 'string' || !password || password.length > 128) return false;
  const key = await crypto.subtle.importKey('raw', bytes(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes(user + ':' + entry.salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
  return equal(Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join(''), entry.hash);
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname, from = req.headers.get('Origin');
    const ours = from === SITE || (env.LOCAL === '1' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from || ''));
    const say = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin', ...(ours ? { 'Access-Control-Allow-Origin': from } : {}) } });
    const no = (status, error, why) => say(status, { error, why });
    if (from && !ours) return no(403, 'origin', `只认 ${SITE} 来的网页`);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: ours ? { 'Access-Control-Allow-Origin': from, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {} });
    const at = `${req.method} ${path}`;
    if (at === 'GET /') return say(200, { ok: true });
    if (!['POST /login', 'GET /log', 'POST /sync', 'POST /talk', 'POST /hear'].includes(at)) return no(404, 'path', '只有 POST /login、POST /sync、POST /talk、POST /hear 和 GET /log');
    if (at !== 'GET /log' && !ours) return no(403, 'origin', `只认 ${SITE} 来的网页`);
    try {
      const users = JSON.parse(env.KIKU_ACCOUNTS);
      const open = name => env.BOOK.get(env.BOOK.idFromName(name), { locationHint: 'apac' });
      const denied = () => no(401, 'auth', '请重新登录');
      if (at === 'POST /login') {
        if (!await open('login-limits').allowLogin(source(req))) return no(429, 'busy', '请稍后再试');
        const raw = await read(req, 1024);
        if (!raw) return denied();
        let data; try { data = JSON.parse(raw); } catch { return denied(); }
        const user = data?.user;
        if (!validUser(user) || !await verify(user, data.password, users[user])) return denied();
        return say(200, { user, token: users[user].token });
      }
      const auth = /^Bearer (bobodao00[1-5])\.([a-f0-9]{64})$/.exec(req.headers.get('Authorization') || '');
      if (!auth || !equal(auth[2], users[auth[1]]?.token)) return denied();
      const book = open(auth[1] === 'bobodao001' ? 'all' : auth[1]), pass = (r) => { const h = new Headers(say(200, '').headers); h.set('Content-Type', r.headers.get('Content-Type') || 'application/json'); return new Response(r.body, { status: r.status, headers: h }); }; let out;
      if (at === 'GET /log') out = await book.log(source(req));
      else if (at === 'POST /talk') {
        const s = await read(req, 20_000); let j; try { j = JSON.parse(s); } catch { return no(400, 'json', '不是 JSON'); } if (!j || typeof j !== 'object') return no(400, 'shape', '要写成 {"do":"say",…}');
        // 哪一天照手机说的，差得太远就照东京的
        const now = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), day = isDay(j.day) && Math.abs(Date.parse(j.day) - Date.parse(now)) < 3 * 86400000 ? j.day : now;
        return pass(await book.fetch('https://book/talk', { method: 'POST', body: JSON.stringify({ ...j, day }) }));
      } else if (at === 'POST /hear') {
        if (+(req.headers.get('Content-Length') || 0) > MAX.body) return no(413, 'big', '录得太长'); return pass(await book.fetch('https://book/hear', { method: 'POST', body: await req.arrayBuffer() }));
      }
      else {
        const s = await read(req); if (s === null) return no(413, 'big', `一次最多 ${MAX.body} 字节`);
        let j; try { j = JSON.parse(s); } catch { return no(400, 'json', '不是 JSON'); }
        const events = j?.events ?? [], after = j?.after ?? 0;
        if (!Array.isArray(events) || !Number.isSafeInteger(after) || after < 0) return no(400, 'shape', '要写成 {"events":[…],"after":0}');
        if (events.length > MAX.batch) return no(413, 'many', `一次最多 ${MAX.batch} 条`);
        // 坏的那条丢掉，别的照收
        out = await book.sync(source(req), events.filter((e) => good(e) && JSON.stringify(e).length <= MAX.one), after, typeof j?.book === 'string' ? j.book : '', auth[1]);
      }
      return out === null ? no(429, 'busy', `一分钟最多 ${MAX.minute} 次`) : say(200, out);
    } catch { return no(503, 'down', '云上出了问题，或者今天的免费额度用完了'); }
  },
};
