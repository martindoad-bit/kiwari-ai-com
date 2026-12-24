import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Unit } from '../types';
import { bankCard, quizOrder, quizPool, quizzesOf, testCard } from './cards';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit);

describe('题变成卡片', () => {
  it('每一题都做得了：听的有录音，选的正好一个对，选项不重样，说的有示范', () => {
    const cards = units.flatMap((u) => [...u.tests.map((t) => testCard(t, 'a')), ...u.bank.map((b) => bankCard(b, 'a'))]), bad: string[] = [];
    for (const c of cards) {
      const n = c.opts.filter((o) => o.right).length;
      if (c.how !== 'read' && !c.p.recording) bad.push(`${c.id} 没有录音`);
      if (c.how === 'say' ? c.opts.length || !c.show : n !== 1 || c.opts.length < 2 || new Set(c.opts.map((o) => o.text)).size !== c.opts.length) bad.push(`${c.id} 选项`);
      if (c.how === 'read' && !c.show) bad.push(`${c.id} 没东西看`);
      if (!c.why) bad.push(`${c.id} 没有说明`);
    }
    expect(bad).toEqual([]);
    expect(cards.length).toBeGreaterThan(1400);
  });
  it('同一个 seed 同一个顺序', () => {
    const t = units.find((u) => u.tests.length)!.tests[0];
    expect(testCard(t, 'x')).toEqual(testCard(t, 'x'));
  });
  const of = (...ids: string[]) => quizzesOf(ids.map((id) => units.find((x) => x.id === id)!), (u, g) => `${u}/${g}`), all = { modes: [], wrong: false };
  it('挑：怎么做的、哪一种、没答对的', () => {
    const xs = of('0.3');
    expect(quizPool(xs, () => false, all)).toHaveLength(106);
    expect(quizPool(xs, () => false, { ...all, modes: ['说'] }).every((b) => b.mode === '说')).toBe(true);
    expect(quizPool(xs, (id) => id !== '0.3-001', { ...all, wrong: true }).map((b) => b.id)).toEqual(['0.3-001']);
    expect(quizPool(xs, () => false, all, '餐馆')).toHaveLength(8);
  });
  it('几件事一起：听力题和题库混得到一处，「开口说」分得清是谁的', () => {
    const xs = of('0.3', '0.4', '0.8');
    expect(xs).toHaveLength(106 + 120 + 6);
    expect(new Set(xs.map((q) => q.id)).size).toBe(xs.length);
    expect(xs.filter((q) => q.group === '价格/开口说').length).toBe(13);
    expect(xs.at(-1)).toMatchObject({ mode: '听' });
    expect(xs.at(-1)!.card('a').opts).toHaveLength(3);
  });
  it('没答对过的在前，对过的里最久没做的先', () => {
    const xs = of('1.1'), was: Record<string, { last: boolean; at: number }> = { '1.1-T1': { last: true, at: 9 }, '1.1-T2': { last: true, at: 3 }, '1.1-T3': { last: false, at: 9 } };
    const ids = quizOrder(xs, (id) => was[id]).map((q) => q.id);
    expect(ids.slice(-2)).toEqual(['1.1-T2', '1.1-T1']);
    expect(ids).toHaveLength(8);
  });
});
