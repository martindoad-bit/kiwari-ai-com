// 【系统：页·句子】四页共用的：读句库、他自己收来的句子、一句话的样子。先读 docs/系统.md。
import { useEffect, useState, type ReactNode } from 'react';
import { Ear, MessageCircle, Turtle, Volume2 } from 'lucide-react';
import { common, quiz, sentences as words } from '../copy';
import { getLearn, getMem, useLearn, type MemBox } from '../store';
import { Failed, Ja, Loading, toast, Zh } from '../ui';
import { picking } from '../ui/pick';
import { useOnline } from '../world/saved';
import { dues, getLines, getOwn, ownCount, type All, type Line, type Own, type Phrases, type Saying } from '.';
import { cx, type Sound } from './kit';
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
/** 今天答过了。own 是排这一组的时候备的，答完不会自己少 */
const did = (b: MemBox, id: string, day: number) => { const m = b.items[id]; return !!m && m.n > 0 && m.last >= day; };
/** 今天要复习的，最可能忘了的在前：200 句里到日子的，和他自己收来的 */
export const queue = (b: MemBox, all: All, day: number): string[] => dues(b, all, day).filter((id) => !did(b, id, day));
/**
 * 今天要复习几句，跟首页、复习页是同一个数。他自己收来的先照记录数，题备好了再照备好的写：里头可能有考不了的，不减掉，这个数就一直下不去。
 * 备好了，点进去也不用等
 */
export function useDueCount(all: Phrases, b: MemBox, day: number): number {
  const learn = useLearn(), n = ownCount(learn, b, day), [own, set] = useState<Own | null>(null);
  useEffect(() => { let on = true; set(null); if (n) void getOwn(getLearn(), getMem(), day, all).then((x) => { if (on) set(x); }); return () => { on = false; }; }, [all, day]); // eslint-disable-line react-hooks/exhaustive-deps
  // 没网取不到的照样算：没考，不是没有
  return own ? queue(b, { ...all, own }, day).length + own.away.length : queue(b, all, day).length + n;
}

/* ---------- 一句话 ---------- */
/** 这一句是对方说的，还是他说的；学到什么样算会 */
export function SideLine({ side }: { side: Line['side'] }) {
  const { name, about } = words.sides[side], Icon = side === 'them' ? Ear : MessageCircle;
  return <p className="sen-side" data-side={side}><Icon size={18} aria-hidden="true" /><span><b>{name}</b><Zh>{about}</Zh></span></p>;
}
/** 点一下放，再点一下停；放不出来说一声 */
export const tap = (sound: Sound, k: string, p: Saying, slow?: boolean): void => {
  if (!slow && sound.on(k)) { sound.stop(); return; }
  void sound.play(k, p, slow).then((x) => { if (x === 'blocked' || x === 'failed') toast(common.sound[x]); });
};
export const SlowBtn = ({ onClick }: { onClick(): void }) => <button type="button" className="sen-link" onClick={onClick}><Turtle size={19} aria-hidden="true" />{quiz.slow}</button>;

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
