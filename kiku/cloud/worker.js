// 【系统：记录和同步】云上的那一份。没有登录：哪台设备打开都往这里传、从这里收，所以都一样。怎么放上去看 README.md
// 没有门，靠这几样挡着：只认自己的网页；只追加，不改不删；每条都核对；每次、每天、总共都有上限
import { DurableObject } from 'cloudflare:workers';
const SITE = 'https://kiwari-ai.com';
/** App 会记的几种。要加新的：先加在这里、放上去，再改 App，不然那一种传不上来。talk（对话句数）不收，它归 data/talk.json */
const KINDS = ['blind', 'done', 'skip', 'back', 'why', 'sec', 'read'];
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

/** 全部记录在这一个里面，一条一行。seq 是收到的先后，别的设备照它问「这个以后还有什么」，所以几台的钟不准也不要紧 */
export class Book extends DurableObject {
  #sql; #id; #hits = new Map(); #minute = 0;
  constructor(ctx, env) {
    super(ctx, env); this.#sql = ctx.storage.sql;
    this.#sql.exec(`CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, got INTEGER NOT NULL, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS came (src TEXT PRIMARY KEY, day INTEGER NOT NULL, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS book (id TEXT NOT NULL);`);
    // 这一份的号。删掉重新放过，号就变了，手机看到会从头对一遍，把手里的都传回来
    if (!this.#one('SELECT id FROM book')) this.#sql.exec('INSERT INTO book VALUES (?)', crypto.randomUUID().slice(0, 8));
    this.#id = this.#one('SELECT id FROM book').id;
  }
  #one(q, ...a) { return this.#sql.exec(q, ...a).toArray()[0]; }
  #busy(src) {
    const m = Math.floor(Date.now() / 60000); if (m !== this.#minute) { this.#minute = m; this.#hits.clear(); }
    const n = (this.#hits.get(src) || 0) + 1; this.#hits.set(src, n); return n > MAX.minute;
  }
  /** 收下没见过的，给回 after 以后的。频率超了给 null */
  sync(src, events, after, book) {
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
    return `{"events":[${rows.map((r) => r.body).join(',')}],"cursor":${rows.at(-1)?.seq ?? after},"more":${more},"book":"${this.#id}","full":${full}}`;
  }
  /** 全部，照发生的先后，一条一行 */
  log(src) {
    if (this.#busy(src)) return null;
    const rows = this.#sql.exec("SELECT body FROM events ORDER BY json_extract(body, '$.at'), id").toArray();
    return `{"count":${rows.length},"events":[\n${rows.map((r) => r.body).join(',\n')}\n]}`;
  }
}

/** 从哪儿来的。IPv6 一家人是一整段，只看前一半 */
const source = (req) => { const ip = req.headers.get('CF-Connecting-IP') || 'none'; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; };
/** 读到上限就停 */
async function read(req) {
  const d = new TextDecoder(); let n = 0, s = '';
  for await (const b of req.body || []) { if ((n += b.byteLength) > MAX.body) return null; s += d.decode(b, { stream: true }); }
  return s + d.decode();
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname, from = req.headers.get('Origin');
    const ours = from === SITE || (env.LOCAL === '1' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from || ''));
    const say = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin', ...(ours ? { 'Access-Control-Allow-Origin': from } : {}) } });
    const no = (status, error, why) => say(status, { error, why });
    if (from && !ours) return no(403, 'origin', `只认 ${SITE} 来的网页`);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: ours ? { 'Access-Control-Allow-Origin': from, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {} });
    const at = `${req.method} ${path}`;
    if (at === 'GET /') return say(200, { ok: true });
    if (at !== 'GET /log' && at !== 'POST /sync') return no(404, 'path', '只有 POST /sync 和 GET /log');
    if (at === 'POST /sync' && !ours) return no(403, 'origin', `只认 ${SITE} 来的网页`);
    try {
      const book = env.BOOK.get(env.BOOK.idFromName('all'), { locationHint: 'apac' }); let out;
      if (at === 'GET /log') out = await book.log(source(req));
      else {
        const s = await read(req); if (s === null) return no(413, 'big', `一次最多 ${MAX.body} 字节`);
        let j; try { j = JSON.parse(s); } catch { return no(400, 'json', '不是 JSON'); }
        const events = j?.events ?? [], after = j?.after ?? 0;
        if (!Array.isArray(events) || !Number.isSafeInteger(after) || after < 0) return no(400, 'shape', '要写成 {"events":[…],"after":0}');
        if (events.length > MAX.batch) return no(413, 'many', `一次最多 ${MAX.batch} 条`);
        // 坏的那条丢掉，别的照收
        out = await book.sync(source(req), events.filter((e) => good(e) && JSON.stringify(e).length <= MAX.one), after, typeof j?.book === 'string' ? j.book : '');
      }
      return out === null ? no(429, 'busy', `一分钟最多 ${MAX.minute} 次`) : say(200, out);
    } catch { return no(503, 'down', '云上出了问题，或者今天的免费额度用完了'); }
  },
};
