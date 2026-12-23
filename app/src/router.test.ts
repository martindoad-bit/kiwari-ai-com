import { expect, it } from 'vitest';
import { lineIn } from './router';

it('从搜索点一句进来：地址最后是第几句，从 0 起', () => {
  expect(lineIn('/play/1.1-01/0')).toBe(0);
  expect(lineIn('/play/1.1-01/12?x=1')).toBe(12);
  for (const x of ['/play/1.1-01', '/play/1.1-01/', '/play/1.1-01/-1', '/play/1.1-01/1.5', '/play/1.1-01/abc']) expect(lineIn(x)).toBeUndefined();
});
