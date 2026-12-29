/** 揭晓写的「下次复习」，跟记下的那天是同一天。两页交给【答题】的 gap、onGrade 拿出来对。这里没有浏览器，页面当函数叫，钩子用假的 */
import { readFileSync } from 'node:fs';
import type { ReactElement } from 'react';
import { beforeAll, expect, it, vi } from 'vitest';
import type { RunProps } from '../quiz';
import { dayNo } from '../engine/day';
import { getMem, updateMem, type Mem, type Try } from '../store';
import type { Phrases } from '.';
import { leave, open } from './group';
import { LinesGo } from './Go';
import { LinesLearn } from './Learn';

const hooks = vi.hoisted(() => {
  const kept = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  return { state: [] as unknown[], at: 0, mounted: false, all: null as unknown };
});
vi.mock('react', async (real) => ({
  ...(await real<typeof import('react')>()),
  useState: (first: unknown) => { const i = hooks.at++; if (!(i in hooks.state)) hooks.state[i] = typeof first === 'function' ? (first as () => unknown)() : first; return [hooks.state[i], (x: unknown) => { hooks.state[i] = x; }]; },
  useEffect: (f: () => void) => { if (!hooks.mounted) f(); },
  useMemo: (f: () => unknown) => f(), useRef: (x: unknown) => ({ current: x }),
}));
vi.mock('../store', async (real) => { const s = await real<typeof import('../store')>(); return { ...s, useMem: () => s.getMem(), useLearn: () => s.getLearn() }; });
vi.mock('../quiz', async (real) => ({ ...(await real<typeof import('../quiz')>()), Run: () => null, useSound: () => ({}) }));
vi.mock('./parts', async (real) => ({ ...(await real<typeof import('./parts')>()), useLines: () => ({ all: hooks.all, wait: null }) }));
vi.mock('../router', () => ({ usePath: () => '/lines', back: () => {} }));
vi.mock('../time', () => ({ useSpend: () => {} }));
vi.mock('../audio', async (real) => ({ ...(await real<typeof import('../audio')>()), preload: () => {} }));

const all = JSON.parse(readFileSync('../content/phrases.json', 'utf8')) as Phrases, DAY = dayNo(Date.now());
beforeAll(() => { hooks.all = all; });

/** 打开一页，等它把一组题交给【答题】 */
async function run(page: () => ReactElement): Promise<RunProps> {
  const walk = page() as ReactElement<object>, Walk = walk.type as (p: object) => ReactElement<RunProps>;
  hooks.state = []; hooks.mounted = false;
  return vi.waitFor(() => { hooks.at = 0; const x = Walk(walk.props); hooks.mounted = true; expect(x.props.qs?.length).toBeTruthy(); return x.props; });
}
/** 以前答过的几回 */
const before = (id: string, tries: Try[]) => { const m: Mem = { s: 30, d: 5, due: DAY, last: tries.at(-1)!.day, from: tries[0].day, n: tries.length, tries }; updateMem((b) => ({ ...b, items: { [id]: m } })); };
const same = (p: RunProps, q: RunProps['qs'][number]) => { const days = p.gap(q, 3); p.onGrade(q, 3); expect(getMem().items[q.id].due - DAY).toBe(days); return days!; };

it('复习：这一回说出来了、证据才够，写的就是放远的那天，不是 14 天', async () => {
  before('s:1-01', [{ day: DAY - 40, g: 3, k: 'pick' }, { day: DAY - 30, g: 3, k: 'build' }]);
  const p = await run(LinesGo); expect(p.qs[0].k).toBe('say'); expect(same(p, p.qs[0])).toBeGreaterThan(14);
});
it('学新句子：答题当中别的设备同步来了老记录，写的跟记下的照样一样', async () => {
  updateMem((b) => ({ ...b, items: {} })); const g = open(getMem(), all, DAY, 5)!; leave({ ...g, at: g.ids.length });
  const p = await run(LinesLearn), q = p.qs.find((x) => x.k === 'mean')!;
  // 只用一种问法答对过、另一种答错过：这回还是那一种，证据不够
  before(q.id, [{ day: DAY - 40, g: 3, k: 'mean' }, { day: DAY - 30, g: 3, k: 'mean' }, { day: DAY - 20, g: 1, k: 'gap' }]);
  expect(same(p, q)).toBe(14);
});
