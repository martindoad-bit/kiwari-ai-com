/** 「没听懂」：停住，把那一句慢放一遍，放到一半字浮出来（先日文，再按出中文），进复习。底下的按钮、键盘都叫这一个 */
import { lost as remember } from '../review';
import { getLearn, keep, update } from '../store';
import { deck } from './deck';
import { isMade } from './list';
import { faceOf, reveal, seenIn } from './shown';
import { playOf } from './steps';

/** 等着浮出来的日文。没等到又按了：马上出，中文接着来 */
let due: { id: string; line: number; timer: number } | null = null;
const show = () => { if (due) { clearTimeout(due.timer); reveal(due.id, due.line, 'ja'); due = null; } };

export function lostNow() {
  show();
  const was = deck.view, x = deck.lost(); if (!x) return;
  const { clip: { id, lines }, line, secs } = x, { prefs } = getLearn();
  // 刚才看得见日文的，这一下给中文；看不见的，先给日文
  const face = faceOf({ show: prefs.show, mode: playOf(prefs.way).mode, twice: isMade(id), lines, i: line, at: was, seen: seenIn(id) });
  if (face.ja) { reveal(id, line, 'ja'); reveal(id, line, 'zh'); } else due = { id, line, timer: window.setTimeout(show, secs * 500) };
  update((l) => remember(l, id, line, Date.now(), lines[line])); keep();
}
