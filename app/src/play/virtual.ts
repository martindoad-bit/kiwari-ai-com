/** 临时拼起来的「对话」：手帐里的句子、一件事的各种问法、你要说的。没有整段录音，一句一个录音，播放页照样能放、留空、循环 */
import { getClip, getUnit, unitOf } from '../content';
import { getLearn } from '../store';
import { rateOf } from '../audio/timing';
import { canSay } from '../audio/voice';
import { dayNo } from '../engine';
import { waysOf } from '../steps/ask';
import { inOrder, lineOfNote, notesIn, onceEach, packOf, whereOf } from '../notes';
import type { Clip, Line, Note, Phrase, Variant } from '../types';

/**
 * book 手帐里没记住的句子（book/word、book/say、book/line 只要一种；book/last 最近一天记的；book/scene/5 一个地方的；book/pack/编号 自己凑的一组；book/ids/编号,编号 指定几条，照写的先后放）
 * ask/1.1-Q1 一件事的各种问法；asks/1.1 这里所有的问法；say/1.1 你要说的
 * 没有录音的（自己加的、AI 写的、补的几句）recording 是空的，放的时候手机念；手机没有日语声音就不放进来
 */
export const isMade = (id: string) => /^(book|ask|asks|say)(\/|$)/.test(id);
async function make(id: string, all: Line[]): Promise<Clip | null> {
  const lines = all.every((l) => l.recording) || await canSay() ? all : all.filter((l) => l.recording);
  return lines.length ? { id, title: '', use: 'main', scene: '', note: null, lines, track: null, lv: 2, pace: 0, noise: 0, point: '' } : null;
}
const lineOf = (p: Phrase | Variant, isMe: boolean): Line => ({ speaker: '', isMe, ja: p.ja, zh: p.zh, kana: p.kana, ruby: p.ruby, recording: p.recording ?? '', rate: 1 });

/** 手帐里哪几条，跟手帐里从上到下一样的顺序。凑成一组的、指定的，记住了的也在里面 */
export function notesFor(id: string): Note[] {
  const [, what, arg = ''] = id.split('/'), learn = getLearn(), pack = what === 'pack' ? packOf(learn, decodeURIComponent(arg)) : undefined;
  if (what === 'ids') { const by = new Map(learn.book.map((n) => [n.id, n])); return arg.split(',').flatMap((x) => by.get(decodeURIComponent(x)) ?? []); }
  if (what === 'pack') return pack ? inOrder(notesIn(learn, pack)) : [];
  const live = inOrder(learn.book.filter((n) => !n.known));
  if (what === 'word' || what === 'say' || what === 'line') return live.filter((n) => n.kind === what);
  if (what === 'last') { const today = dayNo(Date.now()), old = live.filter((n) => dayNo(n.at) < today), from = old.length ? old : live, d = Math.max(0, ...from.map((n) => dayNo(n.at))); return from.filter((n) => dayNo(n.at) === d); }
  if (what === 'scene') return live.filter((n) => String(whereOf(n)) === arg);
  return live;
}
const book = async (id: string): Promise<Clip | null> => make(id, await Promise.all(onceEach(notesFor(id)).map(async (n): Promise<Line> => {
  const { from: f } = n, c = f.recording && f.clip ? await getClip(f.clip).catch(() => null) : null, l = c?.lines[f.line];
  // 内容改过、对不上了，就用记的时候存下的那句
  return l && c && l.ja === f.ja ? { ...l, rate: rateOf(c, l.isMe, 1), origin: { clip: f.clip, line: f.line }, note: n.id } : lineOfNote(n);
})));
export async function makeClip(id: string): Promise<Clip | null> {
  const [kind, arg] = id.split('/');
  if (kind === 'book') return book(id);
  const u = await getUnit(unitOf(arg)), asks = kind === 'ask' ? u.asks.filter((a) => a.id === arg) : u.asks;
  if (kind === 'say') return make(id, u.say.map((p) => lineOf(p, true)));
  return make(id, asks.flatMap((a) => waysOf(a).map(({ p }) => ({ ...lineOf(p, false), q: a.id }))));
}
/** 一段对话，真的、临时拼的都行 */
export const loadClip = (id: string): Promise<Clip | null> => (isMade(id) ? makeClip(id) : getClip(id));
