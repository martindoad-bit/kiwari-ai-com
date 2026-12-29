/**
 * 云：登录、同步、录音转文字。App 那一头在 ../src/cloud/，怎么部署看 部署.md，怎么试看 try/run.mjs。
 *
 *   POST /login   {email}          → {ok}             发一个 6 位验证码
 *   POST /verify  {email, code}    → {token}
 *   GET  /box?have=版本            → {v} 没变；{v, data} 有新的；{v: 0} 还没有
 *   PUT  /box     {base, data}     → {v}；撞上了 409 {v, data}，给的是云上那份
 *   POST /hear    一段录音         → {text, secs}      录音不存
 *   POST /logout                   → {ok}             只退这一台
 *   POST /forget                   → {ok}             这个人的东西全删，每台设备都退出来
 *
 * 不行的时候一律回 {error}：
 *   400 bad 发来的不对；mail 邮箱写得不对；code 验证码不对；late 验证码过期或作废了
 *   401 out 没登录，或者凭据过期了      403 closed 这个邮箱收不了信；origin 不认识的网页
 *   413 big 太大      429 often 太勤；full 今天的份用完了      502 mail 信发不出去（没设置好）；broken 没成      503 busy 那边正忙
 *
 * 日志只写哪个接口、什么错。邮箱、录音、转出来的字、地址，都不写。
 */
export interface Env {
  DB: D1Database; AI: Ai; EMAIL: SendEmail;
  ORIGINS: string; FROM: string; NAME: string;
  /** 每次部署换一个新的（deploy.mjs）。只用来算验证码和地址的散列：换了，没用掉的验证码作废，登录着的不受影响 */
  SECRET: string;
}

const MIN = 60, DAY = 86400;
/** 验证码活多久、错几次作废；登录管多久（用着就往后延）；一个人最多几台 */
const CODE = 10 * MIN, TRIES = 5, KEEP = 180 * DAY, DEVICES = 10;
/** 一份记录最大多少（D1 一行不超过 2 MB）；一段录音最大多少（一分钟不到的 WAV） */
const BOX = 1_600_000, SOUND = 1_500_000;
/** 转文字一天多少秒：一个人的，所有人的。所有人的定在免费额度（一天约 214 分钟）以内，用超了也不会扣钱 */
const HEAR_ONE = 60 * MIN, HEAR_ALL = 180 * MIN;

class No extends Error { constructor(public status: number, public error: string, public more: object = {}) { super(error); } }

/* ---------- 小工具 ---------- */
const enc = new TextEncoder(), sec = () => Math.floor(Date.now() / 1000);
const hex = (b: ArrayBuffer) => new Uint8Array(b).toHex();
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
/** 带钥匙的散列：6 位数、网络地址一共就那么多，不带钥匙的一个个试就能试出来 */
async function mac(env: Env, s: string) {
  if (!env.SECRET) throw new No(502, 'broken');
  return hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(env.SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(s)));
}
/** 邮箱的散列当名字用。不带 SECRET：那把钥匙会换，人不能跟着丢 */
const whoIs = (email: string) => sha(`kiwari-cloud ${email}`);
/** 读到上限就不读了：不能等它全传上来再嫌大 */
async function read(req: Request, max: number): Promise<Uint8Array<ArrayBuffer>> {
  if (Number(req.headers.get('content-length')) > max) throw new No(413, 'big');
  const parts: Uint8Array[] = []; let n = 0;
  if (req.body) for await (const p of req.body as ReadableStream<Uint8Array>) { n += p.byteLength; if (n > max) throw new No(413, 'big'); parts.push(p); }
  const out = new Uint8Array(n); let at = 0;
  for (const p of parts) { out.set(p, at); at += p.byteLength; }
  return out;
}
async function json(req: Request, max = 2000): Promise<Record<string, unknown>> {
  const b = await read(req, max);
  try { const x = JSON.parse(new TextDecoder().decode(b)); if (x && typeof x === 'object') return x; } catch { /* 下面一起报 */ }
  throw new No(400, 'bad');
}
function emailIn(x: Record<string, unknown>): string {
  const s = typeof x.email === 'string' ? x.email.trim().toLowerCase() : '';
  if (s.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s)) throw new No(400, 'mail');
  return s;
}
/** 从哪儿来的。IPv6 一家人有很多个，前一半一样就算同一处 */
function homeOf(req: Request): string {
  const ip = req.headers.get('cf-connecting-ip') ?? ''; if (!ip.includes(':')) return ip;
  const [a, b] = ip.split('::').map((s) => s.split(':').filter(Boolean));
  return [...a, ...(b ? Array(Math.max(0, 8 - a.length - b.length)).fill('0') : []), ...(b ?? [])].slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(':');
}

