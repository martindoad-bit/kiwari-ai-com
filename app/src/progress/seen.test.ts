/** 哪几栋看过了：键名、格式跟以前一样，老用户看过的不重来 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOUSES } from './build';

const KEY = 'kiwari.towns', [a, b, c] = HOUSES;
let data: Map<string, string>, wrote: number;
/** 打开一次 App */
const open = async () => { vi.resetModules(); return import('./index'); };

beforeEach(() => {
  data = new Map(); wrote = 0;
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { wrote++; data.set(k, v); } });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('哪几栋看过了', () => {
  it('以前记的照样认；不认识的编号不算', async () => {
    data.set(KEY, JSON.stringify([b, 'x', a]));
    expect((await open()).seenHouses()).toEqual([a, b]);
  });
  it('存坏了、不是一串，当一栋都没看过', async () => {
    for (const bad of ['{', '{"a":1}', 'null', `"${a}"`]) { data.set(KEY, bad); expect((await open()).seenHouses()).toEqual([]); }
  });
  it('看见的记下来，再打开还在；没盖的不记', async () => {
    (await open()).seeHouses([a, b], [b, c]);
    expect(data.get(KEY)).toBe(JSON.stringify([b]));
    expect((await open()).seenHouses()).toEqual([b]);
  });
  it('没变就不写；房子没了跟着去掉', async () => {
    data.set(KEY, JSON.stringify([a, b]));
    const app = await open();
    app.seeHouses([a, b], [a]); expect(wrote).toBe(0);
    app.seeHouses([a], []); expect(data.get(KEY)).toBe(JSON.stringify([a]));
  });
  it('读不了、存不了都不出错；这一回还记得', async () => {
    const no = () => { throw new Error('no'); };
    vi.stubGlobal('localStorage', { getItem: no, setItem: no });
    const app = await open();
    expect(app.seenHouses()).toEqual([]);
    app.seeHouses([a], [a]); expect(app.seenHouses()).toEqual([a]);
  });
});
