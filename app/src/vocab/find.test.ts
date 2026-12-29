import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { find } from './find';
import { all } from './vocab.fixture';

const dict = JSON.parse(readFileSync(new URL('../../tools/words.json', import.meta.url), 'utf8')) as Record<string, { read?: string; zh?: string }>;
const at = (id: string) => find(all, { id, ...dict[id] })?.id;
it('编号一样的就是它；光给编号也行；没有的是 undefined', () => { expect(at('会社')).toBe('会社'); expect(find(all, { id: '会社' })?.id).toBe('会社'); for (const x of ['toString', '没有这个词']) expect(find(all, { id: x })).toBeUndefined(); });
it('写法不一样、是同一个词的，认得出', () => { for (const [a, b] of ['いく 行く', '付ける つける', '朝ごはん 朝ご飯', 'お店 店', '茶 お茶', 'きっぷ 切符', '下りる 降りる'].map((x) => x.split(' '))) expect(at(a), a).toBe(b); });
it('音一样、不是一个词的，不认：没学过的不能说成「已掌握」', () => { for (const x of ['かける（座る）', '故障', '速い', '行ける', '意外', '梨', 'デモ', '跡']) expect(find(all, { id: x, ...(dict[x] ?? { read: 'なし', zh: '梨子' }) })?.id, x).toBeUndefined(); expect(find(all, { id: '空', read: 'から', zh: '空的' })).toBeUndefined(); expect(find(all, { id: '空', read: 'そら', zh: '天空' })?.id).toBe('空'); });
