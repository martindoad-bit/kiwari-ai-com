import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CourseWord } from '../course';
import { beatsOf, LIKE, near, PICK, sounds, TALK, wordQuiz } from './word-quiz';

const word = (id: string, kana: string, zh: string, x: Partial<CourseWord> = {}): CourseWord => ({ id, ja: id, kana, zh, layer: 1, g: 1, set: '1-1', ex: { ja: '', zh: '', kana: '' }, ...x });
const book = (...xs: CourseWord[]) => Object.fromEntries(xs.map((x) => [x.id, x]));
const like = (a: string, b: string) => sounds(beatsOf(a), beatsOf(b)), SEEDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
/** 课程的词还没生成的时候，拿词典的头 1500 个当假数据 */
const real = new URL('../../site/content/course.json', import.meta.url), ready = existsSync(real);
const dict = JSON.parse(readFileSync(new URL('../../tools/words.json', import.meta.url), 'utf8')) as Record<string, { read?: string; zh?: string }>;
const words: Record<string, CourseWord> = ready ? (JSON.parse(readFileSync(real, 'utf8')) as { words: Record<string, CourseWord> }).words
  : book(...Object.entries(dict).filter(([, x]) => x.read && x.zh).slice(0, 1500).map(([id, x], i) => word(id, x.read!, x.zh!, i < 500 ? { set: `1-${Math.floor(i / 25)}` } : { layer: 2, g: 0, set: `w-${Math.floor(i / 25)}` })));
const ids = Object.keys(words), len = (s: string) => [...s].length;

describe('读音像不像', () => {
  it('中文母语的人容易听混的，都算像', () => { for (const [a, b] of [['かくにん', 'かんけい'], ['びょういん', 'びよういん'], ['おばさん', 'おばあさん'], ['きて', 'きって'], ['ここ', 'こうこう'], ['だめ', 'ため'], ['らく', 'なく'], ['しち', 'ひち'], ['ちかい', 'ちがい']]) expect(like(a, b), `${a} ${b}`).toBeGreaterThan(LIKE); });
  it('不沾边的不算', () => { for (const [a, b] of [['たべる', 'のむ'], ['びょういん', 'てがみ'], ['いく', 'ともだち']]) expect(like(a, b), `${a} ${b}`).toBeLessThan(LIKE); });
  it('写法不同、听着一样的是同一个音', () => { const k = (s: string) => beatsOf(s).map((x) => x.n).join(); for (const [a, b] of [['おおい', 'おうい'], ['つづく', 'つずく'], ['コーヒー', 'こおひい'], ['せんせい', 'せんせえ']]) expect(k(a), a).toBe(k(b)); expect(k('びょういん')).not.toBe(k('びよういん')); });
});

describe('意思挨不挨着', () => {
  const w = (id: string, zh: string) => word(id, 'あ', zh);
  it('两个都说得通的，不摆在一起', () => { for (const [a, b] of [[w('もらう', '得到'), w('いただく', '收下；吃')], [w('はい', '好；是的'), w('ええ', '嗯')], [w('開く', '开'), w('開ける', '打开')], [w('そろう', '到齐'), w('そろえる', '弄整齐')], [w('早め', '趁早'), w('早める', '提前')], [w('母', '妈妈'), w('お母さん', '母亲')], [w('終わる', '结束'), w('終了', '结束')], [w('電話', '电话'), w('電話する', '打电话')]]) expect(near(a, b), `${a.id} ${b.id}`).toBe(true); });
  it('从头念的时候挑出来的，不摆在一起', () => { const at = (id: string) => words[id] ?? w(id, id); for (const [a, b] of ['いえ いい', '寂しい 悲しい', 'それで それから', 'どんどん だんだん', 'このあと そのあと', 'とても 特に', '思い出 思い出す', '曇り 雲', '了解 頂戴', '恐れ入ります お邪魔します', '失礼します お願いします', 'エスカレーター エレベーター'].map((x) => x.split(' '))) expect(near(at(a), at(b)), `${a} ${b}`).toBe(true); });
  it('正好相反的、只差一点的可以：听错了才选错', () => { for (const [a, b] of [[w('行く', '去'), w('来る', '来')], [w('病院', '医院'), w('美容院', '美容院')], [w('上', '上面'), w('下', '下面')], [w('今週', '这周'), w('来週', '下周')]]) expect(near(a, b), `${a.id} ${b.id}`).toBe(false); });
});

