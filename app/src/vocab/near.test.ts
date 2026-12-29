import { expect, it } from 'vitest';
import type { Word } from './data';
import { listed, near, senses } from './near';
import { all, ids } from './vocab.fixture';

const w = (id: string, zh: string): Word => ({ id, ja: id, zh, kana: 'あ', book: 'c1', ex: { ja: '', zh: '', kana: '' } }), at = (id: string) => all.words[id];
it('表里写到的词，词库里都有', () => { expect(listed().filter((x) => !Object.hasOwn(all.words, x))).toEqual([]); });
it('两个都说得通的，算挨着', () => {
  for (const [a, b] of [[w('はい', '好；是的'), w('ええ', '嗯')], [w('そろう', '到齐'), w('そろえる', '弄整齐')], [w('母', '妈妈'), w('お母さん', '母亲')], [w('電話', '电话'), w('電話する', '打电话')]]) expect(near(a, b), `${a.id} ${b.id}`).toBe(true);
  for (const x of ['もらう いただく', '開く 開ける', '寂しい 悲しい', 'それで それから', 'わざと わざわざ', '返し お釣り', 'ちょうど ぴったり', '麺 ラーメン', '値段 料金', '火事 火災', '忘れ物 落とし物', 'やばい 素晴らしい', 'いける おいしい', '一個 一つ', '故障 壊れる']) { const [a, b] = x.split(' '); expect(near(at(a), at(b)), x).toBe(true); }
});
it('中文有一个意思写得一样的，一对不漏', () => {
  const by = new Map<string, string[]>(); for (const id of ids) for (const s of new Set(senses(at(id).zh))) by.set(s, [...(by.get(s) ?? []), id]);
  expect([...by.values()].flatMap((xs) => xs.flatMap((a, i) => xs.slice(i + 1).filter((b) => !near(at(a), at(b))).map((b) => `${a} ${b}`)))).toEqual([]);
});
it('正好相反的、只差一点的可以摆：听错了才选错', () => { for (const x of ['行く 来る', '病院 美容院', '上 下', '今週 来週', '西口 東口', '月曜日 火曜日', '一人 二人', '1日（ついたち） 2日', '119番 110番（ひゃくとおばん）', '百 千', '何時 何日', '乗車 発車']) { const [a, b] = x.split(' '); expect(near(at(a), at(b)), x).toBe(false); } });
