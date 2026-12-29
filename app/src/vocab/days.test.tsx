/** 复习单词：揭晓写的「几天后」，就是记下去的那天（裁决 142：证据看问法）。这里没有浏览器，拦下【答题】的 Run，拿它收到的两样 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { dayNo } from '../engine/day';
import type { RunProps } from '../quiz/types';
import { getMem, updateMem } from '../store';
import { WordsGo } from './Go';
import { all, mem } from './vocab.fixture';

const got = vi.hoisted(() => ({ run: null as unknown, round: null as unknown }));
/** Go 里排好的那一组是在 effect 里放进去的，这里跑不到：直接给它 */
vi.mock('react', async (real) => { const m = await real<typeof import('react')>(); return { ...m, useState: (x: unknown) => (x === null && got.round ? [got.round, () => {}] : m.useState(x)) }; });
vi.mock('../quiz', async (real) => ({ ...(await real<typeof import('../quiz')>()), Run: (p: unknown) => { got.run = p; return null; } }));
vi.mock('./parts', () => ({ useVocab: () => ({ all, wait: null }) }));
vi.mock('../store', async (real) => { const m = await real<typeof import('../store')>(); return { ...m, useLearn: () => m.getLearn(), useMem: () => m.getMem() }; });
vi.mock('../progress', async (real) => ({ ...(await real<typeof import('../progress')>()), useProgress: () => ({ due: { words: 0 } }) }));

it('写的天数跟记下的一样：换了问法才攒够证据的那一回', () => {
  const kept = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  const day = dayNo(Date.now()), id = 'w:会社', q = { id, k: 'zh' };
  // 听音对过两天、看中文错过一回：这回看中文对了，才算两种问法
  const tries = [{ day: day - 90, g: 3 as const, k: 'ear' }, { day: day - 60, g: 1 as const, k: 'zh' }, { day: day - 30, g: 3 as const, k: 'ear' }];
  updateMem((b) => ({ ...b, items: { [id]: mem({ s: 30, due: day, last: day - 30, from: day - 90, n: 3, tries }) } }));
  got.round = { qs: [q], can: () => true, seed: 'a' }; renderToStaticMarkup(createElement(WordsGo));
  const run = got.run as RunProps, days = run.gap(q as never, 3); run.onGrade(q as never, 3);
  expect(days).toBeGreaterThan(14); expect(getMem().items[id].due - day).toBe(days);
});
