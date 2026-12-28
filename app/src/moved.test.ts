import { expect, it } from 'vitest';
import { moved } from './moved';

it('旧地址都到得了新的页面', () => {
  for (const [from, to] of [
    ['/book', '/review'], ['/saved', '/review'], ['/find', '/search'], ['/find?q=%E8%A2%8B%E5%AD%90', '/search?q=%E8%A2%8B%E5%AD%90'], ['/find?say=1&at=1', '/search'],
    ['/scenes', '/'], ['/go', '/play'], ['/listen/1.1', '/play'], ['/play/1.1-01/say', '/tell/1.1-01'],
    ['/unit/1.1/phrases', '/unit/1.1'], ['/unit/1.1/phrases?ask=say', '/say/1.1'], ['/unit/1.1/phrases?at=1.1-Q1%2F3', '/ask/1.1-Q1'], ['/unit/1.1/phrases?ask=1.1-Q2', '/ask/1.1-Q2'],
    ['/unit/1.1/quick', '/drill/1.1'], ['/unit/1.1/test', '/try/1.1'],
  ]) expect(moved(from), from).toBe(to);
});
it('现在的地址不动', () => { for (const p of ['/', '/scene/1', '/unit/1.1', '/unit/0.3/bank?of=*', '/play', '/play/1.1-01/3', '/ask/1.1-Q1', '/review/go', '/search?q=x', '/me', '/basics', '/basics/words/1-2', '/basics/lesson/1-03', '/basics/go', '/speak', '/speak/reply', '/speak/swap', '/speak/three?t=dinner', '/detail/5.L1']) expect(moved(p), p).toBeNull(); });
