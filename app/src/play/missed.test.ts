import { expect, it } from 'vitest';
import { missed, type Moment } from './missed';

const lines = [{ isMe: false }, { isMe: true }, { isMe: false }, { isMe: false }];
const at = (x: Partial<Moment>) => missed({ lines, line: 2, phase: 'line', secs: 2, flowed: true, again: false, ...x });
it('正在放的这句', () => expect(at({})).toBe(2));
it('刚跳到下一句不到一秒：是刚才那句', () => expect([at({ line: 3, secs: 0.6 }), at({ line: 3, secs: 1 })]).toEqual([2, 3]));
it('他自己点过来的，就是这句', () => expect(at({ line: 3, secs: 0.1, flowed: false })).toBe(3));
it('放着你自己那句：不管放了多久、是不是自己点的，都是对方的上一句', () => expect([at({ line: 1, secs: 0.2 }), at({ line: 1, secs: 3 }), at({ line: 1, flowed: false }), at({ line: 1, phase: 'echo' }), at({ line: 1, phase: 'gap' }), at({ line: 1, phase: 'idle' })]).toEqual([0, 0, 0, 0, 0, 0]));
it('你刚说完、对方才开口：是对方再上一句', () => expect(at({ line: 2, secs: 0.4 })).toBe(0));
it('句子放完了、还在停顿里：刚放完的这句', () => expect(at({ phase: 'gap', secs: 0 })).toBe(2));
it('刚换到这一段：是这一段对方的头一句，不回上一段', () => {
  const me = [{ isMe: true }, { isMe: false }, { isMe: true }];
  expect([at({ phase: 'between', line: 0, secs: 0 }), at({ line: 0, secs: 0.3 }), at({ phase: 'idle', line: 0, secs: 0 }), at({ lines: me, phase: 'between', line: 0 }), at({ lines: me, line: 0, secs: 0.3 }), at({ lines: me, line: 0 })]).toEqual([0, 0, 0, 1, 1, 1]);
});
it('循环这段，刚放完又要从头来：是对方的最后一句', () => expect([at({ phase: 'between', line: 0, again: true }), at({ lines: lines.slice(0, 2), phase: 'between', line: 0, again: true })]).toEqual([3, 0]));
it('放完了停在最后，最后一句是你的：对方的上一句', () => expect(at({ lines: lines.slice(0, 2), line: 1, phase: 'rest' })).toBe(0));
it('轮到你说：是对方刚才那句。你连着说两句的，往前找到对方；一段都是你的，就是这句', () => {
  const all = [{ isMe: false }, { isMe: true }, { isMe: true }];
  expect([at({ phase: 'turn', line: 1 }), at({ lines: all, phase: 'turn' }), at({ lines: [{ isMe: true }], line: 0, phase: 'turn' })]).toEqual([0, 0, 0]);
});
