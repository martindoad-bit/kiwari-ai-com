// 云上还不认得的记录：不丢，别的照传；云上认得了，下一次自己补上
import { test } from 'node:test';
import assert from 'node:assert/strict';
const box = new Map(); globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: (k) => box.delete(k) };
box.set('kiku.session', JSON.stringify({ user: 'bobodao001', token: 'a'.repeat(64) }));
const cloud = []; let knows = ['blind', 'done'];
globalThis.fetch = async (_, { body }) => {
  const { events, after } = JSON.parse(body); for (const e of events) if (knows.includes(e.k) && !cloud.some((x) => x.id === e.id)) cloud.push(e);
  return { ok: true, status: 200, json: async () => ({ user: 'bobodao001', events: cloud.slice(after), cursor: cloud.length, more: false, book: 'b1', full: false }) };
};
const { run } = await import('../sync.js'), ev = (id, k) => ({ id, at: 1, day: '2027-01-02', k, p: 'X' });
test('先有 App、后有云：那一种留在手里，云上认得以后补传，不重', async () => {
  const mine = [ev('a', 'blind'), ev('b', 'read'), ev('c', 'done')];
  await run(mine); assert.deepEqual(cloud.map((e) => e.id), ['a', 'c']);
  await run(mine); assert.deepEqual(cloud.map((e) => e.id), ['a', 'c']);
  knows.push('read'); await run(mine); assert.deepEqual(cloud.map((e) => e.id), ['a', 'c', 'b']);
  await run(mine); assert.equal(cloud.length, 3);
});
