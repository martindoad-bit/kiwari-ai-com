/** 听、说两步和小结里的判断。都是纯函数，测试在 practice-rules.test.ts */
import { LEVEL_NAME, type ClipHead, type ClipState, type Feel, type Half, type Learn, type Level, type Line, type SavedLine, type Talk, type Unit, type UnitHead, type ZhPlace } from '../types';
import type { Summary } from '../engine';
import { dayNo, lack, solid } from '../engine/levels';
import { tiny } from '../engine/pick';
import { dayText } from '../pages/qzDate';

/** 引擎里一天从早上 4 点算起，日期的写法跟着它 */
const NIGHT = 4 * 3600000;

/** 听一段，这一刻给看什么。feel：选了什么；todo：只听类，先问「你该怎么做」；answer：已经看了答案；open：点开了原文 */
export interface Shown {
  /** 标题可以说了：标题常常就是答案 */
  told: boolean;
  /** 原文，null 是不给。at：中文按哪个开关；mark：句子右边是收藏还是「没听清」 */
  text: { at: ZhPlace; mark: SavedLine['why']; hint: string } | null;
  /** 上次没听清的几句：标在原文里，还是单独列出来 */
  missed: 'mark' | 'list' | null;
}
export function shownFor({ feel, todo, answer, open }: { feel: Feel | null; todo: boolean; answer: boolean; open: boolean }): Shown {
  const told = feel === 0 || (feel !== null && (!todo || answer));
  const text = !open && !(told && feel !== 2) ? null
    : feel === 0 ? { at: 'lost' as const, mark: 'saved' as const, hint: '对着看一遍，点哪句放哪句' }
      : feel === 1 ? { at: 'check' as const, mark: 'missed' as const, hint: '点一句听，没听清的点右边' }
        : { at: 'check' as const, mark: 'saved' as const, hint: '点哪句放哪句' };
  return { told, text, missed: !told ? null : feel === 2 ? 'list' : 'mark' };
}

/**
 * 这次不看原文、正常速度全听懂了，而以前（今天之前）没有自己听懂：「昨天没听懂，今天听懂了」「昨天放慢才听懂，今天一遍就懂了」。
 * before 是听之前的记录。后来已经听懂过的，不再说第二遍。
 * how：这次是怎么听懂的。once 只听了一遍，没往回放；again 听了不止一遍；read 听完整段以后、选之前，打开原文对过。
 */
export function wonText(before: ClipState | undefined, now: number, how: 'once' | 'again' | 'read' = 'once'): string | null {
  if (before?.stuck === undefined || dayNo(before.stuck) >= dayNo(now) || (before.won && solid(before))) return null;
  const day = dayText(before.stuck - NIGHT, now - NIGHT);
  // 没听懂的当天又听懂过：当时是哪一种，记录里已经没有了
  if (solid(before) || how === 'read') return `${day}没全懂，今天全懂了`;
  const why = lack(before);
  if (why === 'none') return `${day}没听懂，今天听懂了`;
  if (why === 'part') return `${day}大概懂，今天全懂了`;
  return why === 'slow' ? `${day}放慢才听懂，今天${how === 'once' ? '一遍就懂了' : '不放慢也懂了'}` : `${day}看了原文才懂，今天${how === 'once' ? '一遍就懂了' : '不看也懂了'}`;
}

/** 说完一段，结束页的标题。mine：一共要说几句；bad：没说好几句 */
export const saidTitle = (mine: number, bad: number) => (mine === 1 ? (bad ? '这一句没说好' : '这一句说完了') : !bad ? `${mine} 句说完了` : bad === mine ? `这 ${mine} 句都没说好` : `${mine} 句，${bad} 句没说好`);
/** 说完以后，下次什么时候再说。step：以前自己说出来过几次；looked：说出来了、但看了中文的有几句 */
export function speakAgain(fresh: boolean, spoke: 0 | 1 | 2, step = 0, looked = 0): string {
  if (fresh) return step > 0 && spoke > 0 ? '过几天再说一遍' : '明天不看中文，再说一遍';
  return spoke === 2 ? '过几天再说一遍' : looked ? `有 ${looked} 句看了中文，明天再说一遍` : '明天再说一遍';
}

