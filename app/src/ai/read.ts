/** 读 AI 的回答。读不懂、缺了要紧的，一律返回 null，外面就说「没答上来」，绝不猜一个结论。纯函数，测试在 read.test.ts */
import { fill, flat, readJa, tidy, type Ja, type Known } from './ja';

type Obj = Record<string, unknown>;
/** 回答里的那个 JSON。断在半截的读不出来 */
export function jsonIn(raw: string): Obj | null {
  const a = raw.indexOf('{'), b = raw.lastIndexOf('}'); if (a < 0 || b < a) return null;
  try { const x: unknown = JSON.parse(raw.slice(a, b + 1)); return x && typeof x === 'object' && !Array.isArray(x) ? x as Obj : null; } catch { return null; }
}
const str = (x: unknown) => (typeof x === 'string' ? tidy(x) : '');
const objs = (x: unknown): Obj[] | null => (Array.isArray(x) ? x.filter((o): o is Obj => !!o && typeof o === 'object') : null);
/** 列表本来就空，是「没有」；列表里有东西、可是一条都读不懂，是没答好 */
const all = <T>(x: unknown, f: (o: Obj) => T | null): T[] | null => { const xs = objs(x); if (!xs) return null; const out = xs.map(f).filter((v): v is NonNullable<typeof v> => v !== null); return out.length || !(x as unknown[]).length ? out : null; };
const HAN = /[\u4e00-\u9fff]/;

/** 一句日文，带中文意思 */
export interface Eg extends Ja { zh: string }
const eg = (o: Obj, known: Known = []): Eg | null => { const j = readJa(typeof o.ja === 'string' ? fill(tidy(o.ja), known) : o.ja); return j && { ...j, zh: str(o.zh) }; };

/* ---------- 问文桑 ---------- */
export interface Answer { /** 中文，里面夹着「日文」，读音还标着 */ text: string; /** 问的是外面看来的一句时，那一句的意思 */ zh?: string; egs: Eg[] }
/** known：问的那一句核对过的读音。它常常忘了标「袋」这种原句里就有的字 */
export function answerOf(raw: string, known: Known = []): Answer | null {
  const x = jsonIn(raw), text = str(x?.answer).replace(/「[^「」]*」/g, (q) => fill(q, known)).replace(/^\s*[-*]\s+/gm, '・').replace(/\n{2,}/g, '\n');
  if (!x || !HAN.test(text)) return null;
  const zh = str(x.zh), egs = (objs(x.examples) ?? []).map((o) => eg(o, known)).filter((e): e is Eg => !!e).slice(0, 3);
  return { text, ...(zh ? { zh } : {}), egs };
}

/* ---------- 日语怎么说 ---------- */
export const TO = ['staff', 'close', 'boss'] as const;
/** 对谁说：店员、医生、窗口 ／ 熟人 ／ 上司、客户 */
export type To = (typeof TO)[number];
export interface Way extends Ja { to: To | null; when: string }
export interface Ways { ways: Way[]; /** 要留意的一句 */ note: string }
export function waysOf(raw: string): Ways | null {
  const x = jsonIn(raw), note = str(x?.note), seen = new Set<string>();
  const ways = all(x?.ways, (o): Way | null => { const j = readJa(o.ja); return j && { ...j, to: TO.find((t) => t === o.to) ?? null, when: str(o.when) }; })?.filter((w) => !seen.has(flat(w.ja)) && seen.add(flat(w.ja))).slice(0, 3);
  // 一种都没给，又不说为什么：没答好
  return ways && (ways.length || note) ? { ways, note } : null;
}

/* ---------- 和文桑聊 ---------- */
export interface Reply extends Eg { /** 这件事说完了 */ end: boolean }
export function replyOf(raw: string): Reply | null {
  const x = jsonIn(raw), e = x && eg(x);
  // 没有中文意思的也不要：想看中文的人点了会是空的
  return e && e.zh && e.ja.length <= 160 ? { ...e, end: x!.end === true } : null;
}
export const hintOf = (raw: string): Eg | null => { const x = jsonIn(raw), e = x && eg(x); return e && e.zh ? e : null; };

export interface Fix { /** 他说的，照抄 */ said: string; better: Ja; zh: string; why: string; /** 会让人听不懂、听错意思 */ hard: boolean; /** 聊天里他说的第几句，从 0 起 */ n?: number }
/** mine：他说过的话，按先后。编号对不上、改了跟没改一样的，不要 */
export function reviewOf(raw: string, mine: string[]): Fix[] | null {
  const seen = new Set<number>();
  return all(jsonIn(raw)?.fixes, (o): Fix | null => {
    const n = Number(o.n) - 1, better = readJa(o.better), said = mine[n], why = str(o.why);
    if (!better || !said || !why || seen.has(n) || flat(better.ja) === flat(said)) return null;
    seen.add(n);
    return { n, said, better, zh: str(o.zh), why, hard: o.hard === true };
  })?.slice(0, 3) ?? null;
}

/* ---------- 复述 ---------- */
export interface Feedback { /** 意思到了没有 */ reached: 'yes' | 'part' | 'no'; /** 听的人会理解成什么 */ got: string; fixes: Fix[]; /** 整件事自然地讲一遍 */ better: Eg | null }
/** 没写明到没到、没说听成什么的，一律不算答了。said 不是他讲过的话，也不要：那是它编的 */
export function feedbackOf(raw: string, text: string): Feedback | null {
  const x = jsonIn(raw), got = str(x?.got), reached = x?.reached, whole = flat(text);
  if (!x || !HAN.test(got) || (reached !== 'yes' && reached !== 'part' && reached !== 'no')) return null;
  const fixes = all(x.fixes, (o): Fix | null => {
    const said = str(o.said), better = readJa(o.better), why = str(o.why);
    return better && why && flat(said) && whole.includes(flat(said)) && flat(said) !== flat(better.ja) ? { said, better, zh: str(o.zh), why, hard: o.hard === true } : null;
  });
  if (!fixes) return null;
  const b = x.better && typeof x.better === 'object' ? eg(x.better as Obj) : null;
  return { reached, got, fixes: fixes.sort((p, q) => Number(q.hard) - Number(p.hard)).slice(0, 3), better: b };
}
