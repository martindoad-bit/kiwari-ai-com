import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getHas, LONGS, unitOf } from './content';
import type { Clip } from './types';
import { elsewhere } from './useContent';

const json = <T,>(f: string) => JSON.parse(fs.readFileSync(`site/content/${f}.json`, 'utf8')) as T;
const refs = json<Record<string, string[]>>('index'), idOf = (r: string) => r.split('/')[0], isLong = (id: string) => /\.L\d+$/.test(id);
/** 整段新写的长对话（1.L51 这种）：不是短的接起来的，词表里记的是它自己的编号 */
const whole = LONGS.filter((l) => !l.parts?.length && Object.values(refs).some((xs) => xs.some((x) => idOf(x) === l.id)));
const home = (id: string) => LONGS.find((l) => l.id === id)?.units[0] ?? unitOf(id);
/** 给的那句对不对得上反查表；是词的，那句里真标着它（说法叠在别的说法里的不标，只看反查表） */
const has = ({ clip, line }: { clip: Clip; line: number }, key: string) => refs[key].includes(`${clip.id}/${line}`) && (key[0] !== 'w' || !!clip.lines[line].w?.some((x) => x[2] === key.slice(2)));

// 跟真的一样：没有的文件给 404
beforeAll(() => { vi.stubGlobal('fetch', async (url: string) => { const f = `site/content/${/([^/]+\.json)/.exec(url)![1]}`; return { ok: fs.existsSync(f), status: 404, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; }); });
afterAll(() => vi.unstubAllGlobals());

describe('「别的对话里也有」', () => {
  it('每个词、每个说法都查得出来，给的那句里真有它', async () => {
    const bad: string[] = [], wrong: string[] = [];
    for (const key of Object.keys(refs)) {
      const xs = await elsewhere(key, '', () => false).catch(() => null);
      if (!xs?.length) bad.push(key); else if (!xs.every((x) => has(x, key))) wrong.push(key);
    }
    expect(bad.length, bad.slice(0, 5).join(' ')).toBe(0); expect(wrong).toEqual([]);
  }, 60000);
  it('听过的长对话排在前面；正开着的那一段不算', async () => {
    expect(whole.length).toBeGreaterThan(0);
    for (const { id } of whole) {
      const key = Object.keys(refs).find((k) => refs[k].some((x) => idOf(x) === id))!;
      expect((await elsewhere(key, '', (c) => c === id))[0].clip.id, id).toBe(id);
      expect((await elsewhere(key, id, (c) => c === id, 99)).map((x) => x.clip.id), id).not.toContain(id);
    }
  });
  it('长对话算它那件事的：不跟同一件事的短对话一起占两句', async () => {
    let n = 0;
    for (const [key, xs] of Object.entries(refs)) {
      const ids = [...new Set(xs.map(idOf))], long = ids.find(isLong), short = long && ids.find((x) => !isLong(x) && unitOf(x) === home(long)); if (!short || new Set(ids.map(home)).size < 3) continue;
      const all = (await elsewhere(key, '', () => false, 99)).map((x) => home(x.clip.id)), first = all.slice(0, new Set(all).size);
      // 每件事先各出一句，轮完了才有第二句（两件事说的是同一句话，只留一句，那件事可能排到后面，不看）
      if (all.length !== ids.length) continue;
      n++; expect(new Set(first).size, key).toBe(first.length);
    }
    expect(n).toBeGreaterThan(0);
  });
});

describe('一段对话里有哪些词和说法', () => {
  it('长对话都有：接起来的合着算，整段新写的算它自己的', async () => {
    const of = await getHas();
    for (const l of whole) expect(of(l.id).size, l.id).toBeGreaterThan(0);
    for (const l of LONGS.filter((x) => x.parts?.length)) expect(new Set(of(l.id)), l.id).toEqual(new Set(l.parts!.flatMap((p) => [...of(p)])));
  });
});
