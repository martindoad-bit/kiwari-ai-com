/** 跟在线服务说话：一问一答。回答读不懂、断在半截、是空的，一律当没答上来，不留着 */
import type { Msg } from './prompts';

/** offline 没网；slow 太久没回；busy 问得太多，或者额度用完了；broken 没答上来 */
export type AiWhy = 'offline' | 'slow' | 'busy' | 'broken';
export class AiError extends Error { constructor(public why: AiWhy, /** 等了几秒 */ public secs = 0) { super(why); } }
export const whyOf = (e: unknown): AiError => (e instanceof AiError ? e : new AiError('broken'));

const URL_ = 'https://kiwari-ai-proxy.martindoad.workers.dev/chat/completions';
export interface Opts { /** 关掉弹层、离开页面时别等了 */ signal?: AbortSignal; /** 最多写多长。写不完的回答不要，所以给宽一点 */ max: number; temp?: number; /** 最多等几秒 */ wait?: number }

/** 发出去，用 read 读回来。read 返回 null 就是没答好 */
export async function ask<T>(messages: Msg[], read: (raw: string) => T | null, o: Opts): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AiError('offline');
  const secs = o.wait ?? 15, c = new AbortController(), stop = () => c.abort(), began = Date.now(); let late = false;
  const t = setTimeout(() => { late = true; c.abort(); }, secs * 1000);
  if (o.signal?.aborted) stop(); else o.signal?.addEventListener('abort', stop);
  try {
    for (let n = 0; ; n++) {
      const x = await once(messages, o, c.signal), got = x === null ? null : read(x);
      if (got !== null) return got;
      // 它偶尔会回一个空的、读不懂的：还早就自己再问一次，不用他点
      if (n || Date.now() - began > secs * 400) throw new AiError('broken');
    }
  } catch (e) {
    if (o.signal?.aborted || e instanceof AiError) throw e;
    throw late ? new AiError('slow', secs) : new AiError(e instanceof TypeError ? 'offline' : 'broken');
  } finally { clearTimeout(t); o.signal?.removeEventListener('abort', stop); }
}
async function once(messages: Msg[], o: Opts, signal: AbortSignal): Promise<string | null> {
  const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal, body: JSON.stringify({ model: 'deepseek-chat', temperature: o.temp ?? 0.3, max_tokens: o.max, response_format: { type: 'json_object' }, messages }) });
  if (r.status === 429 || r.status === 402 || r.status === 503) throw new AiError('busy');
  if (!r.ok) throw new AiError('broken');
  // 网页、半截的 JSON：当没答好
  const x = await r.json().catch((e: unknown) => { if (signal.aborted) throw e; return null; }) as { choices?: { message?: { content?: unknown }; finish_reason?: unknown }[] } | null;
  const one = x?.choices?.[0], text = one?.message?.content;
  // length：写到一半到头了；content_filter 这些：没写完
  if (typeof text !== 'string' || !text.trim() || (one?.finish_reason != null && one.finish_reason !== 'stop')) return null;
  return text;
}
