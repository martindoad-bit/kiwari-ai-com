// 【系统：页·单词】四页共用的：读词库、一个词的样子。出声、小签、进度条、「不方便出声」跟句子、复习共用，在【答题】。先读 docs/系统.md。
import { useEffect, useState, type ReactNode } from 'react';
import { Volume2 } from 'lucide-react';
import { readyToSay } from '../audio';
import { common, vocab as words } from '../copy';
import type { Sound } from '../quiz';
import { useLearn } from '../store';
import { Failed, Ja, Loading, Zh } from '../ui';
import { picking } from '../ui/pick';
import { useOnline } from '../world/saved';
import { getVocab, type Saying, type Vocab, type Word } from '.';
import './vocab.css';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/* ---------- 读词库 ---------- */
/** 没读到的：说清楚，能再试；没网的时候网回来了自己再读一次 */
export function useVocab(): { all: Vocab | null; wait: ReactNode } {
  const [all, set] = useState<Vocab | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0), online = useOnline();
  useEffect(() => { let on = true; setBad(false); getVocab().then((x) => { if (on) set(x); }, () => { if (on) setBad(true); }); return () => { on = false; }; }, [n]);
  useEffect(() => { if (online && bad) setN(n + 1); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  return { all, wait: all ? null : bad ? <Failed retry={() => setN(n + 1)} text={online ? undefined : words.off} /> : <Loading /> };
}

/* ---------- 出声 ---------- */
/** iPhone 只让点过一次的页面自己开口念：要靠手机念的，在点按里先叫醒它 */
export const wake = (xs: Pick<Saying, 'recording'>[]) => { if (xs.some((x) => !x.recording)) readyToSay(); };

/* ---------- 一个词 ---------- */
/** 揭开以后，一张卡：写法、读音、意思，一两句说明，最下面是它在的那一句（点哪儿都是放；放不出来的没有喇叭，也点不动）。跟【答题】揭晓的那张一个样子。children 接在例句下面 */
export function WordFace({ w, sound, children }: { w: Word; sound: Sound; children?: ReactNode }) {
  const { kana } = useLearn().prefs, { ex } = w, can = !!sound.can(ex), on = sound.on('ex'), tap = () => { if (on) sound.stop(); else void sound.play('ex', ex); };
  return (
    <div className="box vc-face">
      <div className="vc-word">
        <p className="ja"><Ja p={w} /></p>
        {w.kana !== w.ja && /[一-鿿々0-9]/.test(w.ja) ? <p className="read" lang="ja">{w.kana}</p> : null}
        <p className="mean"><Zh>{w.zh}</Zh></p>
        {sound.phone(w) ? <small>{common.sound.phone}</small> : null}
        {sound.can(w) ? <button type="button" className={cx('vc-horn', sound.on('w') && 'on')} aria-label={common.hear(w.ja)} onClick={() => void sound.play('w', w)}><Volume2 size={24} aria-hidden="true" /></button> : null}
      </div>
      {w.note ? <p className="vc-note"><Zh>{w.note}</Zh></p> : null}
      {/* 用 div 不用 button：字要能选中复制 */}
      <div role={can ? 'button' : undefined} tabIndex={can ? 0 : undefined} className={cx('vc-row', on && 'on')} onClick={(e) => { if (can && !picking(e)) tap(); }} onKeyDown={(e) => { if (can && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) tap(); } }}>
        {can ? <span className="vc-horn" aria-hidden="true"><Volume2 size={21} /></span> : null}
        <span className="vc-tx"><Ja p={ex} kana={kana} /><span className="zh"><Zh>{ex.zh}</Zh></span>{sound.phone(ex) ? <small>{common.sound.phone}</small> : null}</span>
      </div>
      {children}
    </div>
  );
}
