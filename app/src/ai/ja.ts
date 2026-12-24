/** AI 写的日文：读音跟汉字写在一起，「{袋|ふくろ}は{要|い}りません」。这里拆开、查对、切好换行的地方。纯函数，测试在 ja.test.ts */
import { BREAK, rubyParts } from '../ui/text';

export interface Ja {
  ja: string;
  /** 带读音、带换行点的写法，给 ui 的 Ja 用 */
  ruby: string;
  /** 整句假名。有汉字没标读音的，不给：缺一半比没有更糟 */
  read?: string;
}
const HAN = /[\u4e00-\u9fff々〆]/, KANA = /^[ぁ-んァ-ヶー]+$/, MARK = /\{([^{}|]+)\|([^{}|]+)\}/g;
/** 只有简体中文才有的字。混进来就不是日文，是它把中文填错了地方 */
const CN = /[这们吗么说请谢给让还过时见问对话东车两为从买卖药进远长门关间题头觉听读现红级纸约应该欢饭钱错认识边难么样儿呢啊]/;

/** 写成「袋（ふくろ）」「7時（しちじ）」的读音，改成标在汉字上。数字连着单位一起；只用在日文里，中文里会把前面的中文也带上 */
const paren = (s: string) => s.replace(/([0-9０-９\u4e00-\u9fff々〆ヶ]*[\u4e00-\u9fff々〆][0-9０-９\u4e00-\u9fff々〆ヶ]*)[（(]([ぁ-んー]+)[)）]/g, '{$1|$2}');
/** 全角的括号改成一种写法；星号、井号去掉；「」里的日文，括号里的读音标到汉字上 */
export const tidy = (s: string) => s.replace(/[｛]/g, '{').replace(/[｝]/g, '}').replace(/[｜]/g, '|').replace(/\{\{/g, '{').replace(/\}\}/g, '}').replace(/\u200b/g, '')
  .replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/「[^「」]*」/g, paren).trim();

/** 只留汉字，不要读音 */
export const bare = (s: string) => tidy(s).replace(MARK, '$1');

