import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Vocab, Word } from './data';
import { again, ask, idOf, keyOf, lesson, waysOf, type Q, type Way } from './ask';
import { bent, BLANK, gapOf } from './gap';
import { hasKanji, yomi } from './look';
import { near, senses, TALK } from './near';
import { beatsOf, keyOf as soundOf, sounds } from './sound';
import { posed, posOf } from './pos';
import { SPARE, suitOf } from './suit';
import { brief } from './wrong';
import { all, boxOf, ids, mem } from './vocab.fixture';

const none = boxOf(), must = (q: Q | null): Q => { expect(q).toBeTruthy(); return q!; }, get = (id: string, way: Way, seed = 'a') => must(ask(id, all, none, seed, { way }));
/** 意思有一个写得一样 */
const share = (a: Word, b: Word) => senses(a.zh).some((s) => senses(b.zh).includes(s)), sound = (w: Word) => soundOf(beatsOf(w.kana));
const text = (q: Q) => q.opts.map((o) => o.ja ?? o.zh!), right = (q: Q) => q.opts.findIndex((o) => o.right);

describe('三种问法轮着来', () => {
  it('有汉字的考读音，没有的、整句招呼的例句挖空；放不出声的手机不出听音', () => {
    for (const id of ['お願いします', 'お疲れさまでした', '確かに']) expect(waysOf(all, all.words[id]), id).toEqual(['ear', 'zh', 'gap']); for (const id of ['了解', '久しぶり']) expect(waysOf(all, all.words[id]), id).toEqual(['ear', 'zh', 'read']);
    expect(waysOf(all, all.words.会社)).toEqual(['ear', 'zh', 'read']); expect(waysOf(all, all.words.レシート)).toEqual(['ear', 'zh', 'gap']);
    expect(waysOf(all, all.words.会社, () => false)).toEqual(['zh', 'read']); expect(must(ask('会社', all, none, 'a', { way: 'ear', can: () => false })).k).not.toBe('ear');
    expect(ids.filter((id) => waysOf(all, all.words[id]).length !== 3)).toEqual([]);
  });
  it('接着上一回的往下轮；头一回听音；老记录里认不出问法的，也从听音起', () => {
    const k = (last: string, id = '会社', can?: () => boolean) => must(ask(id, all, boxOf({ [keyOf(id)]: mem({ tries: [{ day: 1, g: 3, k: last }] }) }), 'a', { can })).k;
    expect(must(ask('会社', all, none, 'a')).k).toBe('ear'); expect([k('ear'), k('zh'), k('read'), k('')]).toEqual(['zh', 'read', 'ear', 'ear']);
    expect([k('zh', 'レシート'), k('gap', 'レシート')]).toEqual(['gap', 'ear']); expect([k('read', '会社', () => false), k('ear', '会社', () => false)]).toEqual(['zh', 'zh']);
  });
  it('答错了换一样再来；题上带着 w: 的编号，两种写法都认', () => {
    const q = get('会社', 'ear'); expect(q.id).toBe('w:会社'); expect(must(again(q, all, 'b')).k).toBe('zh'); expect(must(again({ id: q.id, k: 'read' }, all, 'b')).k).toBe('ear');
    expect(must(ask('w:会社', all, none, 'a'))).toEqual(must(ask('会社', all, none, 'a'))); expect(idOf(keyOf('会社'))).toBe('会社');
  });
  it('没有这个词给 null；同一个 seed 不变，换了会换', () => {
    for (const x of ['没有这个词', 'constructor']) { expect(ask(x, all, none, 'a')).toBeNull(); expect(again({ id: x, k: 'ear' }, all, 'a')).toBeNull(); }
    for (const way of ['ear', 'zh', 'read'] as Way[]) { expect(get('会社', way)).toEqual(get('会社', way)); expect(new Set([...'abcdefgh'].map((s) => text(get('会社', way, s)).join())).size, way).toBeGreaterThan(3); }
  });
});

