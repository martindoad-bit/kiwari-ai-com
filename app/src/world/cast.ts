/** 一段对话里谁用哪张脸。纯函数，规则在 faces.ts */
import { unitOf } from '../content';
import type { Clip, Line } from '../types';
import { ANYONE, bare, BEASTS, FACES, GRAVE, ME, ME_GRAVE, NEARBY, ODD, PLAIN, THINGS, USUAL, WRITTEN, type Voice } from './faces';
import voices from './voices.json';

const V = voices as Record<string, string>;
/** 一条「在哪儿」对不对得上：大场景、小节、段落都行 */
const spots = (id: string): string[] => { const u = unitOf(id); return [id, u, u.split('.')[0]]; };
/** 新写的长对话（x.L51 起）：单有一张表，[声音, 图]。没写是谁说的，算主要说话的那位（写在最前面） */
const written = (id: string, speaker: string): string[] | undefined => { const w = WRITTEN[id], name = bare(speaker); return (w && (name ? w[name] : Object.values(w)[0]))?.split(' '); };
/** 录音是男声还是女声；估不出来、没有的是 undefined */
export function voiceOf(clip: string, speaker: string): Voice | undefined {
  const u = unitOf(clip), n = Number(clip.slice(u.length + 1)), v = written(clip, speaker)?.[0] ?? V[`${clip}/${speaker}`] ?? V[u]?.[n - 1];
  return v === 'f' || v === 'm' ? v : undefined;
}
/** 这一段不放人物 */
export const plain = (id: string): boolean => spots(id).some((x) => PLAIN.has(x));

/** 这一句本来在哪段：长对话是接起来的，手帐里的句子是从别处来的。新写的长对话（x.L51 起）中间隔开的几截没有编号，就是它自己 */
export function homeOf(clip: Clip, line: Line): string {
  if (line.origin) return line.origin.clip;
  const i = clip.lines.indexOf(line);
  return clip.parts?.filter((p) => p.from <= i).at(-1)?.id || clip.id;
}
const hit = (r: { who: string; at?: string }, names: string[], at: string[]) => { const who = r.who.split(' '); return (who[0] === '*' || names.some((n) => who.includes(n))) && (!r.at || r.at.split(' ').some((x) => at.includes(x))); };
/** 能用哪几张，先挑前面的。物件只有一张 */
function choices(id: string, speaker: string): string[] {
  const own = written(id, speaker)?.[1]; if (own) return [own.startsWith('i-') ? own : `f-${own}`];
  const at = spots(id), name = bare(speaker), names = [name, name.replace(/[A-Z]$/, '')], voice = voiceOf(id, speaker), grave = plain(id);
  if (!name) return [`f-${USUAL[at[1]] ?? (grave ? NEARBY : ANYONE).none.split(' ')[0]}`].map((x) => x.replace(/^f-(i-)/, '$1'));
  const thing = THINGS.find((r) => hit(r, names, at)); if (thing) return [thing.pic];
  const odd = !grave && ODD.has(id), rule = (odd ? BEASTS : grave ? GRAVE : FACES).find((r) => hit(r, names, at) && (!r.voice || r.voice === voice)), any = odd ? BEASTS.at(-1)!.face : (grave ? NEARBY : ANYONE)[voice ?? 'none'];
  // 动物轮着来，不然街坊全是水獭
  const beasts = any.split(' '), k = odd ? [...id].reduce((n, x) => n + x.charCodeAt(0), 0) % beasts.length : 0, more = [...beasts.slice(k), ...beasts.slice(0, k)];
  return [...(rule && rule.who !== '*' ? rule.face.split(' ') : []), ...more].map((f) => `f-${f}`);
}
/** 一段里谁用哪张：照说话的先后挑，一人一张，不重样 */
const casts = new WeakMap<Clip, Map<string, string>>();
function castOf(clip: Clip): Map<string, string> {
  const old = casts.get(clip); if (old) return old;
  const got = new Map<string, string>(), used = new Map<string, Set<string>>();
  for (const l of clip.lines) {
    if (!l || l.isMe || l.origin) continue; const id = homeOf(clip, l), key = `${id}/${l.speaker}`; if (got.has(key)) continue;
    const mine = used.get(id) ?? new Set<string>(), xs = choices(id, l.speaker), pic = xs.find((x) => !mine.has(x)) ?? xs[0]; mine.add(pic); used.set(id, mine); got.set(key, pic);
  }
  casts.set(clip, got); return got;
}
/** 气泡旁边的图（site/art 里的名字）：f-ting 一张脸，i-phone-call 一样东西。每个人都有 */
export function picOf(clip: Clip, line: Line): string {
  const id = homeOf(clip, line);
  if (line.isMe) return `f-${(clip.parts ? clip.parts.some((p) => plain(p.id || clip.id)) : plain(id)) ? ME_GRAVE : ME}`;
  return castOf(clip).get(`${id}/${line.speaker}`) ?? choices(id, line.speaker)[0];
}
/** 脸的名字；物件是 undefined */
export const faceOf = (clip: Clip, line: Line): string | undefined => { const p = picOf(clip, line); return p.startsWith('f-') ? p.slice(2) : undefined; };
