/** 接着聊的时候，文桑扮谁、谁先开口。纯函数，测试在 role.test.ts */
import type { Clip, Level, Want } from '../types';
import type { Role, TalkWay } from './prompts';

const MACHINE = /广播|语音|叫号|收银机|售票机|机器|播音员/;
/** 原来只有广播、机器在说的，换一个旁边能问的人 */
export interface Stand { station: string; shop: string; other: string }
export function roleOf({ lines }: Pick<Clip, 'lines'>, way: TalkWay, stand: Stand): Role {
  const them = lines.filter((l) => !l.isMe), people = them.filter((l) => l.speaker && !MACHINE.test(l.speaker)).map((l) => l.speaker), count = (w: string) => people.filter((x) => x === w).length;
  // 自己写的事，找说话最多的那个人：诊所里是医生，不是叫号的护士
  const one = way === 'on' ? people.at(-1) : way === 'own' ? [...new Set(people)].sort((a, b) => count(b) - count(a))[0] : people[0];
  if (one) return { name: one };
  const from = them[0]?.speaker ?? '';
  return { name: /^车/.test(from) ? stand.station : /店内|收银机/.test(from) ? stand.shop : stand.other, extra: true };
}
/** 你先开口：听完广播去问人；或者从头来，原来就是你先说的。自己写的事，对方先招呼 */
export const youFirst = ({ lines }: Pick<Clip, 'lines'>, way: TalkWay, role: Role) => way !== 'own' && ((way === 'on' && !!role.extra) || (way !== 'on' && !!lines[0]?.isMe));

/** 说得多难：这段的难度就在他挑的里面，照这段；不在，用他挑的里最近的 */
export const levelFor = (lv: Level, want: Want[]): Level => { const xs = want.filter((w): w is Level => w !== 'long'); return !xs.length || xs.includes(lv) ? lv : xs.reduce((a, b) => (Math.abs(b - lv) < Math.abs(a - lv) ? b : a)); };
/** 地址里的 lv=3,4 */
export const levelsIn = (query = ''): Want[] | null => { const s = new URLSearchParams(query).get('lv'); return s === null ? null : s.split(',').flatMap((x): Want[] => (x === 'long' ? ['long'] : /^[1-4]$/.test(x) ? [Number(x) as Level] : [])); };
