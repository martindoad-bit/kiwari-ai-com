// 【系统：答题】单词、句子、复习几页共用的小零件。样子在 kit.css。先读 docs/系统.md。
import { useEffect, useState, type ReactNode } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { common, quiz, review, vocab } from '../copy';
import { dayNo } from '../engine/day';
import { Zh } from '../ui';
import './kit.css';

/* ---------- 哪天 ---------- */
export const today = (): number => dayNo(Date.now());
/** 今天是第几天。开着跨过换天的时候（早上 4 点），切走了再回来，都看一眼 */
export function useDay(): number {
  const [day, set] = useState(today);
  useEffect(() => {
    const look = () => set(today()), t = setInterval(look, 30_000); document.addEventListener('visibilitychange', look); addEventListener('pageshow', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); removeEventListener('pageshow', look); };
  }, []);
  return day;
}
/** 「下次复习：3 天后」。过了日子还没复习的，写今天 */
export const backOf = (days: number): string => quiz.back(Math.max(0, days));

/* ---------- 学到哪了 ---------- */
/** 一个词、一句话的小签。没学过的不写：一排都是，就看不见学过的了 */
export const StateTag = ({ state }: { state: 'new' | 'learning' | 'mastered' }) => (state === 'new' ? null : <em className="qz-tag" data-state={state}>{state === 'mastered' ? common.names.known : common.names.learning}</em>);
/** 一本、一组的小签：新的正从这里出 ／ 一个没学的都不剩了 */
export const SetTag = ({ on, done }: { on?: boolean; done?: boolean }): ReactNode => (on || done ? <em className="qz-tag set" data-state={done ? 'mastered' : 'learning'}>{done ? vocab.books.done : vocab.books.on}</em> : null);
/** 一条：深的是掌握了的，浅的是学过的。高矮自己在外面写：.xx .qz-bar{height:…} */
export const Bar = ({ seen, mastered, all }: { seen: number; mastered: number; all: number }) => { const w = (n: number) => ({ width: `${all ? (n / all) * 100 : 0}%` }); return <span className="qz-bar" aria-hidden="true"><i style={w(seen)} /><b style={w(mastered)} /></span>; };

/* ---------- 声音 ---------- */
/** 放不出来，说清楚为什么 */
export const Mute = ({ children }: { children: string }) => <p className="qz-mute" role="status"><VolumeX size={20} aria-hidden="true" /><span><Zh>{children}</Zh></span></p>;
/** 「不方便出声」那个键。const [quiet, turn] = useQuiet() */
export const QuietBtn = ({ on, turn }: { on: boolean; turn(): void }) => <button type="button" className="qz-link" aria-pressed={on} onClick={turn}>{on ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}{on ? review.loud : review.quiet}</button>;
