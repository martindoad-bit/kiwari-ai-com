/** 复述三种都用的零件 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeftRight, BookmarkCheck, BookmarkPlus, Check, ChevronDown, ChevronLeft, Mic, Play, Square, Volume2, type LucideIcon } from 'lucide-react';
import { playOne, rateOf, stopAll, usePlaying, useRecorder, type Recorder } from '../audio';
import { common, retell, study } from '../copy';
import { lineNote, toggleNote, useKept } from '../notes';
import { KeepIcon } from '../pages/ca-kit';
import { cx, Main } from '../steps/practice';
import { getLearn } from '../store';
import type { Clip, Prefs } from '../types';
import { Btn, IconBtn, Sheet, toast, who, Words, Zh } from '../ui';
import type { Ways } from './SayGo';

export interface WayProps {
  clip: Clip; prefs: Prefs;
  /** 从第几句开始：换一种说法、去看了原文再回来，接着刚才那一句 */ start: number;
  /** 现在到第几句 */ onAt(i: number): void;
  /** 整遍说完了 */ onEnd(): void;
  again(): void; out: Ways;
}

/* ---------- 记住上次怎么用的 ---------- */
interface Mem { /** 跟着念：全部句子都念 */ all?: boolean; /** 接对方的话：不给中文 */ bare?: boolean; /** 说过录音不会传出去了 */ told?: boolean }
const MEM = 'kiwari.say';
const mem = (): Mem => { try { return (JSON.parse(localStorage.getItem(MEM) ?? '{}') as Mem | null) ?? {}; } catch { return {}; } };
export const setMem = (m: Mem) => { try { localStorage.setItem(MEM, JSON.stringify({ ...mem(), ...m })); } catch { /* 下次还是默认的 */ } };
export function useMem(k: 'all' | 'bare'): [boolean, (v: boolean) => void] {
  const [v, set] = useState(() => !!mem()[k]);
  return [v, (x) => { set(x); setMem({ [k]: x }); }];
}

/** 放慢放多快，跟原文里的「放慢」一样 */
export const rateFor = (clip: Clip, i: number, speed: number, slow?: boolean) => { const base = rateOf(clip, clip.lines[i].isMe, speed); return slow ? Math.min(base * 0.85, Math.max(0.65, base * 0.7)) : base; };
/** 长句子字小一点，一屏放得下 */
export const long = (ja: string) => ja.length > 18;
/** 一进来能不能自己放：刷新、从外面打开的，浏览器不让 */
export const mayPlay = () => navigator.userActivation?.hasBeenActive !== false;

