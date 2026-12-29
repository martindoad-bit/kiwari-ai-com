/** 跟云说话。从不抛错：不行就说为什么 */
import { me, setMe } from './me';
import { where } from './where';

/**
 * off 没有云；out 没登录或过期了；net 没网、太久没回、那边不通；
 * mail 邮箱写得不对；closed 这个邮箱收不了信（没在 Cloudflare 里验证过）；
 * code 验证码不对；late 验证码过期、作废了，再发一个；often 太勤了，过一会儿；
 * full 今天的份用完了；busy 那边正忙；big 太长；broken 那边没弄好
 */
export type Why = 'off' | 'out' | 'net' | 'mail' | 'closed' | 'code' | 'late' | 'often' | 'full' | 'busy' | 'big' | 'broken';
export type Done<T = object> = ({ ok: true } & T) | { ok: false; why: Why };
export type Got<T> = { ok: true; x: T } | { ok: false; why: Why; status: number; x: Record<string, unknown> };

const KNOWN: ReadonlySet<string> = new Set<Why>(['out', 'code', 'late', 'often', 'full', 'busy', 'big', 'closed']);
/** 信发不出去和邮箱写错，那边都叫 mail：看是谁的错（5xx 是那边的） */
const whyOf = (status: number, error: unknown): Why => (typeof error === 'string' && KNOWN.has(error) ? error as Why : error === 'mail' && status < 500 ? 'mail' : 'broken');

export async function call<T>(path: string, o: { method?: string; json?: unknown; body?: Blob; secs?: number; signal?: AbortSignal; /** 要带凭据的 */ mine?: boolean } = {}): Promise<Got<T>> {
  const home = where(), token = me().token, no = (why: Why, status = 0, x: Record<string, unknown> = {}): Got<T> => ({ ok: false, why, status, x });
  if (!home) return no('off');
  if (o.mine && !token) return no('out');
  const c = new AbortController(), stop = () => c.abort(), t = setTimeout(stop, (o.secs ?? 15) * 1000);
  if (o.signal?.aborted) stop(); else o.signal?.addEventListener('abort', stop);
  try {
    const r = await fetch(home + path, {
      method: o.method ?? 'POST', signal: c.signal, cache: 'no-store', credentials: 'omit',
      headers: { ...(o.mine ? { Authorization: `Bearer ${token}` } : {}), ...(o.json !== undefined ? { 'Content-Type': 'application/json' } : o.body ? { 'Content-Type': o.body.type || 'audio/mp4' } : {}) },
      body: o.json !== undefined ? JSON.stringify(o.json) : o.body,
    });
    const x = await r.json() as Record<string, unknown>;
    if (r.ok) return { ok: true, x: x as T };
    // 凭据没用了：退出来，邮箱留着。等回答的时候重新登录过的，不动它
    if (r.status === 401 && me().token === token) { const { token: _, ...rest } = me(); setMe({ ...rest, v: 0, mark: '' }); }
    return no(whyOf(r.status, x?.error), r.status, x ?? {});
  } catch { return no('net'); /* 没网、超时、地址上没有东西、回来的不是 JSON */ } finally { clearTimeout(t); o.signal?.removeEventListener('abort', stop); }
}
const done = (g: Got<unknown>): Done => (g.ok ? { ok: true } : { ok: false, why: g.why });

/** 全角的数字、空格、横线，手机上都打得出来 */
const plain = (s: string) => s.normalize('NFKC').replace(/[\s-]/g, '');
/** 往这个邮箱发一个 6 位验证码 */
export const login = async (email: string): Promise<Done> => done(await call('/login', { json: { email: email.normalize('NFKC').trim() }, secs: 25 }));
/** 验证码对了就登录上。follow 接着的话，它自己会马上对一次 */
export async function verify(email: string, code: string): Promise<Done> {
  const mail = email.normalize('NFKC').trim(), g = await call<{ token: string }>('/verify', { json: { email: mail, code: plain(code) } });
  if (g.ok) setMe({ token: g.x.token, email: mail, v: 0, mark: '' });
  return done(g);
}
/** 这台设备退出来：云上的、这台上的记录都留着。没网也退得了 */
export async function logout(): Promise<void> {
  const { email } = me(), bye = call('/logout', { mine: true });
  setMe({ email, v: 0, mark: '' });
  await bye;
}
/** 把云上的全删掉：记录、登录、次数。每台设备都退出来，各自手机里的不动。没删成就还登录着 */
export async function forget(): Promise<Done> {
  const g = await call('/forget', { mine: true });
  if (g.ok) setMe({ v: 0, mark: '' });
  return done(g);
}
