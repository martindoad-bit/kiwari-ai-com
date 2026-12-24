/** 「加一条」怎么填：先查词典、说法表、对话里的句子，都没有再让文桑写。纯函数，测试在 book-fill.test.ts */
import { ask } from '../ai/client';
import { readJa, tidy } from '../ai/ja';
import type { SearchRow } from '../content';
import type { Note, Say, Word } from '../types';
import { readingOf, rubyParts } from '../ui/text';
import { plain } from './ca-search';

type Kind = Note['kind'];
/** 查到的一条。line：对话里有一模一样的一句，在哪段、第几句 */
export interface Hit { kind: Kind; ja: string; read?: string; zh: string; why?: string; line?: { id: string; i: number } }

/* ---------- 查 ---------- */
const tail = (s: string) => plain(s.replace(/[〜~…]/g, ''));
/** 说法表里写成「〜ておく／〜とく」的，哪一种写法都算 */
const forms = (s: string) => s.split(/[／/、]/).map(tail).filter(Boolean);
const KANA = /^[ぁ-ゖー]+$/;
/** 写法一样的在前；只写了假名的，读音一样的也给，最多三个 */
export function lookUp(q: string, words: Record<string, Word>, says: Record<string, Say>): Hit[] {
  const s = plain(q), out: Hit[] = []; if (!s) return out;
  const word = (k: string): Hit => { const w = words[k]; return { kind: 'word', ja: k, read: w.read, zh: w.zh, ...(w.note ? { why: w.note } : {}) }; };
  const same: string[] = [], sound: string[] = [], kana = KANA.test(s);
  for (const k of Object.keys(words)) if (plain(k) === s) same.push(k); else if (kana && plain(words[k].read) === s) sound.push(k);
  for (const g of Object.values(says)) if (forms(g.ja).includes(tail(q))) out.push({ kind: 'say', ja: g.ja, zh: g.zh, why: g.note });
  return [...same.map(word), ...out, ...sound.map(word)].slice(0, 3);
}
/** 对话里一模一样的一句。太短的不找：「はい」到处都是 */
export function lineLike(q: string, rows: SearchRow[]): Hit | null {
  const s = plain(q); if (s.length < 5) return null;
  // 只要对话里的（「1.1-01」），那些有录音、能去听
  const r = rows.find((r) => /-\d+$/.test(r[0]) && (plain(r[2]) === s || plain(readingOf(r[4])) === s));
  return r ? { kind: 'line', ja: r[2], read: readingOf(r[4]), zh: r[3], line: { id: r[0], i: r[1] } } : null;
}
/** 这一条在「别的对话里也有」里的键（w:書く、g:teoku）。自己加的、照句子里的写法记的，按写法去对 */
export function keyFor(n: Pick<Note, 'id' | 'kind' | 'ja' | 'base'>, words: Record<string, Word>, says: Record<string, Say>): string | null {
  if (/^[wg]:/.test(n.id)) return n.id;
  if (n.kind === 'line') return null;
  const all = [n.ja, n.base ?? ''].filter(Boolean), w = all.find((x) => Object.hasOwn(words, x)); if (w) return `w:${w}`;
  const g = Object.keys(says).find((k) => all.some((x) => forms(says[k].ja).includes(tail(x)))); return g ? `g:${g}` : null;
}
/** 没查到时猜一种，他能改：带「〜」的是说法；有句号问号、比较长的是句子 */
export const guess = (ja: string): Kind => (/[〜~]/.test(ja) ? 'say' : /[。？！?!、]/.test(ja) || plain(ja).length > 9 ? 'line' : 'word');

/* ---------- 让文桑填 ---------- */
export interface Filled { kind: Kind; ja: string; /** 标了读音的写法。全是假名的不带 */ ruby?: string; read: string; zh: string; why: string }
const SYS = `一个在日本生活的中国人，把在外面听来的一句日语记进自己的本子。你帮他填读音、意思、用法。
他是凭耳朵写的，可能写错字、听错音。
只输出 JSON：
{"ok":true,"kind":"word|say|line","ja":"","zh":"","use":""}
- kind：一个词是 word；一个固定的说法、搭配是 say；一整句话是 line。
- ja：该怎么写。他写得没错就照抄；明显听错、写错了，写成最可能的那一句；拿不准就照抄。每个汉字词、每个数字后面都标读音，写成「{袋|ふくろ}は{要|い}りません」「{3番線|さんばんせん}」，一个都别漏；假名不用标。
- zh：中文意思。词和说法 15 字以内，句子就整句翻过来。
- use：一句中文，40 字以内：平时是谁、对谁、什么时候这么说；跟中文意思不一样、容易误会的，先说这个。口语缩短的，说清原来完整的说法。
- use 不写「更地道」「很常用」这种空话，不劝他多练。拿不准就写明拿不准。
- 不是日语、看不出在说什么，只输出 {"ok":false}。`;
/** 「{改札|かいさつ}」：全是汉字的词也认。有一个字没标读音就不要 */
function marked(raw: unknown): Pick<Filled, 'ja' | 'ruby' | 'read'> | null {
  if (typeof raw !== 'string') return null;
  const s = tidy(raw), j = readJa(s), ruby = s.includes('{') ? s : undefined, parts = rubyParts(s);
  if (j) return j.read ? { ja: j.ja, read: j.read, ...(ruby ? { ruby: j.ruby } : {}) } : null;
  return ruby && parts.every((x) => typeof x !== 'string' && KANA.test(plain(x[1]))) ? { ja: parts.map((x) => x[0]).join(''), read: readingOf(s), ruby } : null;
}
/** 读不出来、缺一样、有汉字没标读音，都返回 null：不存半截的 */
export function filledOf(raw: string): Filled | null {
  let x: Record<string, unknown> | null;
  try { x = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)); } catch { return null; }
  if (!x || x.ok === false) return null;
  const s = (v: unknown) => (typeof v === 'string' ? v.trim() : ''), j = marked(x.ja), zh = s(x.zh), why = s(x.use);
  if (!j || !zh || !why) return null;
  return { kind: x.kind === 'word' || x.kind === 'say' || x.kind === 'line' ? x.kind : guess(j.ja), ...j, zh, why };
}
export const askFill = (o: { ja: string; where: string; zh: string }, signal?: AbortSignal): Promise<Filled> => ask(
  [{ role: 'system', content: SYS }, { role: 'user', content: [`他写的：${o.ja}`, o.where && `在哪儿听到的：${o.where}`, o.zh && `他觉得意思是：${o.zh}`].filter(Boolean).join('\n') }],
  filledOf, { signal, max: 500, wait: 20 });
