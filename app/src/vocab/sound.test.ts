import { expect, it } from 'vitest';
import { beatsOf, keyOf, LIKE, sounds } from './sound';

const like = (a: string, b: string) => sounds(beatsOf(a), beatsOf(b));
it('中文母语的人容易听混的，都算像；不沾边的不算', () => {
  for (const [a, b] of [['かくにん', 'かんけい'], ['びょういん', 'びよういん'], ['おばさん', 'おばあさん'], ['きて', 'きって'], ['ここ', 'こうこう'], ['だめ', 'ため'], ['らく', 'なく'], ['しち', 'ひち'], ['ちかい', 'ちがい']]) expect(like(a, b), `${a} ${b}`).toBeGreaterThan(LIKE);
  for (const [a, b] of [['たべる', 'のむ'], ['びょういん', 'てがみ'], ['いく', 'ともだち']]) expect(like(a, b), `${a} ${b}`).toBeLessThan(LIKE);
});
it('写法不同、听着一样的是同一个音', () => {
  const k = (s: string) => keyOf(beatsOf(s)); for (const [a, b] of [['おおい', 'おうい'], ['つづく', 'つずく'], ['コーヒー', 'こおひい'], ['せんせい', 'せんせえ']]) expect(k(a), a).toBe(k(b));
  expect(k('びょういん')).not.toBe(k('びよういん'));
});
