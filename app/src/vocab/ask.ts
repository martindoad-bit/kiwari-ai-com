// 【系统：单词】给一个词出一道题。先读 docs/系统.md、docs/练到哪了.md「单词、句子」（裁决 126、127）。
/**
 * 三种问法，像 MOJi 词书：听音选中文、看中文选日文、看汉字选读音（没有汉字的、整句的招呼话，例句挖空）。
 * 学新词当天三样各问一回（lesson）；以后每次来换一样（ask 照上一回的往下轮）；这一组里答错了，也换一样再来（again）。
 * 纯函数：同一个 seed 永远出同一道。题的样子跟【答题】src/quiz/types.ts 的 Q 对得上，它在上层，这里拿不到，照写一份。
 */
import { vocab as copy } from '../copy';
import type { MemBox } from '../store';
import type { Saying, Vocab, Word } from './data';
import { gapOf } from './gap';
import { hasKanji, yomi } from './look';
import { mix } from './mix';
import { near, TALK } from './near';
import { posOf } from './pos';
import { misread, twoWay } from './read';
import { brief, same, wrongs, written } from './wrong';

export type Way = 'ear' | 'zh' | 'read' | 'gap';
/** 日文的选项，ja 只写假名：看见汉字就猜中了。full 是带汉字的写法，揭晓以后换上（【答题】还没有这一样，没有的时候就一直是假名，不碍事） */
export interface Opt { ja?: string; zh?: string; full?: { ja: string; ruby?: string }; right?: true }
export interface Q { /** 记进学习记录的编号 w:会社 */ id: string; k: Way; form: 'pick'; ask: string; hear?: Saying; text?: Saying; zh?: string; opts: Opt[]; right: Saying; note?: string; ex: Saying }
export interface Ask { /** 指定哪一种。出不了的（放不出声），换下一种 */ way?: Way; /** 这台手机放不放得出它：有录音，或者手机会念日语。不写就当放得出 */ can?(p: Saying): boolean }

/** 学习记录里的编号 */
export const keyOf = (id: string) => `w:${id}`;
export const idOf = (key: string) => key.replace(/^w:/, '');
const wordOf = (all: Vocab, id: string): Word | undefined => (Object.hasOwn(all.words, idOf(id)) ? all.words[idOf(id)] : undefined);
const plain = ({ ja, zh, kana, ruby, recording }: Saying): Saying => ({ ja, zh, kana, ...(ruby ? { ruby } : {}), ...(recording ? { recording } : {}) });

/** 整句的招呼话（お願いします）：一整句听熟的，单考里头一个字没意思，跟没有汉字的一样挖空。例句里前面还有 お 的（お久しぶり）挖不干净，不算 */
const phrase = (w: Word) => TALK.has(w.id) && /[ぁ-ゖ]/.test(w.ja) && w.ex.ja.includes(w.ja) && !w.ex.ja.includes(`お${w.ja}`);
/** 这个词能怎么问，照先后 */
export const waysOf = (all: Vocab, w: Word, can: Ask['can'] = () => true): Way[] => [...(can(w) ? ['ear' as const] : []), 'zh', ...(hasKanji(w.ja) && !phrase(w) ? ['read' as const] : gapOf(all, w) ? ['gap' as const] : [])];
/** 轮到哪一种：上一回的下一种。没答过的从头一种起 */
const TURN: Way[] = ['ear', 'zh', 'read', 'gap'];
const after = (ways: Way[], last?: string): Way => { const i = TURN.indexOf(last as Way); return ways.find((w) => TURN.indexOf(w) > i) ?? ways[0]; };

