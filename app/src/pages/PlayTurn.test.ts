import { expect, it } from 'vitest';
import type { TurnPick } from '../steps/turn-pick';
import { counts, mustPick, NEW, stageOf, UNKNOWN, type Turn } from './PlayTurn';

const pick: TurnPick = { opts: [] }, on = (x: Partial<Turn>): Turn => ({ pick, knows: false, ...NEW, ...x }), turn = { turn: true, on: false }, demo = { turn: false, on: true }, off = { turn: false, on: false };

it('头一次：三句等他选；选了先亮对错，再揭开；放示范、跟着说的时候一直在', () => {
  expect(stageOf(on({}), turn)).toBe('ask');
  for (const at of [turn, demo]) { expect(stageOf(on({ picked: 1 }), at)).toBe('mark'); expect(stageOf(on({ picked: 1, open: true }), at)).toBe('told'); }
  expect(stageOf(on({ picked: 1, open: true }), off)).toBeNull();
});
it('点了「不知道」，跟选了一样往下走', () => { expect(stageOf(on({ picked: UNKNOWN }), turn)).toBe('mark'); expect(stageOf(on({ picked: UNKNOWN, open: true }), demo)).toBe('told'); });
it('以前哪天选对过：盖住，点了「提示」才出三句', () => { expect(stageOf(on({ knows: true }), turn)).toBe('cover'); expect(stageOf(on({ knows: true, hint: true }), turn)).toBe('ask'); });
it('凑不齐三句的，什么都不多摆', () => { expect(stageOf(on({ pick: null, knows: true }), turn)).toBeNull(); expect(stageOf(null, turn)).toBeNull(); });
it('没选就过去了的，放示范的时候不摆', () => { expect(stageOf(on({}), demo)).toBeNull(); expect(stageOf(on({ knows: true }), demo)).toBeNull(); });
it('没选之前，「说完了」不给点；盖住的、照老样子的能点', () => { expect((['wait', 'ask'] as const).every(mustPick)).toBe(true); expect([null, 'cover', 'mark', 'told'].some((s) => mustPick(s as null))).toBe(false); expect(stageOf(on({ pick: undefined }), turn)).toBe('wait'); });
it('刚放给他听过才选对的，不记；选错的总是记', () => { expect([counts({ heard: false }, true), counts({ heard: false }, false), counts({ heard: true }, true), counts({ heard: true }, false)]).toEqual([true, true, false, true]); });
