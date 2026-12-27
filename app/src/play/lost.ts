/** 「没听懂」：停住，把那一句慢放一遍，放到一半出日文，放完出中文，进复习。再按就是再慢放一遍。底下的按钮、键盘都叫这一个 */
import { lost as remember } from '../review';
import { getLearn, keep, update } from '../store';
import { deck } from './deck';
import { isMade } from './list';
import { faceOf, reveal, seenIn } from './shown';
import { playOf } from './steps';

/** 还没露出来的：哪一句，日文、中文各等哪个定时。没等到又按了，马上都出 */
let due: { id: string; line: number; timers: number[] } | null = null;
const show = () => { if (!due) return; const { id, line, timers } = due; due = null; timers.forEach((t) => clearTimeout(t)); reveal(id, line, 'ja'); reveal(id, line, 'zh'); };

export function lostNow() {
  show();
  const was = deck.view, x = deck.lost(); if (!x) return;
  const { clip: { id, lines }, line, secs } = x, { prefs } = getLearn();
  // 刚才就看得见的，接着看得见（跟读空着的那几秒亮的日文，这会儿留住）；看不见的，日文等到一半，中文等到放完
  const face = faceOf({ show: prefs.show, mode: playOf(prefs.way).mode, twice: isMade(id), lines, i: line, at: was, seen: seenIn(id) });
  if (face.ja) reveal(id, line, 'ja');
  if (face.zh) reveal(id, line, 'zh');
  if (!face.ja || !face.zh) due = { id, line, timers: [...(face.ja ? [] : [window.setTimeout(() => reveal(id, line, 'ja'), secs * 500)]), window.setTimeout(show, secs * 1000)] };
  update((l) => remember(l, id, line, Date.now(), lines[line])); keep();
}
