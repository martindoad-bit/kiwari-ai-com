import { afterEach, expect, it, vi } from 'vitest';
import { lineIn, up } from './router';

it('从搜索点一句进来：地址最后是第几句，从 0 起', () => {
  expect(lineIn('/play/1.1-01/0')).toBe(0);
  expect(lineIn('/play/1.1-01/12?x=1')).toBe(12);
  for (const x of ['/play/1.1-01', '/play/1.1-01/', '/play/1.1-01/-1', '/play/1.1-01/1.5', '/play/1.1-01/abc']) expect(lineIn(x)).toBeUndefined();
});

afterEach(() => { vi.unstubAllGlobals(); });
/** 在 at 这一页，上一页是 from（没有就是直接打开的），叫 up(to)：退回去了，还是换掉了 */
function went(at: string, from: string | null, to: string): string {
  let got = ''; const state = from === null ? {} : { d: 1, from };
  vi.stubGlobal('location', { hash: `#${at}` }); vi.stubGlobal('dispatchEvent', () => true); vi.stubGlobal('HashChangeEvent', class {});
  vi.stubGlobal('history', { state, back: () => { got = 'back'; }, replaceState: (_: object, __: string, url: string) => { got = url; } });
  up(to); return got;
}
it('去上面一层：上一页就是它，退回去；不是，换成它', () => {
  expect(went('/speak/topic?t=dinner', '/speak/topic', '/speak/topic')).toBe('back');
  expect(went('/start', '/', '/')).toBe('back');
  expect(went('/speak/topic?t=dinner', '/me', '/speak/topic')).toBe('#/speak/topic');
  expect(went('/speak/topic?t=dinner', null, '/speak/topic')).toBe('#/speak/topic');
});
it('换了版本，浏览器里还开着旧地址：上一页也是旧地址、现在到同一页的，退回去，不会按一次返回还在原地', () => {
  expect(went('/basics/lesson/1-03', '/basics', '/words')).toBe('back');
  expect(went('/speak/topic?t=dinner', '/speak/three', '/speak/topic')).toBe('back');
  expect(went('/speak/swap', '/speak', '/speak')).toBe('back');
  expect(went('/basics/go', '/basics', '/words/go')).toBe('#/words/go');
  expect(went('/basics', '/', '/words')).toBe('#/words');
});
