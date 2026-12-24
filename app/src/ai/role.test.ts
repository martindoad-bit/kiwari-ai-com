import { expect, it } from 'vitest';
import type { Line } from '../types';
import { levelFor, levelsIn, roleOf, youFirst } from './role';

const c = (...who: string[]) => ({ lines: who.map((speaker) => ({ speaker, isMe: speaker === '王' }) as Line) }), stand = { station: '站务员', shop: '店员', other: '工作人员' };
it('接着往下是最后说话的那个人，从头再来是最先说话的那个人', () => { const x = c('护士', '王', '医生', '王'); expect(roleOf(x, 'on', stand)).toEqual({ name: '医生' }); expect(roleOf(x, 'twist', stand)).toEqual({ name: '护士' }); });
it('机器不扮：有人就扮那个人，没有就请旁边的人，你去问', () => {
  expect(roleOf(c('收银机', '店员', '收银机'), 'on', stand)).toEqual({ name: '店员' });
  expect(roleOf(c('车内广播'), 'on', stand)).toEqual({ name: '站务员', extra: true }); expect(roleOf(c('店内广播'), 'on', stand).name).toBe('店员'); expect(roleOf(c('自动语音', '王'), 'on', stand).name).toBe('工作人员');
  expect(youFirst(c('车内广播'), 'on', { name: '站务员', extra: true })).toBe(true);
});
it('原来是你先开口的，从头再来还是你先；接着往下是对方先', () => { const x = c('王', '店员'); expect(youFirst(x, 'twist', { name: '店员' })).toBe(true); expect(youFirst(x, 'on', { name: '店员' })).toBe(false); expect(youFirst(c('店员', '王'), 'twist', { name: '店员' })).toBe(false); });
it('自己写的事：找说话最多的那个人，对方先开口', () => { const x = c('护士', '王', '医生', '王', '医生'); expect(roleOf(x, 'own', stand)).toEqual({ name: '医生' }); expect(youFirst(c('王', '店员'), 'own', { name: '店员' })).toBe(false); expect(youFirst(c('车内广播'), 'own', { name: '站务员', extra: true })).toBe(false); expect(youFirst(c('王', '店员'), 'scene', { name: '店员' })).toBe(true); });
it('难度跟着挑的走：这段就在里面，照这段；不在，用最近的', () => { expect([levelFor(2, [1, 2]), levelFor(1, [4]), levelFor(1, [3, 4]), levelFor(3, []), levelFor(2, ['long'])]).toEqual([2, 4, 3, 3, 2]); expect(levelsIn('lv=3,4,x')).toEqual([3, 4]); expect(levelsIn('lv=')).toEqual([]); expect(levelsIn('')).toBeNull(); });
