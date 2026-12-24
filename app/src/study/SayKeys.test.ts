import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Clip, Line, Pick1 } from '../types';
import { keysOf, nearLine, sceneAt } from './SayKeys';

const line = (isMe: boolean, ja: string, ...ws: (string | [string, string])[]): Line => ({ speaker: isMe ? '王' : '店员', isMe, ja, zh: '', kana: '', recording: '', w: ws.map((x) => { const [t, w] = typeof x === 'string' ? [x, x] : x, s = ja.indexOf(t); return [s, s + t.length, w]; }) });
const pick = (l: number, ja: string, base: string, o: Partial<Pick1> = {}): Pick1 => ({ line: l, ja, base, zh: '', why: '', s: 0, ...o });
const LINES = [
  line(false, 'いらっしゃいませ。ご注文は？', 'いらっしゃいませ', '注文'),
  line(true, 'すみません、日替わり定食を一つお願いします。', 'すみません', '日替わり定食', '一つ', 'お願いします'),
  line(false, 'はい。お飲み物はいつお持ちしますか？', 'はい', '飲み物', 'いつ', ['お持ち', '持つ']),
  line(true, '定食と一緒に持ってきてください。', '定食', '一緒', ['持って', '持つ']),
  line(true, 'あと、水もください。', 'あと', '水'),
];
const ja = (ks: { ja: string }[]) => ks.map((k) => k.ja);

describe('留在屏幕上的几个词', () => {
  it('只要说事情的词：寒暄、应声、「いつ」「持つ」都不要；照对话先后排', () => { expect(ja(keysOf({ lines: LINES }))).toEqual(['注文', '日替わり定食', '一つ', '飲み物', '一緒', '水']); });
  it('一个词包着另一个，只留先挑中的', () => { expect(ja(keysOf({ lines: LINES }))).not.toContain('定食'); });
  it('编辑挑好的先要，最多占一半；位置带着，点得开', () => {
    const picks = [pick(3, '持ってきて', '持ってくる', { s: 6, w: '持つ' }), pick(1, 'お願いします', 'お願いします'), ...['A', 'B', 'C', 'D', 'E'].map((x, i) => pick(0, x, x + x, { s: i }))];
    const ks = keysOf({ lines: LINES, picks });
    expect(ks.find((k) => k.ja === '持ってくる')).toEqual({ line: 3, ja: '持ってくる', spot: { s: 6, e: 11, ja: '持ってきて', w: '持つ' } });
    expect(ja(ks)).not.toContain('お願いします');
    expect(ja(ks).filter((x) => /^[A-E]{2}$/.test(x))).toEqual(['AA', 'BB', 'CC']);
  });
  it('多了的时候，先去掉别处常见的', () => { expect(ja(keysOf({ lines: LINES }, (w) => (w === '水' || w === '一緒' ? 500 : 1), 4))).toEqual(['注文', '日替わり定食', '一つ', '飲み物']); });
  it('长对话：每换一个地方至少有一个', () => {
    const lines = Array.from({ length: 5 }, (_, p) => [line(true, `語${p}甲乙丙`, `語${p}`, '甲', '乙', '丙')]).flat();
    const ks = keysOf({ lines, parts: lines.map((_, i) => ({ id: `${i}`, from: i })) }, undefined, 5);
    expect(new Set(ks.map((k) => k.line)).size).toBe(5);
  });
  it('什么词都没有，就是空的', () => { expect(keysOf({ lines: [{ ...LINES[0], w: undefined }] })).toEqual([]); });
  it('真的内容：1697 段里几乎都给得出 3 到 8 个，点得到原句里的那一截', () => {
    const dir = 'site/content', clips = fs.readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).flatMap((f) => (JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')) as { clips: Clip[] }).clips);
    const n = clips.map((c) => { const ks = keysOf(c); for (const k of ks) expect(c.lines[k.line].ja.slice(k.spot.s, k.spot.e)).toBe(k.spot.ja); return ks.length; });
    expect(Math.max(...n)).toBeLessThanOrEqual(8);
    expect(n.filter((x) => x >= 3).length / n.length).toBeGreaterThan(0.95);
  });
});
describe('AI 的说法记在哪一句上', () => {
  it('最像的那一句；都不像就是自己的第一句', () => { expect(nearLine({ lines: LINES }, '定食と一緒に持ってきてもらえますか')).toBe(3); expect(nearLine({ lines: LINES }, 'ABC')).toBe(1); });
  it('只有「ました」这种对得上，不算像', () => { const lines = [line(false, 'どうぞ。どうされました？'), line(true, '昨日の夜から喉が痛いです。')]; expect(nearLine({ lines }, '喉が痛くて、薬をもらいました')).toBe(1); });
});
describe('现在在哪', () => {
  const c = { scene: '你去看病。', seg: '你去|看病。', parts: [{ id: 'a', from: 0 }, { id: 'b', from: 4, gap: '护士叫你进去。' }] };
  it('换了地方就是过场那句', () => { expect(sceneAt(c, 3)).toEqual({ scene: '你去看病。', seg: '你去|看病。' }); expect(sceneAt(c, 4)).toEqual({ scene: '护士叫你进去。' }); });
});
