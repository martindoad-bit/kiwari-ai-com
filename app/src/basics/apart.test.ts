import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Lesson, Saying } from '../course';
import { apart, type Cut } from './apart';

const show = (ja: string, cuts: Cut[]) => { let out = '', at = 0; for (const [s, e] of cuts) { out += `${ja.slice(at, s)}【${ja.slice(s, e)}】`; at = e; } return out + ja.slice(at); };
const FILES = [1, 2, 3, 4, 5].map((g) => `site/content/lessons-${g}.json`), all = FILES.every((f) => existsSync(f)) ? FILES.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Lesson[]) : [];
const marks = (say: Saying, vs: Saying) => { const [a, b] = apart(say, vs); return `${show(say.ja, a)}　${show(vs.ja, b)}`; };

if (process.env.SPREAD) process.stdout.write(all.flatMap((l) => l.hear.map((h, i) => `${l.id}/${i + 1}　${marks(h.say, h.vs)}`)).join('\n') + '\n');

const p = (ruby: string): Saying => ({ ja: ruby.replace(/\{([^|]+)\|[^}]+\}/g, '$1').replaceAll('|', ''), zh: '', kana: '', ruby: ruby.replace(/\|(?![^{]*\})/g, '\u200b') });
it('整个词地标，不从词中间切开；词干一样的只标词尾', () => {
  for (const [a, b, want] of [
    ['すみません、お{願|ねが}いします。', 'すみません、{大丈夫|だいじょうぶ}です。', 'すみません、【お願いします】。　すみません、【大丈夫です】。'],
    ['{書|か}いてもらえますか？', '{書|か}いてもいいですか？', '書いて【もらえます】か？　書いて【もいいです】か？'],
    ['{待|ま}ってください。', '{言|い}ってください。', '【待って】ください。　【言って】ください。'],
    ['お{箸|はし}は|{要|い}りません。', 'お{箸|はし}は|{要|い}ります。', 'お箸は要り【ません】。　お箸は要り【ます】。'],
    ['ビールは|{飲|の}めます。', 'ビールは|{飲|の}みます。', 'ビールは【飲めます】。　ビールは【飲みます】。'],
    ['あの{人|ひと}は|{日本語|にほんご}を|{話|はな}します。', 'あの{人|ひと}は|{日本語|にほんご}を|{話|はな}しません。', 'あの人は日本語を話し【ます】。　あの人は日本語を話し【ません】。'],
    ['ほかのに|します。', 'これに|します。', '【ほかの】にします。　【これ】にします。'],
    ['{友達|ともだち}が|お{茶|ちゃ}を|くれました。', '{友達|ともだち}に|お{茶|ちゃ}を|あげました。', '友達【が】お茶を【くれました】。　友達【に】お茶を【あげました】。'],
    ['{人|ひと}が|{多|おお}すぎます。', '{人|ひと}が|{多|おお}いです。', '人が【多すぎます】。　人が【多いです】。'],
    ['{私|わたし}です。', '{私|わたし}ですか？', '私です。　私です【か】？'],
  ]) expect(marks(p(a), p(b))).toBe(want);
});
it('整句都不一样的不标：标了等于没标', () => expect(marks(p('{大丈夫|だいじょうぶ}です。'), p('お{願|ねが}いします。'))).toBe('大丈夫です。　お願いします。'));
it.runIf(all.length)('课程里的每一对：标的不切开一个汉字词，两头没有标点，不从促音、拗音的地方断', () => {
  const bad = all.flatMap((l) => l.hear.flatMap((h, i) => { const got = apart(h.say, h.vs); return [h.say, h.vs].flatMap((x, k) => got[k].flatMap(([s, e]) => {
    const blocks: Cut[] = []; let at = 0; for (const m of (x.ruby ?? x.ja).replaceAll('\u200b', '').matchAll(/\{([^|]+)\|[^}]+\}|[^{]/g)) { const n = m[1]?.length ?? 1; blocks.push([at, at + n]); at += n; }
    const inside = (c: number) => blocks.some(([a, b]) => a < c && c < b), cut = x.ja.slice(s, e);
    return inside(s) || inside(e) || /^(?!って|んで)[っゃゅょん、。？！]|[っ、。？！]$/.test(cut) || /[っ]$/.test(x.ja.slice(0, s)) || !cut ? [`${l.id}/${i + 1} ${cut}`] : [];
  })); }));
  expect(bad).toEqual([]);
});
