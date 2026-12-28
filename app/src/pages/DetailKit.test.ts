/** 听力题：答完放哪几句 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Clip } from '../types';
import type { Detail } from '../steps/detail';
import { toldAt } from './DetailKit';

const read = <T,>(f: string): T => JSON.parse(readFileSync(new URL(`../../site/content/${f}`, import.meta.url), 'utf8')) as T;
const longs = new Map(read<Clip[]>('long.json').map((c) => [c.id, c])), all = Object.entries(read<Record<string, Detail[]>>('details.json')).flatMap(([id, ds]) => ds.map((d) => ({ id, d, lines: longs.get(id)!.lines })));
const l = (ja: string) => ({ ja });

describe('听力题放哪几句', () => {
  it('短的连前一句一起放；长的自己说得清，只放它；第一句前面没有', () => {
    const long = l('あの、駅の向こうに薬屋さんがあって、歩いて三分くらいですよ。'), short = l('はい、両方お持ちください。');
    expect(toldAt([long, short], 1)).toEqual([0, 1]); expect(toldAt([short, long], 1)).toEqual([1]); expect(toldAt([short, long], 0)).toEqual([0]);
  });
  it('真的题：答案那句一定放；整段每一句都有录音，再听一遍不会断；「两样都请带上」这种，前一句也在', () => {
    expect(all.length).toBeGreaterThan(200);
    for (const { id, d, lines } of all) { expect(toldAt(lines, d.line).at(-1), id).toBe(d.line); expect(lines.every((x) => !!x.recording), id).toBe(true); }
    const both = all.find((x) => x.lines[x.d.line].zh.includes('两样都请带上'))!; expect(toldAt(both.lines, both.d.line)).toHaveLength(2);
  });
});