/** 接着上次答题：每一题都还在，答过的也都是前面那几题，才接着；内容换过了就重新出题 */
export function halfFits(h: Half, unit: Unit): boolean {
  const { step: s, at } = h;
  if (s.unit !== unit.id) return false;
  if (s.kind === 'quick') {
    const key = (x: { ask: string; variant: number }) => `${x.ask}:${x.variant}`, past = new Set(s.items.slice(0, at).map(key));
    return s.items.every((q) => { const v = unit.asks.find((a) => a.id === q.ask)?.variants[q.variant]; return !!v && !v.off; }) && (h as Half<'quick'>).answers.every((a) => past.has(key(a)));
  }
  const ids = s.kind === 'check' ? s.tests : s.items, have = new Set((s.kind === 'check' ? unit.tests : unit.bank).map((x) => x.id)), past = new Set(ids.slice(0, at));
  return ids.every((id) => have.has(id)) && h.answers.every((a) => past.has('test' in a ? a.test : 'item' in a ? a.item : ''));
}

/** 一轮：对方说几句，然后你说一句。只应一声「はい」的，不停下来等你，跟对方的话一起放过去。最后一轮可能只有对方的话 */
export interface Turn { them: number[]; me: number | null }
export function turnsOf(lines: Pick<Line, 'isMe' | 'ja'>[]): Turn[] {
  const big = lines.some((l) => l.isMe && !tiny(l.ja)), out: Turn[] = []; let them: number[] = [];
  lines.forEach((l, i) => { if (l.isMe && (!big || !tiny(l.ja))) { out.push({ them, me: i }); them = []; } else them.push(i); });
  if (them.length) out.push({ them, me: null });
  return out;
}
/** 接着上次说：段落还在，说过的都是前面那几句，才接着；内容换过了就从头说 */
export function talkFits(x: Talk, unit: Unit): boolean {
  const clip = unit.clips.find((c) => c.id === x.step.clip); if (!clip || x.step.unit !== unit.id) return false;
  const turns = turnsOf(clip.lines), past = turns.slice(0, x.at).flatMap((t) => (t.me === null ? [] : [t.me])), marked = Object.keys(x.marks).map(Number);
  return x.at <= turns.length && past.length === marked.length && marked.every((i) => past.includes(i));
}

/** 段落在目录里叫什么。标题常常就是答案：只听类没听过的写「第 3 段」（同一档里的第几段），「另外的对话」一直写「另外的第 3 段」 */
export function clipName(learn: Learn, head: UnitHead, clip: ClipHead): string {
  const nth = (f: (c: ClipHead) => boolean) => head.clips.filter(f).findIndex((c) => c.id === clip.id) + 1;
  if (clip.use === 'exam') return `另外的第 ${nth((c) => c.use === 'exam')} 段`;
  if (head.type === '只听' && !learn.clips[clip.id]?.heard) return `第 ${nth((c) => c.use !== 'exam' && c.lv === clip.lv)} 段`;
  return clip.title;
}

/** 练收藏的一轮，最多 n 句：新的在前，这次打开以后练过的排到后面。mine：看中文说日语，只练用户自己那一方的话 */
export function savedRound(saved: SavedLine[], why: SavedLine['why'], mine: boolean, done: (s: SavedLine) => boolean, n: number): SavedLine[] {
  const all = saved.filter((s) => s.why === why && (!mine || s.isMe)).sort((a, b) => b.at - a.at);
  return [...all.filter((s) => !done(s)), ...all.filter(done)].slice(0, n);
}

/** 这一组什么都没练成：录音全放不出来，都跳过了 */
export const nothingDone = (s: Pick<Summary, 'listened' | 'told' | 'unsaid' | 'quick' | 'check' | 'bank'>) => !s.listened && !s.told && !s.unsaid.length && ![s.quick, s.check, s.bank].some(([, all]) => all);

/** 小结标题下面那一行，一项一项的，只在逗号后面换行 */
export const sumText = (s: Pick<Summary, 'minutes' | 'listened' | 'understood' | 'helped' | 'told'>) => [
  `${s.minutes} 分钟`, ...(s.listened ? [`听了 ${s.listened} 段`, `全懂 ${s.understood} 段`] : []), ...(s.helped ? [`放慢或看原文才懂 ${s.helped} 段`] : []), ...(s.told ? [`说出 ${s.told} 句`] : []),
];

/** 小结里说档位：变了才说 */
export function levelText(from: Level, to: Level): string | null {
  const name = `「${LEVEL_NAME[to]}」`;
  if (to === from) return null;
  return to > from ? `能听${name}这一档了` : `下次先听几段${name}的`;
}
