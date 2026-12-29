import { beforeEach, expect, it, vi } from 'vitest';
import { forget, getCloud, hear, login, logout, verify } from '.';
import { me, setMe } from './me';
import { cuts, pieces, wavOf } from './wav';
import { markOf, pack, unpack } from './zip';

vi.mock('./where', () => ({ where: () => 'https://cloud.test' }));
const sent: { path: string; o: RequestInit }[] = [];
let reply: () => Response | Promise<Response>;
const says = (status: number, x: unknown) => { reply = () => new Response(typeof x === 'string' ? x : JSON.stringify(x), { status }); };
const m = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } });
vi.stubGlobal('fetch', async (url: string, o: RequestInit) => { sent.push({ path: url.replace('https://cloud.test', ''), o }); return reply(); });
beforeEach(() => { sent.length = 0; m.clear(); setMe({ v: 0, mark: '' }); });

it('登录：全角的、带空格的验证码也认；凭据只放在本机', async () => {
  says(200, { ok: true }); expect(await login(' a@b.co ')).toEqual({ ok: true }); expect(sent[0].o.body).toBe('{"email":"a@b.co"}');
  says(200, { token: 'k' }); expect(await verify('a@b.co', '１２３ 456')).toEqual({ ok: true }); expect(JSON.parse(sent[1].o.body as string).code).toBe('123456');
  expect(getCloud()).toEqual({ state: 'idle', email: 'a@b.co', at: null }); expect(me().token).toBe('k');
});
it('不行的时候说得出为什么，从不抛错', async () => {
  for (const [status, error, why] of [[400, 'mail', 'mail'], [502, 'mail', 'broken'], [403, 'closed', 'closed'], [403, 'origin', 'broken'], [429, 'often', 'often'], [429, 'full', 'full'], [500, undefined, 'broken']] as const) { says(status, { error }); expect(await login('a@b.co'), `${status} ${error}`).toEqual({ ok: false, why }); }
  for (const why of ['code', 'late'] as const) { says(400, { error: why }); expect(await verify('a@b.co', '1')).toEqual({ ok: false, why }); }
  says(404, '<html>没部署</html>'); expect(await login('a@b.co')).toEqual({ ok: false, why: 'net' });
  reply = () => { throw new TypeError('Failed to fetch'); }; expect(await login('a@b.co')).toEqual({ ok: false, why: 'net' });
});
it('退出：没网也退得了，邮箱留着。全删：没删成就还登录着', async () => {
  const me1 = { token: 'k', email: 'a@b.co', v: 3, mark: 'x' };
  setMe(me1); reply = () => { throw new TypeError(); }; await logout(); expect(getCloud()).toMatchObject({ state: 'out', email: 'a@b.co' }); expect(new Headers(sent[0].o.headers).get('authorization')).toBe('Bearer k');
  setMe(me1); expect(await forget()).toEqual({ ok: false, why: 'net' }); expect(getCloud().state).toBe('idle');
  says(200, { ok: true }); expect(await forget()).toEqual({ ok: true }); expect(getCloud()).toEqual({ state: 'out', email: null, at: null });
});
it('转文字：没登录不传；解不开的原样传；凭据过期就退出来', async () => {
  const blob = new Blob([new Uint8Array(500)], { type: 'audio/mp4' });
  expect(await hear(blob)).toEqual({ ok: false, why: 'out' }); expect(sent).toEqual([]);
  setMe({ token: 'k', v: 0, mark: '' }); says(200, { text: '袋はいりません', secs: 2 });
  expect(await hear(blob)).toEqual({ ok: true, text: '袋はいりません' }); expect(new Headers(sent[0].o.headers).get('content-type')).toBe('audio/mp4'); expect(sent[0].o.body).toBe(blob);
  says(429, { error: 'full' }); expect(await hear(blob)).toEqual({ ok: false, why: 'full' });
  says(401, { error: 'out' }); expect(await hear(blob)).toEqual({ ok: false, why: 'out' }); expect(getCloud().state).toBe('out');
});
it('录音变成 16k 单声道 WAV；长的切在没出声的地方，一点不丢', async () => {
  const rate = 16000, x = new Float32Array(60 * rate).fill(0.5); x.fill(0, 22 * rate, 23 * rate);
  const at = cuts(x); expect(at).toHaveLength(2); expect(at[0] / rate).toBeGreaterThan(22); expect(at[0] / rate).toBeLessThan(23); expect(at.every((c, i) => c - (at[i - 1] ?? 0) <= 25 * rate)).toBe(true); expect(cuts(x.subarray(0, 25 * rate))).toEqual([]);
  const b = new DataView(await wavOf(new Float32Array([0, 1, -1, 2])).arrayBuffer()); expect(b.byteLength).toBe(52); expect(b.getUint32(24, true)).toBe(rate); expect([44, 46, 48, 50].map((i) => b.getInt16(i, true))).toEqual([0, 32767, -32768, 32767]);
  vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => ({ length: x.length, numberOfChannels: 2, getChannelData: () => x }); });
  const all = await pieces(new Blob(['录音'])); expect(all).toHaveLength(3); expect(all.every((p) => p.type === 'audio/wav' && p.size < 1_000_000)).toBe(true); expect(all.reduce((n, p) => n + p.size - 44, 0)).toBe(x.length * 2);
  vi.stubGlobal('OfflineAudioContext', undefined);
});
it('打包：拆开还是原样，中文、大的都行；印只看内容', async () => {
  const big = { 句: '袋はいりますか', n: Array.from({ length: 30000 }, (_, i) => ({ id: `s:${i}`, ok: i % 3 === 0 })) }, s = await pack(big);
  expect(await unpack(s)).toEqual(big); expect(s.length).toBeLessThan(JSON.stringify(big).length / 4); await expect(unpack('g:AAAA')).rejects.toThrow(); await expect(unpack('z:e30=')).rejects.toThrow();
  expect(markOf({ a: 1, b: [1, 2] })).toBe(markOf({ b: [1, 2], a: 1 })); expect(markOf([1, 2])).not.toBe(markOf([2, 1])); expect(markOf({ a: 1, b: undefined })).toBe(markOf({ a: 1 })); expect(markOf(['ab', 'c'])).not.toBe(markOf(['a', 'bc']));
});
