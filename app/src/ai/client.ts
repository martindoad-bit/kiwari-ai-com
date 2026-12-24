/** 跟在线服务说话：一问一答，15 秒没回就算了 */
export interface Msg { role: 'system' | 'user' | 'assistant'; content: string }
/** offline 没网；slow 太久没回；busy 问得太多；broken 别的毛病 */
export type AiWhy = 'offline' | 'slow' | 'busy' | 'broken';
export class AiError extends Error { constructor(public why: AiWhy) { super(why); } }

const URL_ = 'https://kiwari-ai-proxy.martindoad.workers.dev/chat/completions', WAIT = 15_000;
const CACHE = 'kiwari.ai', KEEP = 200;
type Kept = Record<string, { a: string; at: number }>;
const load = (): Kept => { try { const x = JSON.parse(localStorage.getItem(CACHE) ?? '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
const save = (k: string, a: string) => { try { const o = load(); o[k] = { a, at: Date.now() }; const ks = Object.keys(o); if (ks.length > KEEP) ks.sort((x, y) => o[x].at - o[y].at).slice(0, ks.length - KEEP).forEach((x) => delete o[x]); localStorage.setItem(CACHE, JSON.stringify(o)); } catch { /* 存不下就算了 */ } };
const hash = (s: string) => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 33) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const keyOf = (m: Msg[], json: boolean) => hash(JSON.stringify([m, json]));
/** 这一次的回答不能用，别留着 */
export const forget = (m: Msg[], json: boolean) => { try { const o = load(); delete o[keyOf(m, json)]; localStorage.setItem(CACHE, JSON.stringify(o)); } catch { /* 没存就算了 */ } };
/** 设置里「清空」时一起清掉 */
export const forgetAnswers = () => { try { localStorage.removeItem(CACHE); } catch { /* 没有就算了 */ } };

/** 发出去，拿回一段话。signal：关掉弹层时别等了 */
export async function chat(messages: Msg[], o: { signal?: AbortSignal; max?: number; json?: boolean } = {}): Promise<string> {
  const key = keyOf(messages, !!o.json), hit = load()[key];
  if (hit) return hit.a;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AiError('offline');
  const c = new AbortController(), stop = () => c.abort(); let late = false;
  const t = setTimeout(() => { late = true; c.abort(); }, WAIT);
  o.signal?.addEventListener('abort', stop);
  try {
    const r = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal, body: JSON.stringify({ model: 'deepseek-chat', temperature: 0.3, max_tokens: o.max ?? 500, messages, ...(o.json ? { response_format: { type: 'json_object' } } : {}) }) });
    if (r.status === 429 || r.status === 402) throw new AiError('busy');
    if (!r.ok) throw new AiError('broken');
    const a = String((await r.json())?.choices?.[0]?.message?.content ?? '').trim();
    if (!a) throw new AiError('broken');
    save(key, a);
    return a;
  } catch (e) {
    if (o.signal?.aborted) throw e;
    if (e instanceof AiError) throw e;
    throw new AiError(late ? 'slow' : e instanceof TypeError ? 'offline' : 'broken');
  } finally { clearTimeout(t); o.signal?.removeEventListener('abort', stop); }
}
