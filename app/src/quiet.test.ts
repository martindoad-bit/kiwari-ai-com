import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** 假装在手机上打开：js 是主脚本下了多少毫秒 */
async function open(js: number) {
  vi.resetModules();
  vi.stubGlobal('window', globalThis); vi.stubGlobal('addEventListener', () => {});
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ name: 'https://x/assets/index-1.js', duration: js }] as never);
  const q = await import('./quiet'); q.boot(); return q;
}
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('谁先读', () => {
  it('网快：两秒半以后读，一个一个来', async () => {
    const q = await open(100), log: string[] = [];
    q.later(async () => { log.push('a'); await new Promise((ok) => setTimeout(ok, 500)); log.push('a 好'); }); q.later(() => log.push('b'));
    await wait(2_400); expect(log).toEqual([]);
    await wait(200); expect(log).toEqual(['a']);
    await wait(600); expect(log).toEqual(['a', 'a 好', 'b']);
  });
  it('网慢：第一段录音出了声再读', async () => {
    const q = await open(3_000), log: string[] = [];
    q.later(() => log.push('词典')); await wait(4_000); q.asking(); await wait(8_000); expect(log).toEqual([]);
    q.sounded(); await wait(1_300); expect(log).toEqual(['词典']);
  });
  it('网慢，一直没点：空闲十秒读', async () => {
    const q = await open(3_000), log: string[] = [];
    q.later(() => log.push('词典')); await wait(9_900); expect(log).toEqual([]); await wait(200); expect(log).toEqual(['词典']);
  });
  it('不要了的不读；读坏了的不挡后面的；一直读不完的，后面的也轮得到', async () => {
    const q = await open(100), log: string[] = [];
    q.later(() => log.push('不要了'))(); q.later(() => Promise.reject(new Error('没网'))); q.later(() => new Promise(() => {})); q.later(() => log.push('后面的'));
    await wait(3_000); expect(log).toEqual([]); await wait(15_000); expect(log).toEqual(['后面的']);
  });
  it('下一段等这一段出声再读；没在等声音的马上读', async () => {
    const q = await open(100), log: string[] = [];
    q.soon(() => log.push('1')); expect(log).toEqual(['1']);
    q.asking(); q.soon(() => log.push('2')); expect(log).toEqual(['1']); q.sounded(); expect(log).toEqual(['1', '2']);
  });
  it('点了又停下、放不出来：不一直等着。换成另一段：接着等', async () => {
    const q = await open(100), log: string[] = [];
    q.asking(); q.soon(() => log.push('1')); q.unheard(); await wait(1); expect(log).toEqual(['1']);
    q.asking(); q.soon(() => log.push('2')); q.unheard(); q.asking(); await wait(1); expect(log).toEqual(['1']); q.sounded(); expect(log).toEqual(['1', '2']);
    q.asking(); q.soon(() => log.push('3')); await wait(15_100); expect(log).toEqual(['1', '2', '3']);
  });
});