describe('学新词', () => {
  const five = ['会社', 'レシート', '病院', '待つ', '切符'];
  it('每个词每样各一回；同一个词不挨着；一轮里问法岔开', () => {
    for (const s of 'abcdef') {
      const qs = lesson(five, all, s); expect(qs).toHaveLength(15); for (const id of five) expect(qs.filter((q) => q.id === keyOf(id)).map((q) => q.k).sort()).toEqual([...waysOf(all, all.words[id])].sort());
      qs.forEach((q, i) => { for (const x of qs.slice(i + 1, i + 3)) expect(x.id, s).not.toBe(q.id); }); expect(new Set(qs.slice(0, 5).map((q) => q.k)).size).toBeGreaterThan(2);
    }
  });
  it('放不出声的，每个词两回；一个词也行；没有的词跳过', () => { expect(lesson(five, all, 'a', { can: () => false }).map((q) => q.k)).not.toContain('ear'); expect(lesson(['会社'], all, 'a')).toHaveLength(3); expect(lesson(['没有'], all, 'a')).toEqual([]); });
});

describe('例句挖空', () => {
  it('要挖空的词全挖得了；挖干净了，标读音的那份也挖了；写了变形的，句子里真有', () => {
    for (const id of ids.filter((x) => waysOf(all, all.words[x]).includes('gap'))) { const g = gapOf(all, all.words[id])!; expect(g, id).toBeTruthy(); for (const x of [g.ja, ...(g.ruby ? [g.ruby.replaceAll('\u200b', '')] : [])]) { expect(x, id).toContain(BLANK); expect(x, id).not.toContain(g.fill); } }
    for (const [id, row] of Object.entries(bent)) { const [fill, ...xs] = Object.entries(row), w = all.words[id]; expect(w?.ex.ja, id).toContain(fill[0]); expect(gapOf(all, w)!.wrong, id).toHaveLength(4); for (const [ja, from] of xs) expect(share(w, all.words[Object.keys(from)[0]]), `${id} ${ja}`).toBe(false); }
  });
});

