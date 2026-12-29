import fs from 'node:fs';
import { beforeAll, expect, it, vi } from 'vitest';
import { getUnit, UNITS } from '../content';
import { kindsOf } from '../steps/kinds';
import { SOLE } from './sole';

beforeAll(() => { vi.stubGlobal('fetch', async (url: string) => { const p = `site/content/${/([^/]+\.json)/.exec(url)![1]}`; return { ok: fs.existsSync(p), json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) }; }); });

it('换不出别的考法的几问，跟 sole.ts 的名单一样', async () => {
  const sole: string[] = [];
  for (const id of Object.keys(UNITS)) { const u = await getUnit(id); for (const a of u.asks) if (!a.variants.some((_, v) => kindsOf(u, a.id, v).length > 1)) sole.push(a.id); }
    // 出题的规矩改了，名单跟着变：SOLE=1 npx vitest run src/review/show.test.ts 会重写 sole.ts
    if (process.env.SOLE) { const p = 'src/review/sole.ts', t = fs.readFileSync(p, 'utf8'), rows = sole.reduce<string[]>((xs, x) => { const last = xs.at(-1); return last === undefined || last.length + x.length > 150 ? [...xs, x] : [...xs.slice(0, -1), `${last} ${x}`]; }, []); fs.writeFileSync(p, `${t.slice(0, t.indexOf('`') + 1)}\n${rows.join('\n')}\n${t.slice(t.lastIndexOf('`'))}`); }
    else expect(sole).toEqual([...SOLE]);
}, 60000);