/* ---------- 限次数 ---------- */
interface Hit { /** 哪一样、谁 */ k: string; who?: string; add?: number; max: number; secs: number; /** 超了怎么说 */ error?: string }
const put = (env: Env, h: Hit, add: number, now: number) => { const n = Math.floor(now / h.secs); return env.DB.prepare('INSERT INTO hits (k, who, n, until) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (k) DO UPDATE SET n = n + ?3 RETURNING n').bind(`${h.k}:${h.secs}:${n}`, h.who ?? '', add, (n + 1) * h.secs); };
/** 几样都记一笔，有一样超了就不让过。返回的函数用来退回去（没用成的不算） */
async function count(env: Env, hits: Hit[], now: number): Promise<(some?: number) => Promise<unknown>> {
  const back = (some?: number) => env.DB.batch(hits.map((h) => put(env, h, some ?? -(h.add ?? 1), now)));
  const got = await env.DB.batch<{ n: number }>(hits.map((h) => put(env, h, h.add ?? 1, now)));
  const over = hits.find((h, i) => got[i].results[0].n > h.max);
  if (over) { if (over.error === 'full') await back(); throw new No(429, over.error ?? 'often'); }
  return back;
}

/* ---------- 登录 ---------- */
async function login(req: Request, env: Env) {
  const email = emailIn(await json(req)), who = await whoIs(email), now = sec(), home = await mac(env, `ip ${homeOf(req)}`);
  // 三台设备接着登录要够用。先看是从哪儿来的，一处一天的次数比一个邮箱的少：不能一处就把别人的邮箱问满
  const back1 = await count(env, [{ k: `login-ip:${home}`, max: 6, secs: 10 * MIN }, { k: `login-ip:${home}`, max: 10, secs: DAY }], now);
  const back2 = await count(env, [{ k: `login:${who}`, who, max: 5, secs: 10 * MIN }, { k: `login:${who}`, who, max: 12, secs: DAY }, { k: 'login-all', max: 100, secs: DAY, error: 'full' }], now);
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
  await env.DB.batch([
    ...['codes', 'keys', 'hits'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE until < ?`).bind(now)),
    env.DB.prepare('INSERT INTO codes (who, hash, until) VALUES (?1, ?2, ?3) ON CONFLICT (who) DO UPDATE SET hash = ?2, until = ?3, tries = 0').bind(who, await mac(env, `code ${who} ${code}`), now + CODE),
  ]);
  try {
    await env.EMAIL.send({ from: { email: env.FROM, name: env.NAME }, to: email, subject: `${env.NAME}登录验证码`, text: `验证码：${code}\n\n10 分钟内有效，只能用一次。不要告诉别人。\n不是你要登录的话，不用管这封信：没有验证码，别人登录不了。` });
  } catch (e) {
    await env.DB.prepare('DELETE FROM codes WHERE who = ?').bind(who).run();
    const why = String((e as { code?: unknown }).code ?? 'unknown');
    note('login', why);
    // 免费的计划只发得到账号里验证过的地址
    if (/^E_RECIPIENT/.test(why)) throw new No(403, 'closed');
    if (/LIMIT_EXCEEDED/.test(why)) throw new No(429, 'often');
    // 是这边没设置好，不算他的次数
    await back1(); await back2();
    throw new No(502, 'mail');
  }
  return { ok: true };
}
async function verify(req: Request, env: Env) {
  const x = await json(req), who = await whoIs(emailIn(x)), code = typeof x.code === 'string' ? x.code.trim() : '', now = sec();
  if (!/^\d{6}$/.test(code)) throw new No(400, 'code');
  await count(env, [{ k: `verify-ip:${await mac(env, `ip ${homeOf(req)}`)}`, max: 20, secs: 10 * MIN }], now);
  // 先记一次再比：同时猜一百个，也只有五个算数
  const was = await env.DB.prepare('UPDATE codes SET tries = tries + 1 WHERE who = ? AND until > ? AND tries < ? RETURNING hash, tries').bind(who, now, TRIES).first<{ hash: string; tries: number }>();
  if (!was) throw new No(400, 'late');
  const hash = await mac(env, `code ${who} ${code}`);
  if (hash !== was.hash) throw new No(400, was.tries < TRIES ? 'code' : 'late');
  // 删得掉的那一个才算：同一个验证码不能登两次
  if (!await env.DB.prepare('DELETE FROM codes WHERE who = ? AND hash = ? RETURNING who').bind(who, hash).first()) throw new No(400, 'late');
  const token = crypto.getRandomValues(new Uint8Array(32)).toHex();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO keys (hash, who, seen, until) VALUES (?, ?, ?, ?)').bind(await sha(token), who, now, now + KEEP),
    env.DB.prepare('DELETE FROM keys WHERE who = ?1 AND hash NOT IN (SELECT hash FROM keys WHERE who = ?1 ORDER BY seen DESC, until DESC LIMIT ?2)').bind(who, DEVICES),
  ]);
  return { token };
}
async function whose(req: Request, env: Env): Promise<{ who: string; hash: string }> {
  const token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') ?? '')?.[1]; if (!token) throw new No(401, 'out');
  const hash = await sha(token), now = sec();
  const k = await env.DB.prepare('SELECT who, seen FROM keys WHERE hash = ? AND until > ?').bind(hash, now).first<{ who: string; seen: number }>();
  if (!k) throw new No(401, 'out');
  // 用着就往后延，一天写一次
  if (now - k.seen > DAY) await env.DB.prepare('UPDATE keys SET seen = ?, until = ? WHERE hash = ?').bind(now, now + KEEP, hash).run();
  return { who: k.who, hash };
}

/* ---------- 记录 ---------- */
interface Box { v: number; data?: string }
const boxOf = async (env: Env, who: string): Promise<Box> => await env.DB.prepare('SELECT v, data FROM box WHERE who = ?').bind(who).first<Box>() ?? { v: 0 };
async function getBox(req: Request, env: Env): Promise<Box> {
  const { who } = await whose(req, env), have = Number(new URL(req.url).searchParams.get('have'));
  // 没变的不用再发一遍
  if (have > 0 && await env.DB.prepare('SELECT 1 FROM box WHERE who = ? AND v = ?').bind(who, have).first()) return { v: have };
  return boxOf(env, who);
}
async function putBox(req: Request, env: Env): Promise<Box> {
  const { who } = await whose(req, env), { base, data } = await json(req, BOX + 100), at = sec();
  if (typeof data !== 'string' || !data || !Number.isInteger(base)) throw new No(400, 'bad');
  await count(env, [{ k: `put:${who}`, who, max: 120, secs: 10 * MIN }], at);
  const done = base === 0
    ? await env.DB.prepare('INSERT INTO box (who, v, data, at) VALUES (?, 1, ?, ?) ON CONFLICT DO NOTHING RETURNING v').bind(who, data, at).first<Box>()
    : await env.DB.prepare('UPDATE box SET v = v + 1, data = ?, at = ? WHERE who = ? AND v = ? RETURNING v').bind(data, at, who, base as number).first<Box>();
  if (done) return { v: done.v };
  throw new No(409, 'old', await boxOf(env, who));
}

/* ---------- 录音转文字 ---------- */
/** 没人说话的时候，它会自己编这几句（学的是视频字幕）。日常说话里没有，去掉 */
const MADE_UP = /^(最後まで)?ご(視聴|清聴)(いただき)?、?(誠に)?ありがとうございま(した|す)[。.!！]*$|チャンネル登録/;
async function hear(req: Request, env: Env) {
  const { who } = await whose(req, env), type = req.headers.get('content-type') ?? '', now = sec();
  if (!/^(audio|video)\//.test(type)) throw new No(400, 'bad');
  const sound = await read(req, SOUND); if (sound.byteLength < 200) throw new No(400, 'bad');
  // 先照大小估几秒占上，转完了按真的改
  const guess = Math.max(1, Math.ceil(sound.byteLength / (/wav/.test(type) ? 32000 : 16000)));
  const back = await count(env, [{ k: `hear:${who}`, who, add: guess, max: HEAR_ONE, secs: DAY, error: 'full' }, { k: 'hear-all', add: guess, max: HEAR_ALL, secs: DAY, error: 'full' }], now);
  try {
    const x = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: sound.toBase64(), language: 'ja', task: 'transcribe', vad_filter: true, condition_on_previous_text: false });
    const secs = Math.ceil(x.transcription_info?.duration ?? guess), text = (x.text ?? '').trim();
    if (secs !== guess) await back(secs - guess);
    return { text: MADE_UP.test(text) ? '' : text, secs };
  } catch (e) {
    await back();
    const why = /\b(\d{4})\b/.exec(String((e as Error).message))?.[1] ?? (e as Error).name;
    note('hear', why);
    if (why === '3036') throw new No(429, 'full');
    throw ['3040', '3007', '3008'].includes(why) ? new No(503, 'busy') : new No(502, 'broken');
  }
}

/* ---------- 走 ---------- */
async function logout(req: Request, env: Env) { await env.DB.prepare('DELETE FROM keys WHERE hash = ?').bind((await whose(req, env)).hash).run(); return { ok: true }; }
async function forget(req: Request, env: Env) { const { who } = await whose(req, env); await env.DB.batch(['box', 'codes', 'keys', 'hits'].map((t) => env.DB.prepare(`DELETE FROM ${t} WHERE who = ?`).bind(who))); return { ok: true }; }

const DOORS: Record<string, (req: Request, env: Env) => Promise<object>> = { 'POST /login': login, 'POST /verify': verify, 'GET /box': getBox, 'PUT /box': putBox, 'POST /hear': hear, 'POST /logout': logout, 'POST /forget': forget };
/** 日志只有这一处写 */
const note = (at: string, why: string) => console.error(JSON.stringify({ at, why }));
/** 直接在浏览器里打开：看它活着没有，还差什么 */
async function hello(env: Env): Promise<Response> {
  const miss = [!env.SECRET && '没有 SECRET', !env.FROM && '没有写 FROM', !await env.DB.prepare('SELECT 1 FROM box LIMIT 1').all().then(() => true, () => false) && '表还没建好'].filter(Boolean);
  return new Response(miss.length ? `还差：${miss.join('、')}` : '云开着', { status: miss.length ? 500 : 200, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const path = new URL(req.url).pathname, from = req.headers.get('origin') ?? '';
    if (path === '/' && req.method === 'GET') return hello(env);
    const known = env.ORIGINS.split(',').map((s) => s.trim()).includes(from) && from !== '';
    const headers: Record<string, string> = { 'Cache-Control': 'no-store', Vary: 'Origin', ...(known ? { 'Access-Control-Allow-Origin': from } : {}) };
    const say = (status: number, x: object) => Response.json(x, { status, headers });
    if (!known) return say(403, { error: 'origin' });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'GET, PUT, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' } });
    const door = DOORS[`${req.method} ${path}`]; if (!door) return say(404, { error: 'bad' });
    try { return say(200, await door(req, env)); } catch (e) {
      if (e instanceof No) return say(e.status, { error: e.error, ...e.more });
      // 库满了、当天的额度用完了也走这里。只写名字，不写内容：报错里可能带着发来的东西
      note(path, (e as Error).name);
      return say(502, { error: 'broken' });
    }
  },
} satisfies ExportedHandler<Env>;