const by = <T,>(f: (w: Word) => T) => { const m = new Map<T, Word[]>(); for (const w of [...Object.values(all.words), ...SPARE]) m.set(f(w), [...(m.get(f(w)) ?? []), w]); return m; };
describe('2000 个词，三种问法全出一遍', () => {
  const kana = by(yomi), heard = by(sound), zhs = new Map<string, Word[]>();
  for (const w of [...Object.values(all.words), ...SPARE]) { let s = ''; for (const p of senses(w.zh)) { s = s ? `${s}；${p}` : p; zhs.set(s, [...(zhs.get(s) ?? []), w]); } }
  for (const way of ['ear', 'zh', 'gap', 'read'] as Way[]) it(way, () => {
    const at = [0, 0, 0, 0]; let long = 0, short = 0, mid = 0, n = 0;
    for (const id of ids) {
      const w = all.words[id]; if (!waysOf(all, w).includes(way)) continue; n++;
      const q = get(id, way), t = text(q), r = right(q), why = `${id}：${t}`;
      // 四个，不重样，一个对；对的那个就是它
      expect(new Set(t).size, why).toBe(4); expect(q.opts.filter((o) => o.right), why).toHaveLength(1); expect(t.every((x) => x.trim()), why).toBe(true); expect(q.right.ja).toBe(w.ja);
      expect(t[r], why).toBe(way === 'ear' ? brief(w) : way === 'gap' ? gapOf(all, w)!.fill : yomi(w));
      // 没有两个都对。错的那个按写法找回是哪个词：好几个词写法一样的，有一个说得过去就算
      if (way === 'ear') for (const x of t.filter((_, i) => i !== r)) expect(zhs.get(x)!.some((y) => !near(w, y) && !share(w, y) && sound(w) !== sound(y) && !heard.get(sound(w))!.some((z) => share(y, z) || near(y, z))), `${why} ${x}`).toBe(true);
      if (way === 'zh' || (way === 'gap' && !bent[id])) for (const x of t.filter((_, i) => i !== r)) { expect(kana.get(x)!.some((y) => !near(w, y) && !share(w, y) && sound(w) !== sound(y)), `${why} ${x}`).toBe(true); if (way === 'gap') expect(q.text!.ja, why).not.toContain(x); }
      // 日文的选项只有假名：看见汉字就猜中了
      if (way !== 'ear') for (const x of t) expect(hasKanji(x), why).toBe(false);
      // 招呼话只跟招呼话摆
      if (way === 'zh' && TALK.has(id) && id !== 'オッケー') expect(t.every((x) => kana.get(x)!.some((y) => TALK.has(y.id))), why).toBe(true);
      const wrong = t.filter((_, i) => i !== r).map((x) => x.length); at[r]++; if (wrong.every((x) => x < t[r].length)) long++; if (wrong.every((x) => x > t[r].length)) short++;
      if (way !== 'ear') { const sum = t.map((a) => t.reduce((s, b) => s + (a === b ? 0 : sounds(beatsOf(a), beatsOf(b))), 0)); if (sum.every((x, i) => i === r || x < sum[r] - 1e-6)) mid++; }
    }
    // 对的那个不老是最长、最短的，不老是跟别的都像的（随便挑一个是四分之一），也不老在同一格
    for (const x of [long, short]) expect(x / n).toBeLessThan(0.15); expect(mid / n).toBeLessThan(0.34); for (const x of at) expect(x / n).toBeGreaterThan(0.2);
  }, 240000);
  // 给人念一遍用，平常不跑：SPREAD=50 npx vitest run src/vocab/ask.test.ts，每种问法抽 50 道，写在 /tmp/单词的题.txt
  it.runIf(process.env.SPREAD)('抽出来看', () => {
    const out: string[] = [], n = Number(process.env.SPREAD);
    for (const way of ['ear', 'zh', 'read', 'gap'] as Way[]) { const xs = ids.filter((id) => waysOf(all, all.words[id]).includes(way)); for (let i = 0; i < n; i++) { const q = get(xs[Math.floor(((i + 0.37) * xs.length) / n)], way, `看${i}`); out.push(`${way}　${q.hear?.ja ?? q.text?.ja ?? ''}${q.zh ? `【${q.zh}】` : ''}　${text(q).map((x, k) => `${k + 1}${x}`).join(' ')}　　　${right(q) + 1}`); } }
    writeFileSync('/tmp/单词的题.txt', out.join('\n'));
  }, 120000);
});
describe('一眼就排除的，不出', () => {
  const n = Number(process.env.SCAN) || 6, seeds = Array.from({ length: n }, (_, i) => `扫${i}`), kana = by(yomi), wrong = (q: Q) => q.opts.filter((o) => !o.right);
  it('写到的词都在词库里', () => { expect(posed().filter((x) => !Object.hasOwn(all.words, x))).toEqual([]); });
  // 换一批种子扫：SCAN=40 npx vitest run src/vocab/ask.test.ts -t 一眼
  it('星期几、几号、几个、几点、号码、百千万：四个都是一套里的', () => {
    const zh = by((w) => w.zh); expect(zh.size).toBeGreaterThan(1990);
    for (const id of ids) { const w = all.words[id], suit = suitOf(w); if (!suit) continue; for (const s of seeds) for (const way of ['ear', 'zh'] as Way[]) {
      const q = get(id, way, s); for (const o of wrong(q)) { const from = way === 'zh' ? kana.get(o.ja!)! : [...Object.values(all.words), ...SPARE].filter((x) => brief(x) === o.zh || x.zh.startsWith(o.zh!)); expect(from.some((x) => suitOf(x) === suit), `${id} ${way} ${o.ja ?? o.zh}`).toBe(true); }
    } }
    expect(text(get('119番', 'ear')).sort()).toEqual(['110', '117', '118', '119']);
  }, 240000);
  it('例句补空：空里是副词的，错的也是副词；动词、形容词、日子都一样。凑不够的就这么几个', () => {
    const few = new Set<string>();
    for (const id of ids) { const w = all.words[id]; if (bent[id] || !waysOf(all, w).includes('gap')) continue; for (const s of seeds) for (const o of wrong(get(id, 'gap', s))) if (!kana.get(o.ja!)!.some((x) => posOf(x) === posOf(w))) few.add(id); }
    for (const id of ['もしかして', 'なんとか', 'できれば', 'たまたま']) expect(few.has(id), id).toBe(false); expect([...few].sort()).toEqual(['かもしれない', 'こちら', 'こんな', 'オッケー']);
  }, 240000);
  it('一样的字有两个念法的，考读音的时候带上中文', () => { expect(get('入れる（はいれる）', 'read').zh).toBe(all.words['入れる（はいれる）'].zh); expect(get('会社', 'read').zh).toBeUndefined(); });
});
it('词库小、凑不出三个错的，有几个给几个，不会卡住', () => { const few: Vocab = { books: [], words: { 会社: all.words.会社, 病院: all.words.病院 } }; expect(ask('会社', few, none, 'a', { way: 'zh' })!.opts.length).toBe(2); });
