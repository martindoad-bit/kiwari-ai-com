import fs from 'node:fs';
import { expect, it } from 'vitest';
import { UNITS } from '../content';
import { repliesOf } from '../steps/ask';
import type { Unit } from '../types';
import { isEasy, isSmall } from './small';

it('照标点切开，每一截都谁都会，才算', () => {
  for (const x of ['はい、わかりました。', 'はい、これです。', 'あ、はい、すみません。', 'はい、お願いします。', 'ありがとうございます。', 'はーい。']) expect(isEasy(x), x).toBe(true);
  for (const x of ['大丈夫です。', 'はい、待ちます。', 'いえ、カードで。', 'ないです。', '承知しました。', 'すみません、もう一度お願いします。', '']) expect(isEasy(x), x).toBe(false);
});
it('「你要怎么说」和各种答法里命中的，跟存下的名单对得上', () => {
  const out: Record<string, string> = {}, hits = new Map<string, { zh: string; n: number }>();
  for (const id of Object.keys(UNITS)) {
    const u = JSON.parse(fs.readFileSync(`site/content/${id}.json`, 'utf8')) as Unit, add = (key: string, i: number, p: { ja: string; zh: string }) => { if (!isEasy(p.ja)) return; out[key] = [out[key], i].filter((x) => x !== undefined).join(' '); hits.set(p.ja, { zh: p.zh, n: (hits.get(p.ja)?.n ?? 0) + 1 }); };
    u.say.forEach((p, i) => add(`${id}-say`, i, p)); for (const a of u.asks) for (const x of repliesOf(a)) add(x.key, x.i, x.p);
  }
  if (process.env.SMALL) { fs.writeFileSync('src/data/small.json', `${JSON.stringify(out)}\n`); fs.writeFileSync(process.env.SMALL, [...hits].sort((a, b) => b[1].n - a[1].n).map(([ja, x]) => `${ja} ${x.zh} ×${x.n}`).join('\n')); return; }
  for (const [k, xs] of Object.entries(out)) for (const i of xs.split(' ')) expect(isSmall(`m:${k}/${i}`), `${k}/${i}`).toBe(true);
  expect(JSON.parse(fs.readFileSync('src/data/small.json', 'utf8'))).toEqual(out);
});
