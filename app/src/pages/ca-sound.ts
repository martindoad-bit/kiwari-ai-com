/** 按读音找：统一写法、罗马字变假名、长音促音放宽、两串假名听着有多像。纯函数，测试在 ca-search.test.ts */
import { rubyParts } from '../ui/text';

/** 统一全半角和大小写，片假名转平假名，去掉空格和标点 */
export const plain = (s: string) => s.normalize('NFKC').toLowerCase()
  .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
  .replace(/[\s\p{P}\p{S}\u200b]+/gu, '');
export const KANA = /^[\u3041-\u3096ー]+$/;

/* ---------- 一句日文 ---------- */
/** 一句日文：去掉标点的 s，和每个字前面是不是词的边界（文节之间、标点、平假名和片假名之间）。cut 比 s 多一位，是句尾 */
export interface Heard { s: string; cut: boolean[] }
/** 一个字变成什么、是不是片假名、是不是数字。几千句都要过一遍，字就那么两千来个，记下来不重算 */
interface Sort { x: string; kata: boolean; digit: boolean }
const sorts = new Map<string, Sort>();
function sortOf(c: string): Sort {
  let o = sorts.get(c);
  if (!o) { const n = c.normalize('NFKC'), x = plain(n); sorts.set(c, (o = { x, kata: /^[\u30a1-\u30fa]/.test(n), digit: /^\d+$/.test(x) })); }
  return o;
}
export function heard(text: string): Heard {
  let s = '', edge = true, was = 0, num = false;
  const cut: boolean[] = [];
  for (const c of /[\uff61-\uff9f\u3099\u309a]/.test(text) ? text.normalize('NFKC') : text) {
    const { x, kata, digit } = sortOf(c);
    if (!x) { edge = true; was = 0; continue; }
    const now = c === 'ー' && was ? was : kata ? 2 : 1;
    if (was && was !== now) edge = true;
    // 「1,000」「10:30」中间的标点不算
    if (digit && num) edge = false;
    for (let i = 0; i < x.length; i++) { cut.push(edge); edge = false; }
    s += x; was = now; num = digit;
  }
  cut.push(true);
  return { s, cut };
}
/** 嘴里念出来的：标了读音的写法变成假名，当助词用的「は」「へ」写成「わ」「え」。文节开头的「は」是词的一部分，读音里的也是 */
export function spoken(marked: string | ReturnType<typeof rubyParts>): Heard {
  let text = '', head = true;
  for (const x of typeof marked === 'string' ? rubyParts(marked) : marked) {
    if (typeof x !== 'string') { text += x[1]; head = false; continue; }
    for (const c of x) {
      const word = !!sortOf(c).x;
      text += head || !word ? c : c === 'は' ? 'わ' : c === 'へ' ? 'え' : c;
      head = !word;
    }
  }
  return heard(text);
}
const O = new Set('おこそとのほもよろごぞどぼぽょ'), U = new Set('うくすつぬふむゆるぐずづぶぷゅ'), E = new Set('えけせてねへめれげぜでべぺ'), SAME: Record<string, string> = { ぢ: 'じ', づ: 'ず', を: 'お' };
/** b 后面的 c 是拖长的音：「おう」的う、「えい」的い、「おお」 */
const long = (b: string, c: string) => (c === 'う' && (O.has(b) || U.has(b))) || (c === 'お' && O.has(b)) || (c === 'い' && E.has(b));
/**
 * 写法宽一点：长音（ー、「おう」的う、「えい」的い、「おお」）和促音都不看，「だいじょぶ」也能找到「だいじょうぶ」；ぢ づ を 当成 じ ず お。
 * 两边用同一种办法变过再比。
 */
