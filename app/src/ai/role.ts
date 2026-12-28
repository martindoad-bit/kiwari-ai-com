/** 和文桑聊的时候，文桑扮谁、谁先开口、照原文的哪一截。纯函数，测试在 role.test.ts */
import type { Clip } from '../types';
import type { Role, TalkWay } from './prompts';

const MACHINE = /广播|语音|叫号|收银机|售票机|机器|播音员/, DOCTOR = /医生|牙医/;
/** 原来只有广播、机器在说的，换一个旁边能问的人 */
export interface Stand { station: string; shop: string; other: string }
export function roleOf({ lines }: Pick<Clip, 'lines'>, way: TalkWay, stand: Stand): Role {
  const them = lines.filter((l) => !l.isMe), people = them.filter((l) => l.speaker && !MACHINE.test(l.speaker)).map((l) => l.speaker), count = (w: string) => people.filter((x) => x === w).length;
  // 自己写的事，找说话最多的那个人。看病的是医生，不是叫号的护士，也不是挂号、结账两头都在的前台
  const one = way === 'on' ? people.at(-1) : way === 'own' ? people.find((x) => DOCTOR.test(x)) ?? [...new Set(people)].sort((a, b) => count(b) - count(a))[0] : people[0];
  if (one) return { name: one };
  const from = them[0]?.speaker ?? '';
  return { name: /^车/.test(from) ? stand.station : /店内|收银机/.test(from) ? stand.shop : stand.other, extra: true };
}
/** 你先开口：听完广播去问人；或者从头来，原来就是你先说的。自己写的事，对方先招呼 */
export const youFirst = ({ lines }: Pick<Clip, 'lines'>, way: TalkWay, role: Role) => way !== 'own' && ((way === 'on' && !!role.extra) || (way !== 'on' && !!lines[0]?.isMe));

/** 从第几句到第几句（不含） */
export type Span = [number, number];
/**
 * 长对话一截一截地换地方、换人，超市的店员和便利店的店员不是一个人：每一截分开。短的就是一整截。
 * 新写的长对话（x.L51 起）中间隔开的几截没有编号，是同一件事：还有原来那个人在说的，连着算
 */
function spansOf({ lines, parts }: Pick<Clip, 'lines' | 'parts'>): Span[] {
  const who = ([a, b]: Span) => lines.slice(a, b).filter((l) => !l.isMe).map((l) => l.speaker), out: Span[] = [];
  parts?.forEach((p, i) => { const now: Span = [p.from, parts[i + 1]?.from ?? lines.length], last = out.at(-1); if (last && !p.id && who(now).some((x) => who(last).includes(x))) last[1] = now[1]; else out.push(now); });
  return out.length ? out : [[0, lines.length]];
}
/** 文桑扮的这个人在哪一截：接着往下是他最后在的，从头来是他最先在的，自己写的事是他说得最多的 */
export function spanOf(clip: Pick<Clip, 'lines' | 'parts'>, way: TalkWay, { name }: Role): Span {
  const says = ([a, b]: Span) => clip.lines.slice(a, b).filter((l) => !l.isMe && l.speaker === name).length, his = spansOf(clip).filter(says);
  return (way === 'on' ? his.at(-1) : way === 'own' ? his.sort((a, b) => says(b) - says(a))[0] : his[0]) ?? [0, clip.lines.length];
}
