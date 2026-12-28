/**
 * 「两句的区别」：两句里不一样的是哪几截。整个词整个词地标，不从词中间切开：标成「大丈夫で」，等于告诉他区别是「で」。纯函数，测试在 apart.test.ts。
 * 先照文节（ruby 里的换行点）对，一样的放过；不一样的再拆成词比。动词词干一样的只标词尾（食べ【ます】／食べ【ました】，教的就是它），词干不一样的连词尾一起标（【飲めます】／【飲みます】）。
 * 拆词照课程里用得到的写法认，认不出来的一整个文节算一个词，宁可标长一点。想看全部：SPREAD=1 npx vitest run src/basics/apart.test.ts
 */
import { BREAK, plainOf } from '../ui/text';

export type Cut = [start: number, end: number];
interface Text { ja: string; ruby?: string }

/** 助词、副词带着「も、に、と、で」结尾的：不是「いつ＋も」 */
const WHOLE = Object.keys({ もっと: 1, ちょっと: 1, いつも: 1, たまに: 1, とても: 1, でも: 1, それで: 1, それから: 1, だから: 1, どうして: 1, どうやって: 1, どう: 1, よく: 1, もう: 1, まだ: 1, まもなく: 1, やっぱり: 1, じゃあ: 1, あまり: 1, ゆっくり: 1, もう一度: 1, ほか: 1, これ: 1, それ: 1, あれ: 1, どれ: 1, ここ: 1, そこ: 1, あそこ: 1, どこ: 1, どちら: 1, ありがとう: 1, いくら: 1, いつか: 1, みんな: 1 }).sort((a, b) => b.length - a.length);
/** 这个、那个：后面跟着的是另一个词 */
const THIS = /^(この|その|あの|どの)(?=[一-鿿ァ-ヶ])/;
const PUNCT = /[、。？！]/;
/** 动词的词尾 */
const TAIL = /ませんでした|ましょう|ました|ません|ます|たくない|たい/.source;
/** 跟在一个词后面、自己算一个词的。有条件的写在 (?<=) 里：います 只有跟在「て、で」后面才拆得开，いらっしゃいます 不拆；話します 是一个词，不是「話」加「します」；待って 不是「待」加「って」 */
const AFTER = [
  TAIL, /(?<=[てで])(?:いただけ|もらえ|もらい|くれ|おり|み|い(?=ま))/, /(?<=[てで])も/, /(?<=[もばが])いい/, /ください/, /(?<!(?:^|[^一-鿿ァ-ヶ])[一-鿿])(?:し|いたし)(?:ます|ました|ません)/, /(?<=[一-鿿ァ-ヶ])(?:して|した|する|され|し(?=た))/, /おります/,
  /じゃなかった|じゃない|でした|です|だったら|だった|んです|かもしれません|みたい|だと|だ(?=と|から)/, /なかった|なくて|ない/, /ちゃいました|すぎ|られ|そう|つもり|たり|たら|て|た/,
  /までに|まで|から|より|だけ|けど|なのに|なので|(?<=[るたいう])のに|ので|(?<=[るうい]|[一-鿿ァ-ヶ]{2}|傘)って(?=$)|は|が|を|に|へ|で|と|も|か|の|ね|よ/, /様/,
].map((x) => `(?:${typeof x === 'string' ? x : x.source})`).join('|');
const NEXT = new RegExp(AFTER, 'y'), TAILS = new RegExp(`^(?:${TAIL}|なくて|なかった|ない|たり|たら|て|た)$`);

/** 从第 i 个字起，后面全拆得成「跟在后面的词」：给每个词在哪儿断；拆不成是 null */
function rest(s: string, i: number, solid: (k: number) => boolean): number[] | null {
  if (i >= s.length) return [];
  NEXT.lastIndex = i; const m = NEXT.exec(s); if (!m) return null;
  // 长的先试；拆不通，换短一点的
  for (let n = m[0].length; n > 0; n--) { const w = s.slice(i, i + n); if (n < m[0].length && !fits(s, i, w)) continue; if (solid(i + n)) continue; const more = rest(s, i + n, solid); if (more) return [i + n, ...more]; }
  return null;
}
const fits = (s: string, i: number, w: string) => { NEXT.lastIndex = i; const m = NEXT.exec(s.slice(0, i + w.length)); return m?.[0] === w; };
/** 词干后面能不能直接断开：て、た、ない、ます 前面，得是「食べ、見、し」这样不变音的。書い＋て、待っ＋て 不拆 */
const STEM = /[えけげせてでねべめれいきぎしじちにびみり一-鿿]$/;
function okHead(head: string, after: string): boolean {
  if (/^(?:て|た|たり|たら)/.test(after)) return /(?:[えけげせてでねべめれ]|^[し]|^[お]?[一-鿿])$/.test(head) || /[一-鿿]し$/.test(head);
  if (/^(?:なかった|なくて|ない)/.test(after)) return /(?:[えけげせねべめれ]|[一-鿿]|[わかがさたなばまら])$/.test(head);
  if (/^(?:ませ|まし|ます|たくない|たい|すぎ|ちゃい)/.test(after)) return STEM.test(head);
  // 形容词的「い、く」是词的一部分；安|から、広|けど 不成词
  if (/^(?:から|けど|ので|のに|です|と|そう|の|が|に|で)/.test(after) && /^(?:安|高|広|古|長|多|寒|暖か|怖|甘|白|黒|赤|青|新し|おいし|楽し|忙し|小さ|大き|痛|面白)$/.test(head)) return /^そう/.test(after);
  return true;
}
/** 一个文节拆成词，给每个词的开头 */
function wordsOf(s: string, solid: (k: number) => boolean): number[] {
  const at: number[] = [0], m = THIS.exec(s); let from = 0; if (m) { from = m[0].length; at.push(from); }
  const whole = WHOLE.find((w) => s.startsWith(w, from)), least = whole ? whole.length : 1;
  for (let n = least; from + n <= s.length; n++) {
    const i = from + n; if (solid(i)) continue; const head = s.slice(from, i); if (i < s.length && !okHead(head, s.slice(i))) continue;
    const cuts = rest(s, i, solid); if (cuts) return [...at, ...(i < s.length ? [i] : []), ...cuts.filter((c) => c < s.length)];
  }
  return at;
}

