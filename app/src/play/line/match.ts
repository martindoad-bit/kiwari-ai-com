/**
 * 听写对答案、手机听成了什么：按音比，不按字比。汉字、假名、片假名、数字、罗马字，写成哪种都算对。纯函数，测试在 match.test.ts
 * 句子拆成一个一个的音，打的字也拆成音，找出错得最少的一种对法。
 */
import { kanaOf } from '../../pages/ca-sound';
import { BREAK, rubyParts } from '../../ui/text';
import type { Line } from '../../types';

/** 原句的一截。miss：这里有音没听到 */
export interface Part { text: string; read?: string; miss?: true }
/** 打的字的一截。extra：原句里没有；odd：不知道这个汉字念什么，没比 */
export interface Bit { text: string; as?: 'extra' | 'odd' }
export interface Match { /** 什么都没打 */ blank: boolean; /** 每个音都听到了，也没有多打 */ ok: boolean; answer: Part[]; typed: Bit[]; missed: string[]; extra: string[]; odd: string[]; /** 打的是完整的，录音里说得短：入れとくね（打的 入れておくね） */ short: string[]; /** 打的是另一句话 */ far: boolean }
/** 一截汉字能念成什么 */
export type Readings = (kanji: string) => readonly string[] | undefined;

/* ---------- 一个音 ---------- */
interface Tok { k: string; /** 照原样写出来 */ raw: string; /** 把前一个音拖长的：拖的是哪个元音 */ long?: string; /** 随便拖一下的（でーす、ですかー），听没听到都行 */ loose?: boolean; /** 写成平假名的，不是汉字的读音：可能是助词 */ free?: boolean; /** 这样念也对 */ alt?: string; /** えーと、あの这些垫话，打不打、打成哪种都行 */ filler?: boolean; part: number }
const SKIP = /[\s\p{P}\p{S}\u200b]/u, HIRA = /[\u3041-\u3096]/, KATA = /[\u30a1-\u30fa]/, KANJI = /[\u3400-\u9fff々]/;
const DRAG = /[ー〜~]/;
/** 听起来一样的两种写法、小写的元音 */
const SAME: Record<string, string> = { ぢ: 'じ', づ: 'ず', を: 'お', ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お', ゎ: 'わ', ゔ: 'ぶ', ゕ: 'か', ゖ: 'け' };
const hira = (c: string) => (/[\u30a1-\u30f6]/.test(c) ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c);
const fold = (c: string) => { const h = hira(c.toLowerCase()); return DRAG.test(h) ? 'ー' : SAME[h] ?? h; };
const VOWEL = new Map<string, string>();
for (const [v, s] of Object.entries({ a: 'あかがさざただなはばぱまやらわゃ', i: 'いきぎしじちにひびぴみり', u: 'うくぐすずつぬふぶぷむゆるゅ', e: 'えけげせぜてでねへべぺめれ', o: 'おこごそぞとどのほぼぽもよろょ' })) for (const c of s) VOWEL.set(c, v);
/** 「こう」的う、「せい」的い、「いい」的い：念出来都是把前一个音拖长 */
const drags = (k: string, v: string | undefined) => !!v && (k === 'ー' || VOWEL.get(k) === v && 'あいうえお'.includes(k) || (k === 'う' && v === 'o') || (k === 'い' && v === 'e'));
/** 把假名拆成音，v 是前一个音的元音 */
function toks(text: string, part: number, free: boolean, v?: string): { out: Tok[]; v: string | undefined } {
  const out: Tok[] = [];
  for (const raw of text) {
    if (SKIP.test(raw) && !DRAG.test(raw)) { if (raw !== BREAK) v = undefined; continue; }
    const k = fold(raw), long = drags(k, v) ? v : undefined;
    out.push({ k, raw, part, ...(long ? { long } : {}), ...(free ? { free } : {}) });
    if (!long) v = VOWEL.get(k);
  }
  return { out, v };
}
/** a 是原句的音，b 是打的 */
const same = (a: Tok, b: Tok) => a.k === b.k || !!a.alt?.includes(b.k) || !!b.alt?.includes(a.k) || (!!a.long && a.long === b.long) || (!!a.free && ((a.k === 'は' && b.k === 'わ') || (a.k === 'へ' && b.k === 'え')));

/* ---------- 数字 ---------- */
const NUM = '〇一二三四五六七八九', DIGITS = '[\\d〇零一二三四五六七八九十百千万億]';
/** 写着的数是多少：「7万6千」「七万六千」「76,000」都是 76000；光一串数字的（电话、房间号）原样留着，开头的 0 不丢 */
function valueOf(text: string): string {
  const x = text.replace(/,/g, '').replace(/零/g, '〇').replace(/[〇一二三四五六七八九]/g, (c) => String(NUM.indexOf(c)));
  if (!/[十百千万億]/.test(x)) return x;
  let all = 0, part = 0, now = '';
  for (const c of x) {
    if (/\d/.test(c)) { now += c; continue; }
    const small = { 十: 10, 百: 100, 千: 1000 }[c];
    if (small) part += (now ? Number(now) : 1) * small; else { all += (part + Number(now || 0) || 1) * (c === '万' ? 1e4 : 1e8); part = 0; }
    now = '';
  }
  return String(all + part + Number(now || 0));
}
/** 一个一个数字念的（电话、119）。「にー」「ごー」拖不拖长都行 */
const EACH = ['ぜろ|れい|まる', 'いち|いっ', 'にー|に', 'さん', 'よん|よ|し', 'ごー|ご', 'ろく|ろっ', 'なな|しち', 'はち|はっ', 'きゅう|く'];
/** 整个念的数，几种念法：14 → じゅうよん、じゅうよ、じゅうし */
function numReads(n: number): string[] {
  if (!n || n >= 1e8) return n ? [] : ['ぜろ', 'れい'];
  const ones = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'], last: Record<number, string[]> = { 1: ['いち', 'いっ'], 4: ['よん', 'よ', 'し'], 6: ['ろく', 'ろっ'], 7: ['なな', 'しち'], 8: ['はち', 'はっ'], 9: ['きゅう', 'く'] };
  const four = (x: number) => { const [k, h, t] = [Math.floor(x / 1000), Math.floor(x / 100) % 10, Math.floor(x / 10) % 10]; return (k ? (k === 1 ? 'せん' : k === 3 ? 'さんぜん' : k === 8 ? 'はっせん' : `${ones[k]}せん`) : '') + (h ? (h === 1 ? 'ひゃく' : h === 3 ? 'さんびゃく' : h === 6 ? 'ろっぴゃく' : h === 8 ? 'はっぴゃく' : `${ones[h]}ひゃく`) : '') + (t ? `${t === 1 ? '' : ones[t]}じゅう` : ''); };
  const man = Math.floor(n / 1e4), rest = n % 1e4, d = rest % 10, heads = man ? numReads(man).map((x) => `${x}まん`) : [''];
  return heads.flatMap((h) => { const x = h + four(rest); return d ? (last[d] ?? [ones[d]]).map((o) => x + o) : [x, ...(x.endsWith('じゅう') ? [x.replace(/う$/, 'っ'), x.replace(/ゅう$/, 'っ')] : x.endsWith('く') ? [x.replace(/く$/, 'っ')] : [])]; });
}
const KNOWN: Record<string, string[]> = Object.fromEntries('円えん 時じ 分ふん,ぷん,わ 秒びょう 半はん 個こ 度ど 階かい,がい 人にん,り 名めい 本ほん,ぽん,ぼん 枚まい 回かい 番ばん 番線ばんせん 番目ばんめ 日にち,か,ひ,び 月がつ,げつ,つき 年ねん 歳さい 週間しゅうかん 時間じかん 号ごう 号室ごうしつ 線せん 万まん 万円まんえん 千せん,ぜん 百ひゃく,びゃく,ぴゃく 十じゅう,じゅっ,とお 一いち,いっ,ひと 二に,ふた 三さん,みっ 四よん,し,よ,よっ 五ご,いつ 六ろく,ろっ,むっ 七なな,しち 八はち,はっ,やっ 九きゅう,く,ここの 泊はく,ぱく 点てん 名様めいさま 台だい 杯はい,ばい,ぱい 冊さつ 丁目ちょうめ 行い,おこな,ゆ 来き,く,こ 出来でき 言い,ゆ 良よ,い 方ほう,かた 下くだ,した 頂いただ 致いた 御お,ご 有あ 無な 居い 様さま 迄まで 等など 事こと 物もの 所ところ 他ほか 為ため 私わたし,わたくし 何なに,なん 今日きょう 明日あした,あす 昨日きのう 今いま 直す,なお 丁度ちょうど 一寸ちょっと 沢山たくさん 宜よろ 貴方あなた 此処ここ 其処そこ 何処どこ 有難ありがと 有り難ありがと 御座ござ 空あ,す,から 開あ,ひら 入い,はい 出で,だ 掛か 付つ 着つ,き 取と 持も 待ま 見み 書か 聞き 気き 会あ 合あ 後あと,ご 前まえ,ぜん 上うえ,あ 中なか,ちゅう,じゅう 外そと,がい 家いえ,うち 店みせ,てん 車くるま 水みず 箸はし 袋ふくろ,ぶくろ 烏龍うーろん 珈琲こーひー 箇か 半はん 月分げつぶん 貰もら 畏かしこ 御座ござ'.split(' ').map((x) => { const i = x.search(/[ぁ-ん]/); return [x.slice(0, i), x.slice(i).split(',')]; }));
const RUNS = new RegExp(`${DIGITS}+|[^\\d〇零一二三四五六七八九十百千万億]+`, 'g'), STARTS = new RegExp(`^${DIGITS}`);
/** 一块里分成几小块：each 一个一个念的一位数字，num 整个念的数，都不是的就是别的字 */
interface Piece { base: string; read: string; kind?: 'each' | 'num' | 'dash' }
/** 「14時」＋「じゅうよじ」→ 14 じゅうよ、時 じ；「4670」一位一位拆开，错一位只标一位。拆不开就是一整块 */
function pieces(base: string, read: string): Piece[] {
  const whole = [{ base, read }], xs = base.match(RUNS) ?? [base], num = STARTS;
  if (!xs.some((x) => num.test(x))) return whole;
  if (xs[0] === '#') { const r = read.replace(/^しゃーぷ/, ''); if (r !== read) return [{ base: '#', read: 'しゃーぷ' }, ...pieces(base.slice(1), r)]; }
  const each = (x: string) => /^\d{2,}$/.test(x);
  const one = (x: string) => (/^[-−‐]$/.test(x) ? ['()'] : !num.test(x) ? KNOWN[x] && [`(${KNOWN[x].join('|')})`] : [...(each(x) ? [[...x].map((d) => `(${EACH[Number(d)]})`).join('')] : []), `(${[...numReads(Number(valueOf(x))), ...(KNOWN[x] ?? [])].sort((p, q) => q.length - p.length).join('|') || '.+?'})`]);
  // 后面那个字词典里没有念法的，剩下的都归它
  const ways = xs.map((x, i) => (x === '、' ? ['()'] : one(x) ?? (i === xs.length - 1 ? ['(.+)'] : ['(.+?)'])));
  // 一个数字念成「一个一个」还是「整个」，先试整串一个一个的，再试整个的
  for (const pick of [0, 1]) {
    const res = ways.map((w) => w[Math.min(pick, w.length - 1)]), m = new RegExp(`^${res.join('')}$`).exec(read); if (!m) continue;
    let g = 1; const out: Piece[] = [];
    xs.forEach((x, i) => {
      if (each(x) && res[i] !== ways[i].at(-1)) { for (const d of x) out.push({ base: d, read: m[g++], kind: 'each' }); return; }
      const r = m[g++]; out.push({ base: x, read: r, ...(/^[-−‐]$/.test(x) ? { kind: 'dash' as const } : num.test(x) ? { kind: 'num' as const } : {}) });
    });
    return out;
  }
  return whole;
}

/** 录音里说得短、打的是完整的：[录音里, 打的]。意思一样，这正是听力要习惯的 */
const SHORT: [string, string][] = [
  ...[...'かきくけこい'].flatMap((x): [string, string][] => [[`と${x}`, `てお${x}`], [`ど${x}`, `でお${x}`]]),
  ['て', 'てい'], ['で', 'でい'], ['ちゃ', 'てしま'], ['じゃ', 'でしま'], ['ちゃ', 'ては'], ['じゃ', 'では'], ['じゃ', 'でわ'],
  ['んで', 'ので'], ['んだ', 'のだ'], ['んじゃ', 'のでは'], ['んとこ', 'のところ'], ['とこ', 'ところ'], ['んち', 'のうち'], ['もん', 'もの'],
  ...[...'らりるれに'].map((x): [string, string] => ['んな', `${x}な`]),
  ['なきゃ', 'なければ'], ['きゃ', 'ければ'], ['きゃ', 'けば'], ['りゃ', 'れば'], ['りゃ', 'れは'],
  ['って', 'という'], ['って', 'とゆう'], ['って', 'とは'], ['って', 'と'], ['けど', 'けれど'], ['けど', 'けれども'], ['すい', 'すみ'], ['やっぱ', 'やはり'], ['あんま', 'あまり'],
];
/** 垫话：えーと、あの、うーん。后面是停顿的才算，「あの店」不是 */
const FILLER = /(?<=^|[、。？！…\s\u200b])(?:え[ーっえ]*っ?と|えー+|あー+|う[ーぅ]*ん|んー+|あの[ーうぉ]*|その[ーぉ]+|ま[あぁ]ー*)(?=[、。…\u200b]|$)/g;
/** 英文写的、念成日语的 */
const LATIN: Record<string, string[]> = { ok: ['おっけー', 'おーけー'] };

/* ---------- 汉字的读音 ---------- */
/** 从「写法、读音」的对子里做出一张表。后面、前面一样的假名去掉：願う、ねがう → 願、ねが */
export function readingsFrom(pairs: Iterable<readonly [string, string]>): Readings {
  const m = new Map<string, Set<string>>(), add = (k: string, r: string) => { if (KANJI.test(k) && r) { if (!m.has(k)) m.set(k, new Set()); m.get(k)!.add(r); } };
  for (const [base, reads] of pairs) for (const read of reads.split(/[・／/]/)) {
    let k = base.replace(/（.*$/, ''), r = [...read].map(hira).join('');
    add(k, r);
    while (k.length > 1 && r.length > 1 && !KANJI.test(k.at(-1)!) && hira(k.at(-1)!) === r.at(-1)) { k = k.slice(0, -1); r = r.slice(0, -1); }
    while (k.length > 1 && r.length > 1 && !KANJI.test(k[0]) && hira(k[0]) === r[0]) { k = k.slice(1); r = r.slice(1); }
    add(k, r);
  }
  return (k) => { const r = m.get(k); return r && [...r]; };
}

/* ---------- 比 ---------- */
/** 漏一个、多一个各算 1；认不出读音的汉字，当它就是对着的那几个音，算 1.5：比「漏一个又多一个」便宜，比「少听一个」贵；说得短的算 0.3 */
const ODD = 1.5, FREE = 1e-3, BRIEF = 0.3;
/** 对上的不到这么多，打的字也多半对不上：是另一句话，不一个一个标 */
const FAR = 0.4;
interface Step { from: number; i: number; op: 'hit' | 'miss' | 'extra' | 'form' | 'odd' | 'short' }
interface Node { /** 打的字里第几个 */ at: number; edges: { t: Tok; to: number; s: number; e: number }[] }
/** 一个字一个字统一写法，标点是空的。数字中间的标点：「2、3」留着，不然跟 23 分不开；「1,000」「10:30」「03-05」不要 */
const DIG = new RegExp(DIGITS), dig = (c = '') => DIG.test(c);
function flatten(cs: string[]): string[] {
  return cs.map((c, i) => {
    if (dig(cs[i - 1]) && dig(cs[i + 1])) {
      if (c === '.') return '.';
      if (/[、・,]/.test(c)) return c === ',' && /^\d{3}(?!\d)/.test(cs.slice(i + 1, i + 5).join('')) ? '' : '、';
    }
    return SKIP.test(c) && !DRAG.test(c) ? '' : fold(c);
  });
}
const plainForm = (s: string) => flatten([...s.normalize('NFKC')]).join('');
/** 片假名的词开头，跟前面的假名不连着念：「とウーロン」的ウ不是把と拖长 */
const starts = (c: string, before = '') => KATA.test(c) && !KATA.test(before) && !DRAG.test(before);
/** 「一ヶ月」「1ヵ月」「阿佐ケ谷」的小字，念か、が */
const small = (c: string, before = '', next = '') => /[ヶヵ]/.test(c) || (c === 'ケ' && (/\d/.test(before) || KANJI.test(before)) && KANJI.test(next));

interface Target { parts: Part[]; T: Tok[]; forms: Map<number, { f: string; to: number; colon?: true }[]>; nums: Map<number, { v: string; to: number }[]>; /** 每个音在哪一小句里 */ chunk: number[]; chunks: string[] }
function target(line: Pick<Line, 'ja' | 'kana' | 'ruby'>): Target {
  const parts: Part[] = [], T: Tok[] = [], forms: Target['forms'] = new Map(), nums: Target['nums'] = new Map(), chunk: number[] = [], chunks = [''];
  const put = <V,>(m: Map<number, V[]>, k: number, x: V) => { m.set(k, [...m.get(k) ?? [], x]); }, form = (from: number, to: number, xs: string[]) => { for (const f of new Set(xs.map(plainForm))) if (f && to > from) put(forms, from, { f, to }); };
  let v: string | undefined, text = '';
  /** 第几个字（不算换行点）从第几个音开始 */
  const tokAt: number[] = [];
  const mark = (w: string, from: number) => { for (let k = 0; k < w.length; k++) tokAt[text.length + k] = k ? -1 : from; text += w; chunks[chunks.length - 1] += w; };
  const push = (ts: Tok[]) => { for (const t of ts) { T.push(t); chunk.push(chunks.length - 1); } };
  // 没标读音又有汉字的（自己加的一句），整句当成一块
  const marked = line.ruby ?? (/[\u4e00-\u9fff々0-9A-Za-z]/.test(line.ja) && line.kana && !KANJI.test(line.kana) ? `{${line.ja}|${line.kana}}` : line.ja);
  const all = rubyParts(marked);
  all.forEach((x, xi) => {
    if (typeof x === 'string') {
      const cs = [...x], prev = all[xi - 1], next = all[xi + 1];
      cs.forEach((c, n) => {
        const back = cs[n - 1] ?? (Array.isArray(prev) ? prev[0].at(-1) : ''), fore = cs[n + 1] ?? (Array.isArray(next) ? next[0][0] : undefined);
        if (starts(c, back)) v = undefined;
        const from = T.length, last = fore === undefined || SKIP.test(fore), before = cs.slice(0, n).reverse().find((y) => !DRAG.test(y));
        const t = small(c, back, fore) ? { out: [{ k: 'か', raw: c, alt: 'がけ', part: parts.length }] as Tok[], v: 'a' } : toks(c, parts.length, HIRA.test(c), v);
        // 「3-5-8」念成「さんのごのはち」：の打不打都行
        if (/[-‐−－]/.test(c) && Array.isArray(prev) && !n) t.out.unshift({ k: 'の', raw: 'の', loose: true, part: parts.length });
        for (const k of t.out) {
          if ((k.long && (DRAG.test(c) || /[ぁぃぅぇぉ]/.test(c)) && !!before && HIRA.test(before)) || (k.k === 'っ' && last)) k.loose = true;
          if (k.k === 'い' && fore === 'う') k.alt = 'ゆ'; // 「という」念「とゆう」
        }
        const cutHere = SKIP.test(c) && !DRAG.test(c);
        if (cutHere && chunks.at(-1)) chunks.push('');
        // 「1.5」的点念「てん」，打成点也行
        if (/[.．]/.test(c) && Array.isArray(prev) && Array.isArray(next) && cs.length === 1) t.out.push(...toks('てん', parts.length, false).out.map((k) => ({ ...k, loose: true as const })));
        parts.push({ text: c }); push(t.out); v = t.v;
        if (cutHere) { if (c !== BREAK) { tokAt[text.length] = from; text += c; } } else mark(c, from);
      });
      return;
    }
    const [base, read] = x, s0 = T.length, clean = base.normalize('NFKC'), ps = pieces(clean, read), split = ps.some((p) => p.kind === 'each');
    mark(base, s0);
    ps.forEach((p, n) => {
      const from = T.length;
      if (split) parts.push({ text: p.base, ...(p.read ? { read: p.read } : {}) }); else if (!n) parts.push({ text: base, read });
      if (p.kind === 'dash') { push([{ k: 'の', raw: 'の', loose: true, part: parts.length - 1 }]); v = undefined; return; }
      const t = toks(p.read, parts.length - 1, false, v); v = t.v;
      if (p.kind === 'each') for (const k of t.out) if (k.k === 'ー') k.loose = true;
      if (!plainForm(p.base)) for (const k of t.out) k.loose = true; // 「#7119」的 #，打的时候会被当成标点
      if (t.out[0] && ((/^行/.test(p.base) && /[いゆ]/.test(t.out[0].k)) || (/^言/.test(p.base) && t.out[0].k === 'い'))) t.out[0].alt = 'いゆ';
      push(t.out);
      if (p.kind === 'num') put(nums, from, { v: valueOf(p.base), to: T.length }); else form(from, T.length, [p.base]);
    });
    // 「119番」按数字一个个念、整个念，两种都有人说
    let i = s0; for (let n = 0; n < ps.length;) {
      if (ps[n].kind !== 'each') { i += toks(ps[n].read, 0, false).out.length + (ps[n].kind === 'dash' ? 1 : 0); n++; continue; }
      let e = n, d = '', to = i; while (ps[e]?.kind === 'each') { d += ps[e].base; to += toks(ps[e].read, 0, false).out.length; e++; }
      if (d.length <= 3 && d[0] !== '0') form(i, to, numReads(Number(d)));
      i = to; n = e;
    }
    if (ps.length > 1 || !ps[0].kind) form(s0, T.length, [clean]);
  });
  // 「12時半」打成「12:30」
  for (const m of text.matchAll(/(\d+)時(?:(\d+)分|(半))?/g)) {
    const from = tokAt[m.index], end = m.index + m[0].length, to = end >= text.length ? T.length : tokAt[end];
    if (from >= 0 && to >= 0) put(forms, from, { f: m[1] + (m[3] ? '30' : (m[2] ?? '0').padStart(2, '0')), to, colon: true });
  }
  for (const m of text.matchAll(FILLER)) { const from = tokAt[m.index], end = m.index + m[0].length, to = end >= text.length ? T.length : tokAt[end]; for (let i = from; i >= 0 && i < to; i++) Object.assign(T[i], { loose: true, filler: true }); }
  return { parts, T, forms, nums, chunk, chunks };
}

export function match(line: Pick<Line, 'ja' | 'kana' | 'ruby'>, input: string, readings: Readings = () => undefined): Match {
  const { parts, T, forms, nums, chunk, chunks } = target(line), n = T.length;

  /* 打的字。没有日文键盘，用罗马字打的也认 */
  const text = input.normalize('NFKC').trim(), roma = !/[\u3041-\u30fa\u3400-\u9fff]/.test(text) && /[a-z]{3}/i.test(text);
  const latin = new Set([...forms.values()].flat().map((x) => x.f)), asKana = roma && !latin.has(plainForm(text)) ? kanaOf(text) : '';
  const cs = [...(asKana || text)], m = cs.length, flat = flatten(cs), blank = !flat.some(Boolean);
  const nodes: Node[] = cs.map((_, i) => ({ at: i, edges: [] })); nodes.push({ at: m, edges: [] });
  const order: number[] = [], sound = T.map((t) => t.k).join('');
  /** 知道念什么的字，不用猜 */
  const sure = new Set<number>();
  let was: string | undefined;
  cs.forEach((c, j) => {
    order.push(j);
    if (!flat[j] || /[、.]/.test(flat[j])) { nodes[j].edges.push({ t: { k: '', raw: c, part: 0 }, to: j + 1, s: j, e: j + 1 }); was = undefined; return; }
    if (starts(c, cs[j - 1])) was = undefined;
    const k = fold(c), long = drags(k, was) ? was : undefined, prev = cs.slice(0, j).reverse().find((y) => !DRAG.test(y)), ka = small(c, cs[j - 1], cs[j + 1]);
    nodes[j].edges.push({ t: { k: ka ? 'か' : k, raw: c, part: 0, ...(ka ? { alt: 'がけ' } : {}), ...(long ? { long } : {}), ...(DRAG.test(c) && prev && !KATA.test(prev) ? { loose: true } : {}) }, to: j + 1, s: j, e: j + 1 });
    if (!long) was = VOWEL.get(ka ? 'か' : k);
    const lone = dig(c) && !dig(cs[j - 1]) && !dig(cs[j + 1]);
    for (let len = 1; len <= 8 && j + len <= m; len++) {
      const w = cs.slice(j, j + len).join(''), abc = /^[a-z]+$/i.test(w) && !/[a-z]/i.test(cs[j - 1] ?? '') && !/[a-z]/i.test(cs[j + len] ?? '');
      const xs = KANJI.test(c) ? [...(readings(w) ?? []), ...(KNOWN[w] ?? [])] : lone && len === 1 && /\d/.test(c) ? KNOWN[NUM[Number(c)]] ?? [] : abc ? LATIN[w.toLowerCase()] ?? [] : [];
      if (xs.length) for (let q = 0; q < len; q++) sure.add(j + q);
      // 一个字常有十几种念法：这句里有的才试；一种都没有，留头两种当它念错的
      const all = [...new Set(xs)], fit = all.filter((r) => sound.includes([...r].map(fold).join('')));
      for (const r of len > 1 ? all.slice(0, 4) : fit.length ? fit : all.slice(0, 2)) {
        const t = toks(r, 0, false, undefined); let at = j;
        t.out.forEach((tok, q) => { const end = q === t.out.length - 1, to = end ? j + len : nodes.push({ at: j, edges: [] }) - 1; if (!end) order.push(to); nodes[at].edges.push({ t: tok, to, s: j, e: j + len }); at = to; });
        was = t.v;
      }
    }
  });
  order.push(m);

  const W = n + 1, cost = new Float64Array(nodes.length * W).fill(Infinity), back: (Step | undefined)[] = new Array(nodes.length * W);
  const go = (to: number, i: number, c: number, s: Step) => { const k = to * W + i; if (c < cost[k] - 1e-9) { cost[k] = c; back[k] = s; } };
  /** 从第 j 个字起正好写着 f，返回写到哪 */
  const reads = (j: number, f: string) => { let q = j, p = 0; while (q < m && p < f.length && (flat[q] === '' ? p > 0 : f.startsWith(flat[q], p))) { p += flat[q].length; q++; } return p === f.length ? q : -1; };
  /** 垫话旁边多打的「っ」「ー」 */
  const aside = (t: Tok, i: number) => 'っーえあうん'.includes(t.k) && (!!T[i - 1]?.filler || !!T[i]?.filler);
  const lightly = (t: Tok, i: number) => (!!t.loose && (!i || !!T[i - 1].free)) || aside(t, i);
  /** 从第 i 个音起，录音里说的是哪几个短的 */
  const briefs = T.map((_, i) => SHORT.filter(([said]) => sound.startsWith(said, i)).map(([said, full]): [number, string] => [said.length, full]));
  briefs.push([]);
  cost[0] = 0;
  for (const at of order) for (let i = 0; i <= n; i++) {
    const c = cost[at * W + i]; if (c === Infinity) continue;
    const { edges } = nodes[at];
    if (i < n) go(at, i + 1, c + (T[i].loose ? FREE : 1), { from: at, i, op: 'miss' });
    for (const e of edges) {
      if (!e.t.k) { go(e.to, i, c, { from: at, i, op: 'hit' }); continue; }
      go(e.to, i, c + (lightly(e.t, i) ? FREE : 1), { from: at, i, op: 'extra' });
      if (i < n && same(T[i], e.t)) go(e.to, i + 1, c + (e.e - e.s > 1 || KANJI.test(cs[e.s]) ? FREE / 10 : 0), { from: at, i, op: 'hit' });
    }
    if (at >= m) continue;
    for (const { f, to, colon } of forms.get(i) ?? []) { const j = reads(at, f); if (j > 0 && (!colon || cs.slice(at, j).includes(':'))) go(j, to, c + FREE / 20, { from: at, i, op: 'form' }); }
    if (nums.has(i) && dig(cs[at]) && !(dig(cs[at - 1] ?? '') && flat[at - 1])) {
      let j = at; while (j < m && (dig(cs[j]) || (flat[j] === '' && /[,\s]/.test(cs[j]) && dig(cs[j + 1] ?? '')))) j++;
      const run = cs.slice(at, j).filter((_, q) => flat[at + q]).join('');
      for (const { v, to } of nums.get(i)!) if (valueOf(run) === v) go(j, to, c + FREE / 20, { from: at, i, op: 'form' });
    }
    if (briefs[i].length && HIRA.test(cs[at])) for (const [len, full] of briefs[i]) {
      const j = reads(at, full); if (j > 0 && !(full === 'てい' && flat[j] === 'い')) go(j, i + len, c + BRIEF, { from: at, i, op: 'short' });
    }
    if (KANJI.test(cs[at]) && !sure.has(at)) for (let s = 1; s <= 4 && i + s <= n; s++) go(at + 1, i + s, c + ODD + s * FREE, { from: at, i, op: 'odd' });
  }

  /* 走回去，看哪里没对上 */
  const lost = new Array<boolean>(n).fill(false), as = new Array<Bit['as']>(m), brief = new Set<number>();
  let met = 0, wrong = 0, far = false;
  for (let at = m, i = n; at || i;) {
    const s = back[at * W + i]; if (!s) break;
    if (s.op === 'miss') { if (!T[s.i].loose) lost[s.i] = true; } else if (s.op !== 'extra' && s.op !== 'odd') met += i - s.i;
    if (s.op === 'short') brief.add(s.i);
    if (s.op === 'extra' || s.op === 'odd') { const e = nodes[s.from].edges.find((x) => x.to === at) ?? nodes[s.from].edges[0]; if (s.op === 'odd' || !lightly(e.t, s.i)) for (let q = e.s; q < (s.op === 'odd' ? e.s + 1 : e.e); q++) { as[q] = s.op; } }
    at = s.from; i = s.i;
  }
  cs.forEach((_, j) => { if (as[j]) wrong++; });
  const wrote = flat.filter(Boolean).length;
  if (!blank && n && met / n < FAR && wrong / wrote > 0.5) { far = true; T.forEach((t, i) => { lost[i] = !t.loose; }); cs.forEach((_, j) => { if (flat[j]) as[j] = 'extra'; }); brief.clear(); }
  T.forEach((t, i) => { if (lost[i]) parts[t.part].miss = true; });
  const bits: Bit[] = [];
  cs.forEach((c, j) => { const last = bits.at(-1), x = !flat[j] ? last?.as : as[j]; if (last && last.as === x) last.text += c; else bits.push({ text: c, ...(x ? { as: x } : {}) }); });
  /** 光一个「ー」「っ」看不出是哪里，带上前一个音 */
  const missed: string[] = [];
  for (let i = 0; i < n; i++) {
    if (!lost[i] || T[i].loose) continue;
    let s = i, e = i; while (e + 1 < n && lost[e + 1] && !T[e + 1].loose) e++;
    if (e - s < 2) while (s > 0 && (T[s].long || /[っゃゅょー]/.test(T[s].k))) s--;
    missed.push(T.slice(s, e + 1).map((t) => t.raw).join('')); i = e;
  }
  const bare = (b: Bit) => b.text.replace(/[\s\p{P}]/gu, ''), extra = bits.filter((b) => b.as === 'extra').map(bare), odd = bits.filter((b) => b.as === 'odd').map(bare);
  const short = [...new Set([...brief].sort((a, b) => a - b).map((i) => chunks[chunk[i]]))];
  // 挨着的、一样的合成一截
  const answer: Part[] = [];
  for (const p of parts) { const last = answer.at(-1); if (last && last.read === undefined && p.read === undefined && last.miss === p.miss) last.text += p.text; else answer.push({ ...p }); }
  return { blank, ok: !blank && !missed.length && !extra.length && !odd.length && !short.length, answer, typed: bits, missed, extra, odd, short, far };
}
/** 只看怎么念：两句话是不是同一句 */
export const plainKana = (l: Pick<Line, 'ja' | 'kana' | 'ruby'>) => toks(l.ruby?.includes('{') ? rubyParts(l.ruby).map((x) => (typeof x === 'string' ? x : x[1])).join('') : l.kana || l.ja, 0, false).out.filter((t) => t.k !== 'ー').map((t) => t.k).join('');