/** 一道题。没有这个词给 null */
export function ask(id: string, all: Vocab, box: MemBox, seed: string, o: Ask = {}): Q | null {
  const w = wordOf(all, id); if (!w) return null;
  const ways = waysOf(all, w, o.can), way = o.way && ways.includes(o.way) ? o.way : after(ways, o.way ?? box.items[keyOf(w.id)]?.tries.at(-1)?.k);
  return make(all, w, way, seed);
}
function make(all: Vocab, w: Word, way: Way, seed: string): Q {
  const s = `${seed}/${way}`, q = (x: Pick<Q, 'ask' | 'opts'> & Partial<Q>): Q => ({ id: keyOf(w.id), k: way, form: 'pick', ...x, opts: mix(x.opts, `${s}${w.id}`), right: plain(w), ...(w.note ? { note: w.note } : {}), ex: plain(w.ex) });
  const n = brief(w).length, full = (x: Word) => ({ ja: x.ja, ...(x.ruby ? { ruby: x.ruby } : {}) }), kana = (x: Word): Opt => ({ ja: written(x, 'kana'), zh: brief(x), ...(hasKanji(x.ja) ? { full: full(x) } : {}) });
  const four = (right: Opt, wrong: Opt[]): Opt[] => [{ ...right, right: true }, ...wrong];
  if (way === 'ear') return q({ ask: copy.ask.ear, hear: plain(w), opts: four({ zh: brief(w) }, wrongs(all, w, s, 'zh').map((x) => ({ zh: written(x, 'zh', n) }))) });
  if (way === 'zh') return q({ ask: copy.ask.zh, zh: w.zh, opts: four(kana(w), wrongs(all, w, s, 'kana').map(kana)) });
  // 一样的字有两个念法、意思不一样的（入れる、方、十分）：带上中文，不然先想到另一个的人，会以为题坏了
  if (way === 'read') return q({ ask: copy.ask.read, text: { ja: w.ja, zh: w.zh, kana: w.kana }, ...(twoWay(all, w) ? { zh: w.zh } : {}), opts: four({ ja: yomi(w) }, misread(all, w, s).map((ja) => ({ ja }))) });
  const g = gapOf(all, w)!, text: Saying = { ja: g.ja, zh: w.ex.zh, kana: g.kana, ...(g.ruby ? { ruby: g.ruby } : {}) };
  // 例句里已经有的词，不拿来填；空里该是副词的，只拿副词。一类里凑不够三个的，差几个才从别的里补
  const pos = posOf(w), free = (x: Word) => !g.ja.includes(x.ja) && !g.ja.includes(yomi(x)), pick = (line: (x: Word) => boolean) => wrongs(all, w, s, 'kana', line);
  const own = g.wrong ? [] : pick((x) => free(x) && posOf(x) === pos), rest = g.wrong || own.length > 2 ? [] : pick((x) => free(x) && !own.some((y) => near(x, y) || same(x, y)));
  const wrong = g.wrong ? mix(g.wrong, s).slice(0, 3).map((x): Opt => ({ ja: x.ja, zh: brief(all.words[x.id]) })) : [...own, ...rest].slice(0, 3).map(kana);
  return q({ ask: copy.ask.gap, text, zh: w.ex.zh, opts: four(g.fill === yomi(w) ? kana(w) : { ja: g.fill, zh: brief(w) }, wrong) });
}

/** 刚才那道答错了，换一种问法再来。只有一种的，换几个选项 */
export const again = (q: { id: string; k: string }, all: Vocab, seed: string, o: Omit<Ask, 'way'> = {}): Q | null => { const w = wordOf(all, q.id); return w ? make(all, w, after(waysOf(all, w, o.can), q.k), seed) : null; };

/** 学新词：几个词，每样问法各一回。一轮一轮来，一轮里每个词问一回，问法岔开；同一个词中间隔着别的词 */
export function lesson(ids: string[], all: Vocab, seed: string, o: Omit<Ask, 'way'> = {}): Q[] {
  const ws = ids.flatMap((id) => wordOf(all, id) ?? []), ways = ws.map((w) => waysOf(all, w, o.can)), out: { w: Word; way: Way }[] = [], most = Math.max(0, ...ways.map((x) => x.length));
  for (let r = 0; r < most; r++) {
    const round = ws.flatMap((w, i) => (r < ways[i].length ? [{ w, way: ways[i][(i + r) % ways[i].length] }] : [])), far = Math.min(2, round.length - 2), tail = new Set(out.slice(-far).map((x) => x.w));
    let order = round; for (let t = 0; t < 20 && far > 0; t++) { order = mix(round, `${seed}/${r}/${t}`); if (!order.slice(0, far).some((x) => tail.has(x.w))) break; }
    out.push(...order);
  }
  return out.map((x) => make(all, x.w, x.way, seed));
}
