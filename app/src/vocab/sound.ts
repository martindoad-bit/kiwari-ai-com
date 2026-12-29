// 【系统：单词】两个词听着像不像。从【出题】的 steps/word-quiz.ts 搬来的，那边将来要删。先读 docs/系统.md。
/** 中文母语的人看得懂汉字，难在听不出音：清浊、长短、っ、ん、な行ら行，差一点就混。纯函数，测试在 sound.test.ts */
/** 一拍：辅音、元音。んっー 三样记在辅音上，没有元音。n 是第几种拍子：一个词要跟一千个比，查表比拼字快 */
interface Beat { c: string; v: string; n: number }
const kinds = new Map<string, Beat>();
const beat = (c: string, v: string): Beat => { const k = `${c}|${v}`; let b = kinds.get(k); if (!b) kinds.set(k, b = { c, v, n: kinds.size }); return b; };
const ROWS: [string, string][] = [['', 'あいうえお'], ['k', 'かきくけこ'], ['g', 'がぎぐげご'], ['s', 'さしすせそ'], ['z', 'ざじずぜぞ'], ['t', 'たちつてと'], ['d', 'だぢづでど'], ['n', 'なにぬねの'], ['h', 'はひふへほ'], ['b', 'ばびぶべぼ'], ['p', 'ぱぴぷぺぽ'], ['m', 'まみむめも'], ['r', 'らりるれろ']];
const ODD: Record<string, string> = { し: 'sh', ち: 'ch', つ: 'ts', じ: 'j', ぢ: 'j', づ: 'z', ふ: 'f' };
const KANA = new Map<string, Beat>([
  ...ROWS.flatMap(([c, row]) => [...row].map((k, i): [string, Beat] => [k, beat(ODD[k] ?? c, 'aiueo'[i])])),
  ['や', beat('y', 'a')], ['ゆ', beat('y', 'u')], ['よ', beat('y', 'o')], ['わ', beat('w', 'a')], ['を', beat('', 'o')], ['ゔ', beat('b', 'u')], ['ん', beat('N', '')], ['っ', beat('Q', '')],
]);
const LONG = beat('R', '');
const SMALL: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };
/** 接在后面听着是拖长一拍的：おう、おお、えい、ええ、うう、いい、ああ */
const DRAWN = new Set(['ou', 'oo', 'ei', 'ee', 'uu', 'ii', 'aa']);
/** 一个词的几拍。同音的写法算一样：づ＝ず、おお＝おう。算过的留着：出一道题要跟两千个词比 */
const done = new Map<string, Beat[]>();
export function beatsOf(kana: string): Beat[] {
  let out = done.get(kana); if (out) return out; done.set(kana, out = []);
  for (const k of kana.normalize('NFKC').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))) {
    const last = out.at(-1), small = SMALL[k], b = KANA.get(k);
    if (k === 'ー') { if (last) out.push(LONG); } else if (small) {
      // きょ、しゅ 跟前面合成一拍；ティ、ファ 只换元音
      if (last) out[out.length - 1] = beat(/[ゃゅょ]/.test(k) && !/^(sh|ch|j)$/.test(last.c) ? `${last.c}y` : last.c, small);
    } else if (b) out.push(last && !b.c && DRAWN.has((last.v || (last.c === 'R' ? out.at(-2)?.v ?? '' : '')) + b.v) ? LONG : b);
  }
  return out;
}
/** 容易听混的辅音：清浊、き和きゃ、な行ら行だ行、し和ひ、つ和ち和す */
const CLOSE = new Set('k-g s-z sh-j t-d ch-j h-b h-p b-p ts-z z-j s-sh t-ch t-ts ts-ch ts-s n-r r-d n-m sh-hy sh-h h-f f-b -h -y -w k-ky g-gy n-ny h-hy b-by p-py m-my r-ry ky-gy hy-by by-py ny-ry ky-ch gy-j by-y ky-y ry-y my-y ny-y hy-y gy-y'.split(' ').flatMap((x) => [x, x.split('-').reverse().join('-')]));
const EXTRA = new Set(['N', 'Q', 'R']);
const costs: number[][] = [];
/** 一拍换成另一拍要多少。拍子就一百多种，算过的留着 */
const swap = (a: Beat, b: Beat): number => (costs[a.n] ??= [])[b.n] ??= costOf(a, b);
const costOf = (a: Beat, b: Beat): number => {
  if (EXTRA.has(a.c) || EXTRA.has(b.c)) return a.c === b.c ? 0 : EXTRA.has(a.c) && EXTRA.has(b.c) ? 0.35 : 0.8;
  return Math.min(1, (a.c === b.c ? 0 : CLOSE.has(`${a.c}-${b.c}`) ? 0.25 : 0.6) + (a.v === b.v ? 0 : 0.5));
};
/** 多一拍、少一拍。んっー 本来就最听不出来；びよう 里的 び 接着 よ，听着就是 びょ */
const drop = (xs: Beat[], i: number) => (EXTRA.has(xs[i].c) || (xs[i].v === 'i' && xs[i + 1]?.c === 'y') ? 0.35 : 1);
/** 过了这个，算读音像 */
export const LIKE = 0.55;
/** 0 到 1 多一点：1 是一模一样。开头一样、拍数一样的更像 */
export function sounds(a: Beat[], b: Beat[]): number {
  // 拍数差得太多的，像不了，不用细算
  if (!a.length || !b.length || (Math.abs(a.length - b.length) * 0.35) / Math.max(a.length, b.length) > 1 - LIKE + 0.1) return 0;
  const less = b.map((_, j) => drop(b, j)); let row = [0]; for (const [j, d] of less.entries()) row.push(row[j] + d);
  for (let i = 0; i < a.length; i++) { const one = drop(a, i), next = [row[0] + one]; for (let j = 0; j < b.length; j++) next.push(Math.min(row[j] + swap(a[i], b[j]), row[j + 1] + one, next[j] + less[j])); row = next; }
  return 1 - row[b.length] / Math.max(a.length, b.length) + (swap(a[0], b[0]) ? 0 : 0.1) + (a.length === b.length ? 0.05 : 0);
}
/** 听着一样不一样，比这个 */
export const keyOf = (xs: Beat[]) => xs.map((x) => x.n).join('.');