/* ---------- 录自己的 ---------- */
export interface Take { rec: Recorder; /** 录好了，能听 */ has: boolean; going: boolean; /** 先放示范，再放自己的 */ both(): void; /** 录、停 */ press(): void; /** 换了一句：停掉、删掉 */ drop(): void }
/** model：放示范。录完马上对着听一遍，不用再点 */
export function useTake(model?: () => Promise<boolean>, longest?: number): Take {
  const rec = useRecorder(longest), turn = useRef(0), was = useRef(rec.state), say = useRef(model); say.current = model;
  const both = () => { const me = ++turn.current; void (say.current?.() ?? Promise.resolve(true)).then((ok) => { if (ok && me === turn.current) setTimeout(() => { if (me === turn.current) rec.play(); }, 250); }); };
  useEffect(() => { const w = was.current; was.current = rec.state; if (w === 'recording' && rec.state === 'ready' && say.current) both(); }, [rec.state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { turn.current++; }, []);
  const going = rec.state === 'recording';
  return { rec, has: rec.state === 'ready' || rec.state === 'playing', going, both, press: () => { turn.current++; if (going) rec.stop(); else rec.start(); }, drop: () => { turn.current++; rec.clear(); } };
}
export const micLabel = (t: Take) => (t.going ? retell.follow.stop(Math.floor(t.rec.seconds)) : t.has ? retell.follow.again : retell.follow.record);
export const MicIcon = ({ t }: { t: Take }) => (t.going ? <Square size={18} fill="currentColor" /> : <Mic size={20} />);
/** 录音底下的一行：第一次说一声录音去哪；麦克风用不了时怎么办 */
export function MicNote({ t }: { t: Take }) {
  const [told] = useState(() => !!mem().told), on = t.going || t.has || t.rec.state === 'asking';
  useEffect(() => { if (t.has) setMem({ told: true }); }, [t.has]);
  const say = t.rec.error ?? (t.rec.state === 'asking' ? common.mic.asking : on && !told ? retell.follow.recordNote : null);
  return <p className="sy-note" role="status">{say}</p>;
}

/* ---------- 一排小按钮 ---------- */
export const Tool = ({ icon: Icon, label, on, hot, disabled, onClick }: { icon: LucideIcon; label: string; on?: boolean; hot?: boolean; disabled?: boolean; onClick(): void }) => (
  <button type="button" className={cx(hot && 'hot')} aria-pressed={on} disabled={disabled} onClick={onClick}><Icon size={20} aria-hidden="true" /><span>{label}</span></button>
);
export const KeepLine = ({ clip, i }: { clip: Clip; i: number }) => {
  const note = lineNote(clip.id, i, clip.lines[i]), on = useKept()(note.id);
  return <Tool icon={on ? BookmarkCheck : BookmarkPlus} label={on ? study.line.kept : study.line.keep} on={on} onClick={() => { const first = !getLearn().book.length; if (toggleNote(note) && first) toast(common.keptFirst); }} />;
};
/** 录好以后：听自己的、对着听 */
export const Mine = ({ t }: { t: Take }) => <><Tool icon={Play} label={retell.follow.mine} on={t.rec.state === 'playing'} onClick={() => t.rec.play()} /><Tool icon={ArrowLeftRight} label={retell.follow.both} onClick={t.both} /></>;
export const Switch = ({ on, label, onClick }: { on: boolean; label: string; onClick(): void }) => <button type="button" className="sy-switch" aria-pressed={on} onClick={onClick}><i aria-hidden="true">{on ? <Check size={14} strokeWidth={3} /> : null}</i>{label}</button>;

/** 到第几句了。点中间，能跳到任何一句：长对话不用从头 */
export function Step({ clip, at, now, zh, onGo, children }: { clip: Clip; /** 能去的那几句 */ at: number[]; now: number; /** 列中文：日文是要自己说的 */ zh?: boolean; onGo(i: number): void; children?: ReactNode }) {
  const [open, set] = useState(false), n = at.indexOf(now), list = useRef<HTMLOListElement>(null);
  useEffect(() => { if (open) list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); }, [open]);
  const gaps = clip.parts?.filter((p) => p.gap) ?? [], both = new Set(at.map((i) => clip.lines[i].isMe)).size > 1;
  return (
    <div className="sy-step">
      <IconBtn label={retell.prev} disabled={n < 1} onClick={() => onGo(at[n - 1])}><ChevronLeft size={22} /></IconBtn>
      <button type="button" className="sy-at" aria-haspopup="dialog" onClick={() => set(true)}>{common.lineOf(Math.max(0, n) + 1, at.length)}<ChevronDown size={18} aria-hidden="true" /></button>
      <span className="grow" />{children}
      {open ? (
        <Sheet title={retell.jump} onClose={() => set(false)}>
          <ol className="sy-lines" ref={list}>{at.map((i, k) => {
            const l = clip.lines[i], gap = gaps.filter((g) => g.from <= i && g.from > (at[k - 1] ?? -1)).at(-1)?.gap;
            return (
              <Fragment key={i}>
                {gap ? <li className="gap"><Zh>{gap}</Zh></li> : null}
                <li><button type="button" aria-current={i === now ? 'true' : undefined} onClick={() => { set(false); onGo(i); }}>{both ? <small>{who(l)}</small> : null}{zh ? <Zh>{l.zh}</Zh> : <span lang="ja">{l.ja}</span>}</button></li>
              </Fragment>
            );
          })}</ol>
        </Sheet>
      ) : null}
    </div>
  );
}

/** 一遍说完：说过的几句，能再听、能记下来 */
export function Done({ clip, said, prefs }: { clip: Clip; said: number[]; prefs: Prefs }) {
  const playing = usePlaying();
  return (
    <section className="sy-done in-view" role="status">
      {said.length ? <h1 className="h2">{retell.done(said.length)}</h1> : null}
      <ol className="card">{said.map((i) => {
        const l = clip.lines[i], on = playing === `d:${i}`;
        return <li key={i}><IconBtn className={cx('sy-horn', on && 'on')} label={(on ? common.stopHear : common.hear)(l.ja)} onClick={() => { if (on) stopAll(); else void playOne(l.recording, { key: `d:${i}`, rate: rateFor(clip, i, prefs.speed) }); }}><Volume2 size={20} /></IconBtn><Words p={l} kana={prefs.kana} zh /><KeepIcon note={lineNote(clip.id, i, l)} /></li>;
      })}</ol>
    </section>
  );
}
/** 说完以后底下的两个：再来一遍，或者往前走 */
export const DoneFoot = ({ again, out, label = retell.again }: { again(): void; out: Ways; label?: string }) => (
  <div className="pair"><Btn onClick={again}>{label}</Btn><Main at="done" onClick={out.next ?? out.back}>{out.next ? retell.nextClip : retell.back}</Main></div>
);