/** 只有汉字、没标读音，也认得是日文的：回一句「大丈夫？」「了解！」「3時？」很平常 */
const SHORT = /^(大丈夫|了解|承知|結構|無理|絶対|本当|最高|残念|全部|一応|多分|当然|勿論|[0-9０-９]+[時分円日人個名番階回年月台本枚歳度割点匹杯冊泊])+$/;
/** 一句日文。标坏了、看不出是日文、混了中文的，返回 null */
export function readJa(raw: unknown): Ja | null {
  if (typeof raw !== 'string') return null;
  let s = paren(tidy(raw)).replace(/\s*\n\s*/g, '');
  const wrapped = /^[「『"“](.+)[」』"”]$/.exec(s); if (wrapped && !/[「」『』"“”]/.test(wrapped[1])) s = wrapped[1];
  s = s.replace(MARK, (_, base: string, read: string, at: number, all: string) => {
    if (!KANA.test(read) || !/[\u4e00-\u9fff々〆ヶ0-9０-９A-Za-z]/.test(base)) return base;
    // 「{要|いらない}らない」：送假名标了两遍，多的去掉。只重一个字的可能是真的（母は）
    const tail = /^[ぁ-ん]{2,}/.exec(all.slice(at + `{${base}|${read}}`.length))?.[0] ?? '';
    for (let n = Math.min(tail.length, read.length - 1); n > 1; n--) if (read.endsWith(tail.slice(0, n))) return `{${base}|${read.slice(0, -n)}}`;
    return `{${base}|${read}}`;
  });
  const parts = rubyParts(s), ja = parts.map((x) => (typeof x === 'string' ? x : x[0])).join('');
  // 读音里的假名也算：「{大丈夫|だいじょうぶ}？」整句只有汉字，可是标着读音
  if (/[{}|]/.test(ja) || CN.test(ja) || !(/[ぁ-んァ-ヶ]/.test(ja) || parts.some((x) => typeof x !== 'string') || SHORT.test(ja.replace(/[、。？！?!…\s]/g, '')))) return null;
  const whole = parts.every((x) => typeof x !== 'string' || !HAN.test(x));
  return { ja, ruby: breaks(s), ...(whole ? { read: parts.map((x) => (typeof x === 'string' ? x : x[1])).join('') } : {}) };
}
/** 在文节前面放换行点：标点后面；假名后面接着汉字、片假名的地方；「を」后面。「お願い」「ご利用」不拆开，断在「お」「ご」前面 */
export function breaks(marked: string): string {
  const cs = rubyParts(marked).flatMap((p): (string | [string, string])[] => (typeof p === 'string' ? [...p] : [p])), kind = (c?: string | [string, string]) => (c === undefined ? '' : typeof c !== 'string' ? 'x' : /[ぁ-ん]/.test(c) ? 'h' : /[ァ-ヶー]/.test(c) ? 'k' : /[、。！？!?…]/.test(c) ? 'p' : /[」』）)]/.test(c) ? 'c' : 'x');
  /** 第 i 个是「お」「ご」，后面那个词是它带着的 */
  const polite = (i: number) => (cs[i] === 'お' || cs[i] === 'ご') && kind(cs[i + 1]) === 'x' && (i === 0 || kind(cs[i - 1]) !== 'h' || /[はがをにでともの]/.test(String(cs[i - 1])));
  let out = '';
  cs.forEach((c, i) => {
    const was = kind(cs[i - 1]), now = kind(c), cut = i > 0 && now !== 'p' && now !== 'c' && (was === 'p' || cs[i - 1] === 'を' || polite(i) || (was === 'h' && !polite(i - 1) && (now === 'x' || (now === 'k' && c !== 'ー'))));
    out += `${cut ? BREAK : ''}${typeof c === 'string' ? c : `{${c[0]}|${c[1]}}`}`;
  });
  return out;
}

export type Piece = { zh: string } | { ja: Ja; /** 带着引号的 */ quoted: boolean };
/** 一行中文里夹着日文：「」里有假名的、标了读音的，都挑出来，点了能听 */
export function pieces(line: string): Piece[] {
  const out: Piece[] = [], zh = (s: string) => { if (!s) return; const l = out.at(-1); if (l && 'zh' in l) l.zh += s; else out.push({ zh: s }); };
  for (const x of tidy(line).split(/(「[^「」]*」|(?:\{[^{}|]+\|[^{}|]+\}[ぁ-んァ-ヶー]*)+)/)) {
    const quoted = x.startsWith('「') && x.endsWith('」'), j = quoted ? readJa(x.slice(1, -1)) : /^\{/.test(x) ? readJa(x) ?? null : null;
    if (j) out.push({ ja: j, quoted }); else zh(x.replace(MARK, '$1'));
  }
  return out;
}
/** 核对过的读音：[写法, 读音]，长的在前 */
export type Known = [string, string][];
export const knownIn = (ruby?: string): Known => [...new Map(rubyParts((ruby ?? '').replaceAll(BREAK, '')).filter((x): x is [string, string] => typeof x !== 'string'))].sort((a, b) => b[0].length - a[0].length);
/** 日文里没标读音的字，原句里有核对过的，就补上。旁边还连着别的汉字的不补：「薬」念くすり，「薬局」不是。标过的不动 */
export function fill(s: string, known: Known): string {
  if (!known.length) return s;
  return s.split(/(\{[^{}|]+\|[^{}|]+\})/).map((x) => {
    if (x.startsWith('{')) return x;
    for (const [base, read] of known) {
      const [head, tail] = [/^[\u4e00-\u9fff々0-9]/, /[\u4e00-\u9fff々0-9]$/];
      x = x.split(/(\{[^{}|]+\|[^{}|]+\})/).map((y) => (y.startsWith('{') ? y : y.split(base).reduce((out, z) => (tail.test(out) || head.test(z) ? `${out}${base}${z}` : `${out}{${base}|${read}}${z}`)))).join('');
    }
    return x;
  }).join('');
}
/** 念的时候给哪一种：短短一个词念假名，免得念错；整句念原样，「は」才念得对 */
export const voiceOf = (j: Ja) => (j.read && j.ja.length <= 6 && !/[、。！？!?]/.test(j.ja) && !/は/.test(j.read) ? j.read : j.ja);
/** 比两句是不是一样：不看标点、空格 */
export const flat = (s: string) => bare(s).normalize('NFKC').replace(/[\s\p{P}\p{S}]/gu, '');