interface Word { s: number; e: number; ja: string }
/** 文节 → 词。标点自己一个 */
function cutUp({ ja, ruby }: Text): Word[][] {
  const marked = ruby ?? ja, plain = plainOf(marked), solid = new Set<number>(); let pos = 0;
  for (const m of marked.replaceAll(BREAK, '').matchAll(/\{([^|]+)\|[^}]+\}|[^{]/g)) { const n = m[1]?.length ?? 1; for (let k = 1; k < n; k++) solid.add(pos + k); pos += n; }
  const out: Word[][] = []; let at = 0;
  for (const chunk of plain.split(BREAK)) for (const part of chunk.split(/(?<=[、。？！])(?=[^、。？！])/)) {
    if (!part) continue; const start = at, body = part.replace(/[、。？！]+$/, ''), heads = body ? wordsOf(body, (k) => solid.has(start + k)) : [];
    const ws = heads.map((h, i): Word => ({ s: start + h, e: start + (heads[i + 1] ?? body.length), ja: body.slice(h, heads[i + 1] ?? body.length) }));
    if (part.length > body.length) ws.push({ s: start + body.length, e: start + part.length, ja: part.slice(body.length) });
    out.push(ws); at += part.length;
  }
  return out;
}
const text = (c: Word[]) => c.map((w) => w.ja).join('');

/** 一样的文节配成对：最多错开一个；一样多的时候，位置一样的先 */
function pairs(a: Word[][], b: Word[][]): [number, number][] {
  const best: number[][] = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0)), hit = (i: number, j: number) => (Math.abs(i - j) < 2 && text(a[i]) === text(b[j]) ? 1 + (i === j ? 0.1 : 0) : 0);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], hit(i, j) ? hit(i, j) + best[i + 1][j + 1] : 0);
  const out: [number, number][] = []; let i = 0, j = 0;
  while (i < a.length && j < b.length) { const h = hit(i, j); if (h && best[i][j] === h + best[i + 1][j + 1]) { out.push([i, j]); i++; j++; } else if (best[i][j] === best[i + 1][j]) i++; else j++; }
  return out;
}
/** 两串词，掐掉前后一样的，剩下的 */
function middle(a: Word[], b: Word[]): [Word[], Word[]] {
  let s = 0, e = 0; const most = Math.min(a.length, b.length), last = (xs: Word[], k: number) => xs[xs.length - 1 - k];
  while (s < most && a[s].ja === b[s].ja) s++;
  while (e < most - s && last(a, e).ja === last(b, e).ja) e++;
  // 词干不一样：词尾也算进来
  if (e && TAILS.test(last(a, e - 1).ja) && (a.length - e > s || b.length - e > s)) e--;
  return [a.slice(s, a.length - e), b.slice(s, b.length - e)];
}
/** 挨着的并成一截，两头的标点不要 */
function join(ws: Word[]): Cut[] {
  const out: Cut[] = []; let open: Cut | null = null, gap = 0;
  for (const w of ws) { if (PUNCT.test(w.ja)) { gap = w.e; continue; } if (open && (open[1] === w.s || (gap === w.s && gap))) open[1] = w.e; else out.push(open = [w.s, w.e]); }
  return out;
}

/** 标出来的比这还多，就都不标：标了等于整句 */
const MOST = 0.85;
/** 两句各标哪几截。标不出来的（差太多、一样）两边都是空的；只多出来一截的，另一边是空的 */
export function apart(a: Text, b: Text): [Cut[], Cut[]] {
  const xs = cutUp(a), ys = cutUp(b), got: [Word[], Word[]] = [[], []]; let i = 0, j = 0;
  for (const [p, q] of [...pairs(xs, ys), [xs.length, ys.length]]) {
    const l = xs.slice(i, p), r = ys.slice(j, q);
    // 文节一样多，一个对一个；不一样多的，连起来比
    for (const [m, n] of l.length === r.length ? l.map((c, k) => middle(c, r[k])) : [middle(l.flat(), r.flat())]) { got[0].push(...m); got[1].push(...n); }
    i = p + 1; j = q + 1;
  }
  const out: [Cut[], Cut[]] = [join(got[0]), join(got[1])], much = (c: Cut[], s: string) => c.reduce((n, [x, y]) => n + y - x, 0) > s.replace(/[、。？！]/g, '').length * MOST;
  return much(out[0], a.ja) || much(out[1], b.ja) ? [[], []] : out;
}
