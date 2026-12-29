// 【系统：页·句子】跟页·单词一样的几样，先垫着的一份。先读 docs/系统.md。
/**
 * 名字、用法照 vocab/parts.tsx 的来。两边合到一起以后，该挪到【答题】去（src/quiz/，单词、句子、复习都够得着），这个文件整个删掉，import 换一行。
 * 这里多一样：放一句的时候能慢放，放完了说得出是放完了还是断了（跟 quiz/sound.ts 一个用法）。
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { BLOCKED, canSay, hush, rateNow, say, stopOthers, useCanSay, whyFailed } from '../audio';
import { common, quiz, review, vocab } from '../copy';
import { dayNo } from '../engine/day';
import { gap, next } from '../memory';
import { spoken, useEar } from '../steps/ear';
import { getMem, updateMem, type Grade } from '../store';
import { Zh } from '../ui';
import type { Saying, State } from '.';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const today = () => dayNo(Date.now());
/** 今天是第几天。开着跨过换天的时候（早上 4 点），切走了再回来，都看一眼 */
export function useDay(): number {
  const [day, set] = useState(today);
  useEffect(() => {
    const look = () => set(today()), t = setInterval(look, 30_000); document.addEventListener('visibilitychange', look); addEventListener('pageshow', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); removeEventListener('pageshow', look); };
  }, []);
  return day;
}

/* ---------- 记 ---------- */
/** 记一回。同一天只认头一回，那是【记忆曲线】管的 */
export const mark = (id: string, g: Grade, k: string): void => updateMem((b) => { const was = b.items[id], now = next(was, g, today(), k); return now === was ? b : { ...b, items: { ...b.items, [id]: now } }; });
/** 这么答，几天后再来 */
export const daysOf = (id: string, g: Grade): number => gap(getMem().items[id], g, today());
/** 「下次复习：3 天后」 */
export const backOf = (days: number): string => quiz.back(Math.max(0, days));

/* ---------- 出声 ---------- */
/** 不方便出声：这回打开 App 期间都算，关了就忘。页面不自己放声音，要开口的题改成拼句 */
let quiet = false;
export const isQuiet = () => quiet;
export function useQuiet(): [boolean, () => void] { const [on, set] = useState(quiet); return [on, () => { quiet = !on; set(quiet); if (quiet) { hush(); stopOthers(); } }]; }
export const QuietBtn = ({ on, turn }: { on: boolean; turn(): void }) => <button type="button" className="sen-link" aria-pressed={on} onClick={turn}>{on ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}{on ? review.loud : review.quiet}</button>;

type Said = Pick<Saying, 'ja' | 'kana' | 'recording'>;
/** done 放完了；cut 被打断；blocked 浏览器没让自己放，等他点；failed 放不出来 */
export type Heard = 'done' | 'cut' | 'blocked' | 'failed';
export interface Sound {
  /** 放得了：有录音，或者手机念得出日语。null 是还在问手机 */
  can(p: Said): boolean | null;
  /** 没有录音，是手机在念 */
  phone(p: Said): boolean;
  on(k: string): boolean;
  play(k: string, p: Said, slow?: boolean): Promise<Heard>;
  stop(): void;
}
/** 离开这一页就停。底下小播放条在放的对话不归这里管 */
export function useSound(): Sound {
  const ear = useEar(), now = useCanSay(), [asked, setAsked] = useState(now), alive = useRef(true), phone = now || (asked ? false : null);
  // 有的手机过一会儿才把声音列出来，等它一下
  useEffect(() => { let on = true; void canSay().then(() => { if (on) setAsked(true); }); return () => { on = false; }; }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; hush(); stopOthers(); }; }, []);
  return {
    can: (p) => !!p.recording || phone, phone: (p) => !p.recording && !!phone, on: ear.on, stop: ear.stop,
    play: async (k, p, slow) => {
      if (!p.recording && !phone) return 'failed';
      if (await ear.play(k, p, { slow, quiet: true })) return 'done';
      const why = p.recording ? whyFailed() : null;
      // 来电话、切出去断的，不算放不出来
      if (!alive.current || !why || why === common.sound.cut) return 'cut';
      if (why === BLOCKED) return 'blocked';
      // 录音没读到的，手机念得出就让手机念
      return phone ? (await say(spoken(p), k, 0.9 * rateNow()) ? 'done' : 'cut') : 'failed';
    },
  };
}
export const Mute = ({ children }: { children: string }) => <p className="sen-mute" role="status"><VolumeX size={20} aria-hidden="true" /><span><Zh>{children}</Zh></span></p>;

/* ---------- 学到哪了 ---------- */
/** 一句的小签。没学过的不写：一排都是，就看不见学过的了 */
export const StateTag = ({ state }: { state: State }) => (state === 'new' ? null : <em className="sen-tag" data-state={state}>{state === 'mastered' ? common.names.known : common.names.learning}</em>);
/** 一组的小签：新的从这一组里出 ／ 一个没学的都不剩了 */
export const SetTag = ({ on, done }: { on?: boolean; done: boolean }): ReactNode => (on || done ? <em className="sen-tag set" data-state={done ? 'mastered' : 'learning'}>{done ? vocab.books.done : vocab.books.on}</em> : null);
/** 一条：深的是掌握了的，浅的是学过的 */
export const Bar = ({ seen, mastered, all }: { seen: number; mastered: number; all: number }) => <span className="sen-bar" aria-hidden="true"><i style={{ width: `${(seen / all) * 100}%` }} /><b style={{ width: `${(mastered / all) * 100}%` }} /></span>;