describe('三个里选一个', () => {
  const small = book(word('病院', 'びょういん', '医院'), word('美容院', 'びよういん', '美容院', { set: '1-4' }), word('猫', 'ねこ', '猫'), word('手紙', 'てがみ', '信'), word('椅子', 'いす', '椅子'));
  it('音像的哪怕在别的张里，也先拿它；不够的从同一张里补', () => { for (const s of SEEDS) { const { opts } = wordQuiz(small, '病院', s); expect(opts).toHaveLength(3); expect(opts.find((o) => o.right)!.zh).toBe('医院'); expect(opts.map((o) => o.zh)).toContain('美容院'); } });
  it('听着一模一样的不拿来当错的；它的意思也算对，挨着它的也不要', () => { const b = book(word('早い', 'はやい', '（时间）早'), word('速い', 'はやい', '快'), word('急ぐ', 'いそぐ', '赶快'), word('赤い', 'あかい', '红'), word('高い', 'たかい', '贵；高')); for (const s of SEEDS) expect(wordQuiz(b, '早い', s).opts.map((o) => o.zh).sort()).toEqual(['早', '红', '贵'].sort()); });
  it('括号里的说明不写进选项；太长的只写头一个意思', () => { const b = book(word('降りる', 'おりる', '下（车；扶梯）'), word('猫', 'ねこ', '猫；小猫；很小的一只猫'), word('椅子', 'いす', '椅子')); expect(wordQuiz(b, '降りる', 'a').opts.find((o) => o.right)!.zh).toBe('下'); expect(wordQuiz(b, '猫', 'a').opts.find((o) => o.right)!.zh).toBe('猫；小猫'); });
  it('同一个 seed 不变，换了 seed 会换；没有这个词给空', () => { const id = ids[40]; expect(wordQuiz(words, id, 'a')).toEqual(wordQuiz(words, id, 'a')); expect(new Set(SEEDS.map((s) => JSON.stringify(wordQuiz(words, id, s)))).size).toBeGreaterThan(2); expect(wordQuiz(words, '没有这个词', 'a').opts).toEqual([]); expect(wordQuiz(words, 'constructor', 'a').opts).toEqual([]); });
});

describe(ready ? '课程的每一个词' : '词典的头 1500 个（课程的词还没来）', () => {
  it('三个不重样，一个对，不长；对的那个不老是最长的，也不老在同一格', () => {
    let longest = 0; const at = [0, 0, 0];
    for (const id of ids) {
      const { opts } = wordQuiz(words, id, 'x'), ok = opts.findIndex((o) => o.right), wrong = opts.filter((o) => !o.right); expect(opts, id).toHaveLength(3); expect(wrong, id).toHaveLength(2); expect(new Set(opts.map((o) => o.zh)).size, id).toBe(3); expect(opts.every((o) => o.zh.trim()), id).toBe(true);
      at[ok]++; if (wrong.every((o) => len(o.zh) < len(opts[ok].zh))) longest++;
    }
    // 三个里随便一个最长，是三分之一
    expect(longest / ids.length).toBeLessThan(0.34); for (const n of at) expect(n / ids.length).toBeGreaterThan(0.28);
  }, 60000);
  it.runIf(ready)('人挑的几个，课程里都有；写了寒暄的也都有', () => { for (const x of [...TALK, ...Object.entries(PICK).flatMap(([id, xs]) => [id, ...Object.keys(xs)])]) expect(words[x], x).toBeDefined(); for (const [id, xs] of Object.entries(PICK)) { const all = Object.keys(xs); expect(all.length, id).toBeGreaterThan(3); expect(all, id).not.toContain(id); } });
  it.runIf(ready)('听着一样的，三个里哪两个都不是；寒暄只跟寒暄摆在一起', () => {
    const keys = (w: CourseWord) => w.kana.split(/[・／/]/).map((k) => beatsOf(k).map((x) => x.n).join('.')), byZh = new Map<string, CourseWord[]>();
    // 选项只有中文，按中文找回是哪个词：写法是头几个意思接起来的
    for (const w of Object.values(words)) { let s = ''; for (const p of (w.zh.replace(/（[^（）]*）/g, '').trim() || w.zh.replace(/[（）]/g, '')).split(/[；;、，,／/]/).map((x) => x.trim()).filter(Boolean)) { s = s ? `${s}；${p}` : p; byZh.set(s, [...(byZh.get(s) ?? []), w]); } }
    for (const id of ids) for (const seed of ['a', 'b']) {
      const from = wordQuiz(words, id, seed).opts.filter((o) => !o.right).map((o) => byZh.get(o.zh)!), mine = keys(words[id]); expect(from, id).toHaveLength(2);
      // 同一个中文可能是好几个词的：都一样才算
      for (const xs of from) { expect(xs.every((x) => keys(x).some((k) => mine.includes(k))), id).toBe(false); expect(xs.some((x) => TALK.has(x.id) === TALK.has(id)), `${id} ${xs[0].zh}`).toBe(true); }
      expect(from[0].every((x) => from[1].every((y) => keys(x).some((k) => keys(y).includes(k)))), id).toBe(false);
    }
  }, 60000);
  // 给人从头念一遍用，平常不跑：SPREAD=1 npx vitest run src/steps/word-quiz.test.ts，写在 /tmp/词的选项.txt
  it.runIf(process.env.SPREAD)('摊开：每个词出两遍，一行一个', () => {
    const show = (id: string, s: string) => { const { opts } = wordQuiz(words, id, s); return `${opts.find((o) => o.right)?.zh} ✗ ${opts.flatMap((o) => (o.right ? [] : [o.zh])).join(' ✗ ')}`; };
    writeFileSync('/tmp/词的选项.txt', ids.map((id) => `${words[id].set}　${id}（${words[id].kana}）${show(id, 'a')} ｜ ${show(id, 'b')}`).join('\n'));
  }, 60000);
});