export function loosen({ s, cut }: Heard): Heard {
  let out = '', edge = false;
  const at: boolean[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i], b = cut[i] ? '' : s[i - 1] ?? '';
    edge ||= cut[i];
    if (c === 'ー' || c === 'っ' || (b && long(b, c))) continue;
    out += SAME[c] ?? c; at.push(edge); edge = false;
  }
  return { s: out, cut: [...at, true] };
}
export const loose = (q: string) => (KANA.test(q) ? loosen({ s: q, cut: [] }).s : '');
/**
 * 打的字分不出词的边界：「それいくら」的い是下一个词的开头，不是拖长的音；「は」可能是助词（念わ），也可能是词的一部分。几种都试。
 * 第一种是全放宽的。
 */
export function looseWays(q: string): string[] {
  const all = loose(q); if (!all) return [];
  const spots = [...q].flatMap((_, i) => (long(q[i - 1] ?? '', q[i]) ? [i] : [])), out = [all];
  // 留着的那几个，用边界隔开
  if (spots.length < 4) for (let m = 1; m < 1 << spots.length; m++) out.push(loosen({ s: q, cut: [...q].map((_, i) => spots.some((x, k) => x === i && m & (1 << k))) }).s);
  return [...new Set(out.flatMap((x) => [x, x[0] + x.slice(1).replace(/は/g, 'わ').replace(/へ/g, 'え')]))];
}

