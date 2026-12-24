import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import table from '../data/pairs.json';
import { tiny } from '../engine';
import type { Learn, Unit } from '../types';
import { repliesOf } from './ask';
import { bare } from './options';
import { lineAt, pairOf } from './pairs';
import { speaksFor } from './walk';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), at = (id: string) => units.find((u) => u.id === id)!;
/** 「怎么答」里，没有哪种问法带着的那几句 */
const loose = units.flatMap((u) => u.asks.flatMap((a) => { const own = new Set(a.variants.flatMap((v) => (!v.off && v.recording && v.reply ? [bare(v.reply.ja)] : []))); return repliesOf(a).filter((x) => x.i < 100 && x.p.recording && !tiny(x.p.ja) && !own.has(bare(x.p.ja))).map((x) => ({ u, id: x.id, ja: x.p.ja })); }));

/** 拆到同一件事里别的问去的：新的练习不出了，说过它的老记录还在，对方那句照样要有 */
const moved = units.flatMap((u) => u.asks.flatMap((a) => a.replies.flatMap((r, i) => (r.off && u.asks.some((b) => b !== a && repliesOf(b).some((x) => bare(x.p.ja) === bare(r.ja))) ? [{ u, id: `${a.id}/r/${i}`, ja: r.ja }] : []))));

it('没有现成配着的，每一句都有人念过，写在表里（新加的念一遍再写进 pairs.json）', () => { expect([...loose, ...moved].filter(({ id }) => !(id in table)).map((x) => `${x.id} ${x.ja}`)).toEqual([]); });
it('表里写的都找得到，都有录音；不用了的已经拿掉', () => { const ids = new Set([...loose, ...moved].map((x) => x.id)); for (const [id, to] of Object.entries(table)) { expect(ids.has(id), id).toBe(true); if (to) expect(lineAt(at(id.split('-')[0]), to), `${id} ${to}`).toBeDefined(); } });
it('练说：对方先开口的那句，不是自己带着这句答法的，就是表里的', () => {
  const NEW = { cards: {}, blooms: {} } as unknown as Learn;
  for (const u of units) for (const x of speaksFor(NEW, u, 'a', false, 999)) {
    const m = /^m:(.+-Q\d+)\/r\/(\d+)$/.exec(x.key); if (!m || !x.them) continue; const id = `${m[1]}/r/${m[2]}`, own = 'reply' in x.them && bare((x.them as { reply?: { ja: string } | null }).reply?.ja ?? '') === bare(x.p.ja);
    expect(own || lineAt(u, pairOf(id)) === x.them, `${id} ${x.them.ja} → ${x.p.ja}`).toBe(true);
  }
  const line = (u: string, k: string) => speaksFor(NEW, at(u), 'a', false, 999).find((x) => x.key === `m:${k}`); expect(line('8.6', '8.6-Q4/r/2')?.them?.ja).toBe('今の角、止まれの標識がありましたよね。'); expect(line('15.3', '15.3-Q5/r/0')?.them).toBeUndefined(); expect(line('2.6', '2.6-Q3/r/2')).toBeUndefined();
  // 「你要怎么说」也是：程序找错的，tools/leads.mjs 里换掉了
  expect(line('11.2', '11.2-say/1')?.them?.ja).toBe('新しいご住所はもう決まってますか？'); expect(line('3.8', '3.8-say/7')?.them).toBeUndefined();
});
