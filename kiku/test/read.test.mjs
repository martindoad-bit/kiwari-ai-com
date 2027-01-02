// 阅读的内容对不对。来了新稿，先跑 python3 kiku/tools/make_books.py，再跑这个：node --test kiku/test/read.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import * as C from '../core.js';
const at = (p) => new URL('../' + p, import.meta.url), load = (p) => JSON.parse(readFileSync(at(p), 'utf8'));
const shelf = load('data/books.json'), books = shelf.books.map((b) => ({ ...b, text: load(`data/books/${b.id}.json`) })), eps = books.flatMap((b) => b.text.eps.map((e, i) => ({ b, e, s: b.eps[i] }))), rec = (e) => e.rec || e.id, heard = load('data/pieces.json').pieces.map((p) => p.id);
const bare = (s) => s.replace(/[\s\u200b]/g, ''), face = (s) => bare(s.replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1')), count = (s) => s.replace(/[^\p{L}\p{N}ー々〆]/gu, '').length;
test('编号不重，也不跟听力的撞；集数从 1 数起，不断', () => {
  const ids = eps.map(({ e }) => e.id);
  assert.equal(new Set(ids).size, ids.length); assert.deepEqual(ids.filter((i) => heard.includes(i) || !/^[\w-]{1,40}$/.test(i)), []); assert.equal(new Set(books.map((b) => b.id)).size, books.length);
  for (const b of books) assert.deepEqual(b.eps.map((e) => e.ep), b.eps.map((_, i) => i + 1), b.name);
});
test('上过线的编号一个都不能少、不能改：读过的记录靠它认', () => {
  const ids = new Set(eps.map(({ e }) => e.id)), old = [...Array.from({ length: 7 }, (_, i) => `R0${i + 1}`), ...['R2', 'R3', 'R4', 'R5', 'R6'].flatMap((b) => Array.from({ length: 12 }, (_, i) => `${b}-${String(i + 1).padStart(2, '0')}`))];
  assert.deepEqual(books.filter((b) => b.mute && old.includes(b.eps[0].id)).map((b) => b.id), [], '最早六本一直有录音'); const later = { R7: 30, R8: 30, R9: 30, R10: 30 }; // 后来上线的长篇，没有录音：几集就写几，只加不减
  assert.deepEqual([...old, ...Object.entries(later).flatMap(([b, n]) => Array.from({ length: n }, (_, i) => `${b}-${String(i + 1).padStart(2, '0')}`))].filter((i) => !ids.has(i)), []); assert.deepEqual(['rin1', 'R2', 'R3', 'R4', 'R5', 'R6', ...Object.keys(later)].filter((i) => !books.some((b) => b.id === i)), []);
});
test('目录和正文对得上：书、集、先后、字数；题材、难度、简介、封面都有', () => {
  assert.deepEqual(readdirSync(at('data/books')).sort(), books.map((b) => `${b.id}.json`).sort());
  for (const b of books) {
    assert.equal(b.text.id, b.id); assert.equal(b.text.mute, b.mute, `${b.id} 有没有录音，目录和正文说的不一样`); assert.ok([undefined, true].includes(b.mute)); assert.deepEqual(b.text.eps.map((e) => e.id), b.eps.map((e) => e.id), `${b.id} 的集`);
    for (const k of ['name', 'zh', 'intro', 'art']) assert.ok(b[k], `${b.id} 少 ${k}`);
    assert.ok(shelf.kinds.includes(b.kind), `${b.id} 的题材 ${b.kind} 不在 kinds 里`); assert.ok([1, 2, 3, 4, 5, 6, 7].includes(b.level), `${b.id} 的难度`); assert.ok(existsSync(at(`../art/${b.art}.webp`)), `${b.id} 没有封面 ${b.art}`);
  }
  assert.deepEqual(books.map((b) => b.level), books.map((b) => b.level).sort(), '先后由易到难');
});
test('该有的都有：名字、图、头像、录音；每句的起止接得上。写明没有录音的书，一点录音的痕迹都没有', () => {
  for (const { b, e, s } of eps) {
    for (const k of ['name', 'zh']) assert.ok(s[k], `${e.id} 少 ${k}`); for (const k of ['art', 'tip']) assert.ok(e[k], `${e.id} 少 ${k}`); assert.ok(e.words.length && e.words.every((w) => w.length === 2 && w[0] && w[1]), `${e.id} 的新词`);
    assert.ok(existsSync(at(`../art/${e.art}.webp`)), `${e.id} 没有图 ${e.art}`); const pics = e.lines.flatMap((l, i) => (l.pic ? [[l.pic, i]] : [])); if (!b.mute) assert.ok(existsSync(at(`audio/${rec(e)}.mp3`)), `${e.id} 没有录音 ${rec(e)}`); else assert.ok(!('sec' in e || 'rec' in e), `${e.id} 没有录音，不该写多长`);
    for (const [n, i] of pics) { assert.ok(existsSync(at(`../art/${n}.webp`)), `${e.id} 没有插画 ${n}`); assert.ok(!e.lines[i + 1] || e.lines[i + 1].p, `${e.id} 的插画 ${n} 夹在一段中间`); } assert.equal(new Set(pics.map(([n]) => n)).size, pics.length, `${e.id} 有一张插画放了两次`);
    let t = 0; for (const [i, l] of e.lines.entries()) {
      const w = `${e.id} 第 ${i + 1} 句`; for (const k of ['kana', 'ja', 'ruby', 'zh']) assert.ok(l[k], `${w} 少 ${k}`);
      if (b.mute) assert.ok(!('a' in l || 'b' in l), `${w} 没有录音，不该有起止`); else assert.ok(l.a >= t && l.b > l.a && l.b <= e.sec + 1, `${w} 起止不对`); t = l.b; if (l.who) assert.ok(existsSync(at(`../art/${b.text.cast?.[l.who]}.webp`)), `${w}：cast 里没有 ${l.who} 的头像`);
    }
  }
});
test('录音的名字不重；audio/ 里没有没人用的', () => {
  const recs = eps.filter(({ b }) => !b.mute).map(({ e }) => rec(e)), used = new Set([...recs, ...load('data/pieces.json').pieces.map(rec)]);
  assert.equal(new Set(recs).size, recs.length); for (const { e } of eps) if (e.rec) assert.ok(!used.has(e.id) && e.rec !== e.id, `${e.id} 换了新录音，旧名字不能再有人用`);
  assert.deepEqual(readdirSync(at('audio')).filter((f) => !used.has(f.replace(/\.mp3$/, ''))), []);
});
test('分段：p 只有 1 和 2，第一句没有；换了人说话一定另起一段', () => {
  for (const { e } of eps) for (const [i, l] of e.lines.entries()) {
    const w = `${e.id} 第 ${i + 1} 句`; assert.ok([undefined, 1, 2].includes(l.p), `${w} 的 p 是 ${l.p}`);
    if (!i) assert.ok(!('p' in l), `${w} 是开头，不用写 p`); else if (!l.p) assert.equal(l.who, e.lines[i - 1].who, `${w} 换了人，没另起一段`);
  }
});
test('假名版、汉字版、注音说的是同一句；字数照汉字版数，标点空格不算', () => {
  for (const { e, s } of eps) {
    for (const [i, l] of e.lines.entries()) {
      assert.equal(face(l.ruby), bare(l.ja), `${e.id} 第 ${i + 1} 句，注音版跟汉字版不一样`); assert.ok(!/\p{Script=Han}/u.test(l.kana), `${e.id} 第 ${i + 1} 句，假名版里有汉字`);
      assert.ok(!/\p{Script=Han}/u.test(l.ruby.replace(/\{[^{}]+\}/g, '')), `${e.id} 第 ${i + 1} 句，有汉字没标假名`);
    }
    assert.equal(s.chars, e.lines.reduce((n, l) => n + count(l.ja), 0), `${e.id} 的字数`);
  }
});
test('data/ 跟稿重新生成的一模一样（没装 fugashi，注音那一项不查）', (t) => {
  const r = spawnSync('python3', [fileURLToPath(at('tools/make_books.py')), '--check'], { encoding: 'utf8' });
  if (r.error) return t.skip('没有 python3'); if (r.stdout.includes('没核对')) t.diagnostic(r.stdout.trim());
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
/* 一份假的稿，只在这里用：抄出去生成一遍，不进 data/ */
const HEAD = { 简介: '想开一家面包店。', 题材: '温暖', 难度: '1', 封面: 'p-cafe', 录音: '没有', 动物: '可以' }, CAST = ['花花仔｜开面包店的小猪｜f-huahua', '小厅｜蓝色的小羊｜f-ting'];
const draft = (head = {}, cast = CAST) => `# ちいさい パンや｜小面包店\n${Object.entries({ ...HEAD, ...head }).filter(([, v]) => v).map(([k, v]) => `${k}：${v}\n`).join('')}${cast.map((c) => `人物：${c}\n`).join('')}
## 1 あさの パン｜早上的面包\n新词：やく 烤\n语法：「〜ます」：要做的事。\n图：p-cafe\n
パンを やきます。\nパンを焼きます。\n烤面包。\n\n【小厅】「いい においです。」\n「いい匂いです。」\n“好香。”\n`;
test('开头写「录音：没有」，不配音也能生成；没写的，少了录音就不让写。「动物：可以」的，动物的脸不提醒', (t) => {
  if (spawnSync('python3', ['-c', 'import fugashi, unidic_lite']).status !== 0) return t.skip('没有 python3，或者没装 fugashi');
  const dir = mkdtempSync(tmpdir() + '/kiku-'), put = (f, s) => writeFileSync(`${dir}/${f}`, s), load = (f) => JSON.parse(readFileSync(`${dir}/data/${f}`, 'utf8')); t.after(() => rmSync(dir, { recursive: true })); mkdirSync(dir + '/voice'); mkdirSync(dir + '/data'); put('order.json', '{"kinds":["温暖"],"books":["X1"]}');
  const make = (s, ...args) => { put('X1.md', s); const r = spawnSync('python3', ['-B', '-c', `import sys; sys.path.insert(0, ${JSON.stringify(fileURLToPath(at('tools')))}); import make_books as m; m.SRC, m.OUT = ${JSON.stringify(dir + '/')}, ${JSON.stringify(dir + '/data/')}; sys.exit(m.main(sys.argv[1:]))`, ...args], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
  let r = make(draft()); assert.ok(r.ok, r.out); const b = load('books.json').books[0], x = load('books/X1.json'); assert.equal(b.mute, true); assert.equal(x.mute, true); assert.deepEqual(x.cast, { 花花仔: 'f-huahua', 小厅: 'f-ting' });
  assert.deepEqual(x.eps[0].lines, [{ kana: 'パンを やきます。', ja: 'パンを焼きます。', ruby: x.eps[0].lines[0].ruby, zh: '烤面包。' }, { p: 1, who: '小厅', kana: '「いい においです。」', ja: '「いい匂いです。」', ruby: x.eps[0].lines[1].ruby, zh: '“好香。”' }]); assert.ok(!('sec' in x.eps[0])); assert.ok(make(draft(), '--check').ok);
  const four = CAST.map((c) => c.replace(/｜(?=f-)/, '｜玄野｜')); r = make(draft({ 录音: '' }, four)); assert.ok(!r.ok && r.out.includes('X1-01 还没配音'), r.out); assert.ok(make(draft({}, four)).ok, '写了声音也行');
  for (const [s, say] of [[draft({ 录音: '' }), '少了声音'], [draft({ 录音: '有' }), '录音：有'], [draft({ 动物: '不行' }), '动物：不行'], [draft({}, ['花花仔｜f-huahua']), '人物写成']]) { r = make(s); assert.ok(!r.ok && r.out.includes(say), say + '\n' + r.out); }
  const drawn = (s) => draft().replace('\n\n【小厅】', `\n\n${s}\n\n【小厅】`); r = make(drawn('插画：b-R7-01a')); assert.ok(r.ok, r.out); assert.deepEqual(load('books/X1.json').eps[0].lines.map((l) => [l.pic, l.p]), [['b-R7-01a', undefined], [undefined, 1]], '跟在前一段后面');
  for (const [s, say] of [['插画：没这张', '没有这张图'], ['＊\n\n插画：b-R7-01a', '换场的 ＊ 写在它后面'], ['插画：b-R7-01a\n\n插画：b-R7-01b', '插画写成']]) { r = make(drawn(s)); assert.ok(!r.ok && r.out.includes(say), say + '\n' + r.out); }
  assert.ok(!make(draft(), 'X1').out.includes('是动物')); assert.ok(make(draft({ 动物: '' }), 'X1').out.includes('f-huahua 是动物')); put('voice/X1.json', '{}'); r = make(draft()); assert.ok(!r.ok && r.out.includes('配过音'), r.out);
});
test('读了多少字：同一集一天只算一次，隔天再算；不碰听力和对话的数', () => {
  const r = (id, day, p, n) => ({ id, at: 1, day, k: 'read', p, n }), d = C.daily([r('a', '2027-01-01', 'R01', 159), r('b', '2027-01-01', 'R01', 159), r('c', '2027-01-01', 'R02', 138), r('d', '2027-01-02', 'R01', 159), { id: 'e', at: 1, day: '2027-01-02', k: 'done', p: 'S01', hard: [] }]);
  assert.equal(d['2027-01-01'].read, 297); assert.equal(d['2027-01-01'].listen, 0); assert.equal(d['2027-01-02'].read, 159); assert.equal(d['2027-01-02'].listen, 1);
});