/* ---------- 罗马字 ---------- */
const ROWS = `
 あいうえお
k かきくけこ
g がぎぐげご
s さしすせそ
z ざじずぜぞ
t たちつてと
d だぢづでど
n なにぬねの
h はひふへほ
b ばびぶべぼ
p ぱぴぷぺぽ
m まみむめも
y や_ゆ_よ
r らりるれろ
w わ__えを
sh しゃ,し,しゅ,しぇ,しょ
ch ちゃ,ち,ちゅ,ちぇ,ちょ
ts つぁ,つぃ,つ,つぇ,つぉ
j じゃ,じ,じゅ,じぇ,じょ
f ふぁ,ふぃ,ふ,ふぇ,ふぉ
v ば,び,ぶ,べ,ぼ
`;
const ROMA = new Map<string, string>();
for (const row of ROWS.split('\n').filter(Boolean)) {
  const [c, xs] = [row.slice(0, row.indexOf(' ')), row.slice(row.indexOf(' ') + 1)], five = xs.includes(',') ? xs.split(',') : [...xs];
  five.forEach((k, i) => { if (k !== '_') ROMA.set(c + 'aiueo'[i], k); });
}
// きゃ、ちゃ（tya）、じゃ（zya、jya）……
for (const [c, k] of [...'kき gぎ zじ tち dぢ nに hひ bび pぴ mみ rり jじ sし'.split(' ')].map((x) => [x[0], x[1]])) for (const [v, y] of [['a', 'ゃ'], ['u', 'ゅ'], ['o', 'ょ'], ['e', 'ぇ']]) ROMA.set(`${c}y${v}`, k + y);
/** 罗马字 → 假名。黑本式、训令式、「ō」、「ko-hi-」都认；l 当 r。最后还没打完的辅音先不管。变不了的（英文词）返回空 */
export function kanaOf(text: string): string {
  const s = text.normalize('NFD').toLowerCase().replace(/[\u0304\u0302]/g, '-').replace(/[^a-z'-]/g, '').replace(/l/g, 'r').replace(/q|c(?!h)/g, 'k');
  let out = '';
  for (let i = 0; i < s.length;) {
    const c = s[i], next = s[i + 1] ?? '';
    if (c === "'") { i++; continue; }
    if (c === '-') { if (out) out += 'ー'; i++; continue; }
    if (c === 'n' && (next === "'" || (next && !'aiueoy'.includes(next)))) { out += 'ん'; i++; if (next === 'n' && !'aiueoy'.includes(s[i + 1] ?? '-')) i++; continue; }
    // 新聞（shimbun）
    if (c === 'm' && (next === 'b' || next === 'p')) { out += 'ん'; i++; continue; }
    if ((c === next && !'aiueo'.includes(c)) || (c === 't' && next === 'c') || s.startsWith('kch', i)) { out += 'っ'; i++; continue; }
    const n = [3, 2, 1].find((k) => ROMA.has(s.slice(i, i + k)));
    if (n) { out += ROMA.get(s.slice(i, i + n)); i += n; continue; }
    if (!/[aiueo]/.test(s.slice(i))) return out + (s.slice(i) === 'n' ? 'ん' : '');
    return '';
  }
  return out;
}

/* ---------- 听着有多像 ---------- */
/** 每个假名拆成「辅音 元音」。小的ゃゅょ单独一类 */
const PARTS: Record<string, [string, string]> = {};
for (const row of ' あいうえお|kかきくけこ|gがぎぐげご|sさしすせそ|zざじずぜぞ|tたちつてと|dだぢづでど|nなにぬねの|hはひふへほ|bばびぶべぼ|pぱぴぷぺぽ|mまみむめも|yや_ゆ_よ|rらりるれろ|wわ___を|xぁぃぅぇぉ|Yゃ_ゅ_ょ|v__ゔ__'.split('|')) [...row.slice(1)].forEach((k, i) => { if (k !== '_') PARTS[k] = [row[0].trim(), 'aiueo'[i]]; });
/** 容易听混的辅音，数字越小越像。清浊音、は行 3 分；中国人常混的 n／r、d／r、嘴唇发的 w／b／p／m 4–5 分 */
const NEAR: Record<string, number> = {};
for (const [n, xs] of [[3, 'kg sz td hb hp bp Yy x'], [4, 'mn nr dr w zd bv'], [5, 'mb nd wh wb wp y h tr st pt kt'], [6, 'gn g wm wr yr kh kp sh r yn']] as const) for (const p of xs.split(' ')) { const [a, b = ''] = p; NEAR[a + b] = n; NEAR[b + a] = n; }
const odd: Record<string, number> = { しち: 4, じち: 5, すつ: 4, ひし: 4, ずじ: 5, しす: 5, ちつ: 5, じず: 5, ずつ: 5, ふう: 4, わは: 1, えへ: 1, おを: 0, じぢ: 0, ずづ: 0, んむ: 4, んぬ: 5, んに: 5, んう: 5, んの: 6, つっ: 3 };
function apart(a: string, b: string): number {
  if (a === b) return 0;
  const o = odd[a + b] ?? odd[b + a]; if (o !== undefined) return o;
  const x = PARTS[a], y = PARTS[b]; if (!x || !y) return 10;
  const near = x[0] === y[0] ? 0 : NEAR[x[0] + y[0]] ?? 8;
  if (x[1] === y[1]) return near;
  const v = /ie|ei|uo|ou/.test(x[1] + y[1]) ? 5 : 6;
  return Math.min(10, near + v);
}
/** 假名、数字、字母各有一个号，别的都是 0。0 跟什么都不像 */
const CHARS = [...'ー' + Array.from({ length: 0x3097 - 0x3041 }, (_, i) => String.fromCharCode(0x3041 + i)).join('') + '0123456789abcdefghijklmnopqrstuvwxyz'], SIZE = 128;
const CODE = new Uint8Array(65536); CHARS.forEach((c, i) => { CODE[c.charCodeAt(0)] = i + 1; });
const SUB = new Uint8Array(SIZE * SIZE).fill(10), GAP = new Uint8Array(SIZE * SIZE).fill(10);
/** 句子里有、没打的（或者打多了的）：助词常常听不见，ん、重复的元音也短 */
const LIGHT = new Set('がをわにのもでとねよ'.split(''));
CHARS.forEach((a, i) => CHARS.forEach((b, k) => {
  SUB[(i + 1) * SIZE + k + 1] = apart(a, b);
  GAP[(i + 1) * SIZE + k + 1] = b === 'ー' || b === 'っ' ? 2 : PARTS[b]?.[0] === '' && PARTS[a]?.[1] === PARTS[b][1] ? 3 : PARTS[b]?.[0] === 'Y' || PARTS[b]?.[0] === 'x' ? 4 : b === 'ん' || LIGHT.has(b) ? 5 : 10;
}));
export const codes = (s: string): Uint8Array => { const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = CODE[s.charCodeAt(i)]; return out; };

/**
 * 打的 q 跟每一句里最像的一段差多少分（10 分 = 差一个假名），只留差得不超过 most 的。
 * 从哪开始、到哪结束都不扣分，中间多一个、少一个、换一个才扣。text 是所有句子接成的一长串，第 i 句从 off[i] 开始。
 * 9,000 多句每打一个字都要算一遍，所以只算还没超过 most 的那几格。
 */
export function scan(q: ArrayLike<number>, text: Uint8Array, off: Int32Array, most: number): { i: number; gap: number }[] {
  const n = q.length, out: { i: number; gap: number }[] = [], first = new Int32Array(n + 1), over = most + 1;
  // 打多了一个字扣几分，跟句子没关系，先算好
  const extra = new Int32Array(n + 1), subs = Array.from({ length: n + 1 }, (_, i) => SUB.subarray((q[i - 1] ?? 0) * SIZE, ((q[i - 1] ?? 0) + 1) * SIZE));
  for (let i = 1; i <= n; i++) { extra[i] = q[i - 1] ? GAP[(i > 1 ? q[i - 2] : 0) * SIZE + q[i - 1]] : 10; first[i] = Math.min(over, first[i - 1] + 10); }
  let top0 = 0; while (top0 < n && first[top0 + 1] <= most) top0++;
  const col = new Int32Array(n + 1);
  for (let r = 0; r + 1 < off.length; r++) {
    col.set(first);
    let top = top0, best = first[n], b = 0;
    for (let j = off[r], to = off[r + 1] - 1; j < to; j++) {
      const c = text[j], skip = GAP[b * SIZE + c], end = top < n ? top + 1 : n;
      let diag = 0, up = 0, last = 0;
      for (let i = 1; i <= end; i++) {
        const left = i > top ? over : col[i];
        let v = diag + subs[i][c];
        if (left + skip < v) v = left + skip;
        if (up + extra[i] < v) v = up + extra[i];
        if (v > over) v = over;
        diag = left; col[i] = up = v;
        if (v <= most) last = i;
      }
      top = last;
      if (last === n && col[n] < best) best = col[n];
      b = c;
    }
    if (best <= most) out.push({ i: r, gap: best });
  }
  return out;
}
/** 同样的算法，再说出是从第几个字到第几个字 */
export function spanOf(q: ArrayLike<number>, text: ArrayLike<number>): { gap: number; s: number; e: number } {
  const n = q.length;
  let was = Array.from({ length: n + 1 }, (_, i) => ({ v: i * 10, s: 0 })), best = { gap: was[n].v, s: 0, e: 0 };
  for (let j = 0; j < text.length; j++) {
    const c = text[j], b = j ? text[j - 1] : 0, skip = c ? GAP[b * SIZE + c] : 10, now = [{ v: 0, s: j + 1 }];
    for (let i = 1; i <= n; i++) {
      const a = q[i - 1], x = [{ v: was[i - 1].v + (a && c ? SUB[a * SIZE + c] : 10), s: i === 1 ? j : was[i - 1].s }, { v: was[i].v + skip, s: was[i].s }, { v: now[i - 1].v + (a ? GAP[(i > 1 ? q[i - 2] : 0) * SIZE + a] : 10), s: now[i - 1].s }];
      now.push(x.reduce((p, y) => (y.v < p.v ? y : p)));
    }
    if (now[n].v < best.gap) best = { gap: now[n].v, s: now[n].s, e: j + 1 };
    was = now;
  }
  return best;
}
/** 打了几个假名，最多差几分还算像。两个假名以下，差一点就是别的词了 */
export const allowed = (n: number) => (n < 3 ? 0 : n === 3 ? 6 : n === 4 ? 10 : Math.min(60, Math.round(2.3 * n)));
