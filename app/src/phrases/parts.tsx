// 【系统：页·句子】四页共用的：读句库、他自己收来的句子、一句话的样子。先读 docs/系统.md。
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Ear, MessageCircle, Turtle, Volume2 } from 'lucide-react';
import { common, quiz, sentences as words } from '../copy';
import { cx } from '../pages/ca-kit';
import { dueOf, todays, useProgress } from '../progress';
import type { Sound } from '../quiz';
import { getLearn, getMem, useLearn, type MemBox } from '../store';
import type { Learn } from '../types';
import { Failed, Ja, Loading, Zh } from '../ui';
import { picking } from '../ui/pick';
import { useOnline } from '../world/saved';
import { dues, getLines, getOwn, ownCount, type All, type Line, type Own, type Phrases, type Saying } from '.';
import './sentences.css';

/* ---------- 读句库 ---------- */
/** 没读到的：说清楚，能再试；没网的时候网回来了自己再读一次 */
export function useLines(): { all: Phrases | null; wait: ReactNode } {
  const [all, set] = useState<Phrases | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0), online = useOnline();
  useEffect(() => { let on = true; setBad(false); getLines().then((x) => { if (on) set(x); }, () => { if (on) setBad(true); }); return () => { on = false; }; }, [n]);
  useEffect(() => { if (online && bad) setN(n + 1); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  return { all, wait: all ? null : bad ? <Failed retry={() => setN(n + 1)} text={online ? undefined : words.off} /> : <Loading /> };
}

/* ---------- 要复习的 ---------- */
type Mine = Pick<Learn, 'cards' | 'book'>;
/** 今天轮到的几句，最可能忘了的在前。一天最多一百个，单词、句子合着算，那是【进度】的 todays 定的：200 句里轮到哪几句；他自己收来的，从头拿 own 句 */
export function queue(learn: Mine, b: MemBox, all: All, day: number): string[] {
  const t = todays(learn, b, day), xs = dues(b, all, day), on = new Set([...t.lines, ...xs.filter((id) => !id.startsWith('s:')).slice(0, t.own)]); return xs.filter((id) => on.has(id));
}
export interface Count { /** 今天要复习几句，跟首页、复习页是同一个数 */ due: number; /** 也到了日子，排到后面几天的几句。todays 的 later 连单词一起数，这一页只说句子，另数 */ over: number; /** 往后最早哪天又有，离今天几天；没有是 null */ next: number | null; /** 他自己收来的，出不了题的几句 */ cant: number }
/** own 是备好的题，还没备好是 null：先照记录数。没网取不到的照样算：没考，不是没有 */
export function countOf(learn: Mine, b: MemBox, all: Phrases, own: Own | null, day: number): Omit<Count, 'cant'> {
  const t = todays(learn, b, day), away = own?.away.length ?? 0, full = own ? { ...all, own } : all, now = queue(learn, b, full, day), mine = now.filter((id) => !id.startsWith('s:')).length;
  const due = now.length - mine + Math.min(t.own, own ? mine + away : t.own), over = Math.max(0, dues(b, full, day).length + (own ? away : ownCount(learn, b, day)) - due);
  const only = { ...b, items: Object.fromEntries(Object.entries(b.items).filter(([id]) => !id.startsWith('w:'))) }; return { due, over, next: over ? 1 : dueOf(learn, only, day).next };
}
/** 他自己收来的，题先备着：点进去不用等 */
export function useCount(all: Phrases, b: MemBox, day: number): Count {
  const learn = useLearn(), n = ownCount(learn, b, day), [own, set] = useState<Own | null>(null);
  useEffect(() => { let on = true; set(null); if (n) void getOwn(getLearn(), getMem(), day, all).then((x) => { if (on) set(x); }); return () => { on = false; }; }, [all, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const x = useMemo(() => countOf(learn, b, all, own, day), [learn, b, all, own, day]), { due } = useProgress({ lines: x.due }); return { ...x, due: due.lines, cant: own?.cant.length ?? 0 };
}

/* ---------- 一句话 ---------- */
/** 这一句是对方说的，还是他说的；学到什么样算会 */
export function SideLine({ side }: { side: Line['side'] }) {
  const { name, about } = words.sides[side], Icon = side === 'them' ? Ear : MessageCircle;
  return <p className="sen-side" data-side={side}><Icon size={18} aria-hidden="true" /><span><b>{name}</b><Zh>{about}</Zh></span></p>;
}
/** 点一下放，再点一下停 */
export const tap = (sound: Sound, k: string, p: Saying): void => { if (sound.on(k)) sound.stop(); else void sound.play(k, p); };
export const SlowBtn = ({ onClick }: { onClick(): void }) => <button type="button" className="qz-link" onClick={onClick}><Turtle size={19} aria-hidden="true" />{quiz.slow}</button>;

/** 一行一句，点哪儿都是放。放不出来的没有喇叭，也点不动。用 div 不用 button：字要能选中复制 */
export function Row({ k, p, sound }: { k: string; p: Saying; sound: Sound }) {
  const { kana } = useLearn().prefs, can = !!sound.can(p), on = sound.on(k), go = () => tap(sound, k, p);
  return (
    <div role={can ? 'button' : undefined} tabIndex={can ? 0 : undefined} className={cx('sen-row', on && 'on')} onClick={(e) => { if (can && !picking(e)) go(); }} onKeyDown={(e) => { if (can && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) go(); } }}>
      {can ? <span className="sen-horn" aria-hidden="true"><Volume2 size={21} /></span> : null}
      <span className="sen-tx"><Ja p={p} kana={kana} /><span className="zh"><Zh>{p.zh}</Zh></span>{sound.phone(p) ? <small>{common.sound.phone}</small> : null}</span>
    </div>
  );
}
