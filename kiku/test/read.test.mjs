// 阅读的内容对不对。来了新稿，先跑这个：node --test kiku/test/read.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as C from '../core.js';
const at = (p) => new URL('../' + p, import.meta.url), { books } = JSON.parse(readFileSync(at('data/read.json'), 'utf8')), eps = books.flatMap((b) => b.eps.map((e) => ({ b, e })));
const bare = (s) => s.replace(/[\s\u200b]/g, ''), face = (s) => bare(s.replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1')), count = (s) => s.replace(/[^\p{L}\p{N}ー々〆]/gu, '').length;
test('编号不重，也不跟听力的撞；集数从 1 数起，不断', () => {
  const ids = eps.map(({ e }) => e.id), heard = JSON.parse(readFileSync(at('data/pieces.json'), 'utf8')).pieces.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length); assert.deepEqual(ids.filter((i) => heard.includes(i) || !/^[\w-]{1,40}$/.test(i)), []); assert.equal(new Set(books.map((b) => b.id)).size, books.length);
  for (const b of books) assert.deepEqual(b.eps.map((e) => e.ep), b.eps.map((_, i) => i + 1), b.name);
});
test('该有的都有：名字、图、头像、录音；每句的起止接得上', () => {
  for (const { b, e } of eps) {
    for (const k of ['name', 'zh', 'art', 'tip']) assert.ok(e[k], `${e.id} 少 ${k}`);
    assert.ok(existsSync(at(`../art/${e.art}.webp`)), `${e.id} 没有图 ${e.art}`); assert.ok(existsSync(at(`audio/${e.id}.mp3`)), `${e.id} 没有录音`);
    let t = 0; for (const [i, l] of e.lines.entries()) {
      const w = `${e.id} 第 ${i + 1} 句`; for (const k of ['kana', 'ja', 'ruby', 'zh']) assert.ok(l[k], `${w} 少 ${k}`);
      assert.ok(l.a >= t && l.b > l.a && l.b <= e.sec + 1, `${w} 起止不对`); t = l.b; if (l.who) assert.ok(existsSync(at(`../art/${b.cast?.[l.who]}.webp`)), `${w}：cast 里没有 ${l.who} 的头像`);
    }
  }
});
test('假名版、汉字版、注音说的是同一句；字数照汉字版数，标点空格不算', () => {
  for (const { e } of eps) {
    for (const [i, l] of e.lines.entries()) {
      assert.equal(face(l.ruby), bare(l.ja), `${e.id} 第 ${i + 1} 句，注音版跟汉字版不一样`); assert.ok(!/\p{Script=Han}/u.test(l.kana), `${e.id} 第 ${i + 1} 句，假名版里有汉字`);
      assert.ok(!/\p{Script=Han}/u.test(l.ruby.replace(/\{[^{}]+\}/g, '')), `${e.id} 第 ${i + 1} 句，有汉字没标假名`);
    }
    assert.equal(e.chars, e.lines.reduce((n, l) => n + count(l.ja), 0), `${e.id} 的字数`);
  }
});
test('读了多少字：同一集一天只算一次，隔天再算；不碰听力和对话的数', () => {
  const r = (id, day, p, n) => ({ id, at: 1, day, k: 'read', p, n }), d = C.daily([r('a', '2027-01-01', 'R01', 159), r('b', '2027-01-01', 'R01', 159), r('c', '2027-01-01', 'R02', 138), r('d', '2027-01-02', 'R01', 159), { id: 'e', at: 1, day: '2027-01-02', k: 'done', p: 'S01', hard: [] }]);
  assert.equal(d['2027-01-01'].read, 297); assert.equal(d['2027-01-01'].listen, 0); assert.equal(d['2027-01-02'].read, 159); assert.equal(d['2027-01-02'].listen, 1);
});
