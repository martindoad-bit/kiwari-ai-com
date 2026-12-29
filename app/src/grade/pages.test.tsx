/** 找起点（/start）：答完不漏答案；中途跳过不往高里猜；屏幕上写的数都是真的。这里没有浏览器，页面画成一串字来看 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { common, grade } from '../copy';
import { EG, nextStart, startAt, STEPS, type Answer, type Step } from '.';
import { skipLine } from './About';
import { Hear, MOST } from './Hear';
import { Land } from './Land';
import { cutAt, marksOf } from './pages';

/** 照着一串对错答下去（o 对，x 错） */
const walk = (how: string, seed = 0): Answer[] => [...how].reduce<Answer[]>((xs, c) => { const n = nextStart(xs, seed); return 'q' in n ? [...xs, { id: n.q.id, ok: c === 'o' }] : xs; }, []);
const no = () => {}, words = (html: string) => html.replace(/<rt[^>]*>.*?<\/rt>/g, '').replace(/<[^>]*>|\u200b/g, '');

it('中途跳过：不到三句，照原来的；三句以上照答的，可是不从没答对过的那么难的开始', () => {
  for (const was of STEPS) for (const how of ['', 'o', 'x', 'oo', 'xx']) expect(cutAt(walk(how), was)).toBe(was);
  expect(['xxx', 'ooo', 'oox', 'oxo', 'ooxo'].map((x) => cutAt(walk(x), 2))).toEqual([1, 4, 3, 2, 3]);
});
it('口语没定过的跟着低一档，最低 1；定过的不碰', () => {
  expect(STEPS.map((s) => marksOf(s, true).sayGrade)).toEqual([1, 1, 2, 3, 4]); expect(marksOf(4, false)).toEqual({ grade: 4 });
});
it('「跳过就从难度 2 开始」只写给真的会从 2 开始的人', () => {
  expect(skipLine(2, true)).toBe(grade.start.skipped); expect(grade.start.skipped).toContain(grade.name(2));
  for (const [at, fresh] of [[3, true], [5, true], [2, false], [4, false]] as [Step, boolean][]) expect(skipLine(at, fresh)).toBe(grade.start.end(at));
});
it('第一屏说最多十句，怎么答都不超过；顶上那条线照的是同一个数', () => {
  expect([MOST, grade.start.about.includes('最多十句')]).toEqual([10, true]);
  for (let n = 0; n < 1024; n++) { const how = [...Array(MOST)].map((_, i) => ((n >> i) & 1 ? 'o' : 'x')).join(''); expect('at' in nextStart(walk(how, n), n), how).toBe(true); }
});
it('问的时候只有场合和四个选项加「不知道」：不出原文、中文、读音，也没有对错', () => {
  for (const q of startAt()) {
    const html = renderToStaticMarkup(createElement(Hear, { q, n: 3, onAnswer: no, onSkip: no, onClose: no })), text = words(html);
    expect(html).not.toContain(q.hear.ja); expect(html).not.toContain(q.hear.kana); expect(text).not.toContain(q.hear.zh);
    expect(text).toContain(q.where); for (const o of q.opts) expect(text).toContain(o.zh); expect(html).not.toMatch(/right|wrong/);
    // 还没出声，一个都点不了：放不出来的不能算他不会
    expect(html.match(/<button[^>]*gs-opt[^>]*>/g)!.every((b) => b.includes('disabled=""'))).toBe(true);
  }
});
it('最后一屏：从难度几开始、这一档怎么说、五档都能换，不报答对了几句', () => {
  for (const at of STEPS) {
    const html = renderToStaticMarkup(createElement(Land, { at, kana: true, onPick: no, onDone: no, onClose: no })), text = words(html);
    for (const x of [grade.start.end(at), grade.steps[at], EG[at].ja, EG[at].zh, grade.start.note]) expect(text).toContain(x);
    expect(html.match(/role="radio"/g)).toHaveLength(5); expect(html.match(/aria-checked="true"[^>]*aria-label="([^"]+)"/)![1]).toBe(grade.name(at)); expect(text).not.toMatch(/答对|共 \d/); expect(html).not.toContain(common.names.known);
  }
});
