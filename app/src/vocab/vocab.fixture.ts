/** 测试用的：真的词库；几个词的小词库；一份记录 */
import { readFileSync } from 'node:fs';
import type { Mem, MemBox } from '../store';
import type { Vocab, Word } from './data';

export const all = JSON.parse(readFileSync(new URL('../../site/content/vocab.json', import.meta.url), 'utf8')) as Vocab;
export const ids = Object.keys(all.words);
export const mem = (x: Partial<Mem> = {}): Mem => ({ s: 3, d: 5, due: 10, last: 7, from: 7, n: 1, tries: [{ day: 7, g: 3, k: 'ear' }], ...x });
export const boxOf = (items: Record<string, Mem> = {}, set: Partial<MemBox['set']> = {}): MemBox => ({ items, set: { words: 10, lines: 5, ...set } });
const word = (id: string, book: string): Word => ({ id, ja: id, zh: id, kana: 'あ', book, ex: { ja: id, zh: id, kana: 'あ' } });
/** 两本：甲本两张一二、三四，乙本一张五六 */
export const small: Vocab = { books: [{ id: 'a', name: '甲', core: true, sets: [{ name: '甲一', words: ['一', '二'] }, { name: '甲二', words: ['三', '四'] }] }, { id: 'b', name: '乙', sets: [{ name: '乙一', words: ['五', '六'] }] }], words: Object.fromEntries([...'一二三四'].map((x) => [x, word(x, 'a')]).concat([...'五六'].map((x) => [x, word(x, 'b')]))) };
