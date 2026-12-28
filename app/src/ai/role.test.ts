import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Clip, Line } from '../types';
import { roleOf, spanOf, youFirst } from './role';

const c = (...who: string[]) => ({ lines: who.map((speaker) => ({ speaker, isMe: speaker === '王' }) as Line) }), stand = { station: '站务员', shop: '店员', other: '工作人员' };
it('接着往下是最后说话的那个人，从头再来是最先说话的那个人', () => { const x = c('护士', '王', '医生', '王'); expect(roleOf(x, 'on', stand)).toEqual({ name: '医生' }); expect(roleOf(x, 'twist', stand)).toEqual({ name: '护士' }); });
it('机器不扮：有人就扮那个人，没有就请旁边的人，你去问', () => {
  expect(roleOf(c('收银机', '店员', '收银机'), 'on', stand)).toEqual({ name: '店员' });
  expect(roleOf(c('车内广播'), 'on', stand)).toEqual({ name: '站务员', extra: true }); expect(roleOf(c('店内广播'), 'on', stand).name).toBe('店员'); expect(roleOf(c('自动语音', '王'), 'on', stand).name).toBe('工作人员');
  expect(youFirst(c('车内广播'), 'on', { name: '站务员', extra: true })).toBe(true);
});
it('原来是你先开口的，从头再来还是你先；接着往下是对方先', () => { const x = c('王', '店员'); expect(youFirst(x, 'twist', { name: '店员' })).toBe(true); expect(youFirst(x, 'on', { name: '店员' })).toBe(false); expect(youFirst(c('店员', '王'), 'twist', { name: '店员' })).toBe(false); });
it('自己写的事：找说话最多的那个人，对方先开口', () => { const x = c('护士', '王', '医生', '王', '医生'); expect(roleOf(x, 'own', stand)).toEqual({ name: '医生' }); expect(youFirst(c('王', '店员'), 'own', { name: '店员' })).toBe(false); expect(youFirst(c('车内广播'), 'own', { name: '站务员', extra: true })).toBe(false); expect(youFirst(c('王', '店员'), 'scene', { name: '店员' })).toBe(true); });

/* 长对话：一截一截换地方、换人 */
const longs = JSON.parse(readFileSync(new URL('../../site/content/long.json', import.meta.url), 'utf8')) as Clip[], of = (id: string) => longs.find((l) => l.id === id)!;
it('长对话里自己写的事：看病的是医生，两头都在的前台说得再多也不算；别处还是说话最多的那个', () => {
  const x = { ...c('前台', '王', '前台', '医生', '王', '医生', '医生', '前台', '王', '前台'), parts: [{ id: 'a', from: 0 }, { id: 'b', from: 3 }, { id: 'c', from: 7 }] };
  expect(roleOf(x, 'own', stand)).toEqual({ name: '医生' }); expect(spanOf(x, 'own', { name: '医生' })).toEqual([3, 7]);
  expect(['5.L1', '5.L2', '5.L3', '5.L4', '5.L51', '1.L3'].map((id) => roleOf(of(id), 'own', stand).name)).toEqual(['医生', '医生', '医生', '医生', '牙医', '店员']);
  expect(spanOf(of('5.L1'), 'own', { name: '医生' })).toEqual([8, 17]);
});
it('照场合从头来：只演他在的那一截，后面换了地方、换了人的不算他的', () => {
  expect(roleOf(of('1.L1'), 'scene', stand)).toEqual({ name: '楼下的人' }); expect(spanOf(of('1.L1'), 'scene', { name: '楼下的人' })).toEqual([0, 6]);
  // 超市的店员和便利店的店员不是一个人
  expect(spanOf(of('1.L3'), 'scene', { name: '店员' })).toEqual([0, 4]);
});
it('新写的长对话中间隔开，还是那个人的，算一截；换了人就断开', () => {
  expect(spanOf(of('1.L52'), 'scene', { name: '店员' })).toEqual([0, 24]); expect(spanOf(of('1.L51'), 'scene', { name: '店员' })).toEqual([0, 25]);
  expect(spanOf(of('5.L51'), 'scene', { name: '牙医' })).toEqual([0, 19]); expect(spanOf(of('14.L52'), 'scene', { name: '前台' })).toEqual([0, 6]);
});
it('每一段长对话：扮的是真说过话的人，不扮机器；那一截里真有他，谁先开口跟原文一样', () => {
  for (const l of longs) for (const way of ['scene', 'own'] as const) {
    const role = roleOf(l, way, stand), [a, b] = spanOf(l, way, role), mine = l.lines.slice(a, b); expect(role.extra, l.id).toBeUndefined();
    expect(mine.some((x) => !x.isMe && x.speaker === role.name), `${l.id} ${way}`).toBe(true); expect(mine.some((x) => x.isMe), `${l.id} ${way}`).toBe(true);
    if (way === 'scene') { expect(a, l.id).toBe(0); expect(youFirst(l, way, role), l.id).toBe(!!l.lines[0].isMe); }
  }
});
it('短对话、只有广播的，就是整段', () => { expect(spanOf(c('护士', '王', '医生'), 'scene', { name: '护士' })).toEqual([0, 3]); expect(spanOf(c('车内广播'), 'on', { name: '站务员', extra: true })).toEqual([0, 1]); });
