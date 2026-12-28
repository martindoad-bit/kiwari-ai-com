/** 问和说几页共用的小零件：速度、盖着的声波、答「はい」等于什么、一行一句 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Volume2 } from 'lucide-react';
import { turnPace } from '../audio';
import { common, phrases, practice } from '../copy';
import type { NewNote } from '../notes';
import { KeepIcon } from '../pages/ca-kit';
import { useLearn } from '../store';
import type { Phrase } from '../types';
import { Ja, Zh } from '../ui';
import { PaceMark } from '../ui/PaceMark';
import { picking } from '../ui/pick';
import type { Heap } from './ask';
import type { Ear } from './ear';
import { cx } from './practice';
import './bits.css';

/** 说话多快，点一下换一档。跟播放页是同一个设置 */
export function PaceBtn() {
  const { pace } = useLearn().prefs, name = practice.names[pace];
  return <button type="button" className="iconbtn up bt-pace" data-pace={pace} aria-label={practice.pace(name)} onClick={turnPace}><PaceMark pace={pace} /></button>;
}

/** 盖着的一句：一条声波，长短跟着句子走。正在放的时候一起一伏 */
export function Wave({ ja, on }: { ja: string; on?: boolean }) {
  const n = Math.min(26, Math.max(9, Math.round([...ja].length * 0.9) + 5));
  return <span className={cx('bt-wave', on && 'on')} role="img" aria-label={practice.aria.hidden}>{Array.from({ length: n }, (_, i) => <i key={i} style={{ height: `${30 + ((i * 37 + ja.length * 13) % 11) * 6.6}%`, animationDelay: `${-((i * 7) % 10) / 10}s` }} />)}</span>;
}

/** 答「はい」等于什么。等于不要、没带的写成红的：答顺了嘴，东西就没了 */
export const Yes = ({ means }: { means: string }) => <span className={cx('bt-yes', phrases.isNo(means) && 'no')}>{phrases.yes(means)}</span>;

/** 一堆说法的小标题。只有一堆的没有 */
export const heapName = (h: Heap): ReactNode => (h.yes ? <Yes means={h.yes} /> : h.open ? phrases.open : h.rest ? phrases.rest : null);

/** 盖着的时候，哪几句已经掀开了；正在放、刚放过的是哪一句 */
export function useRows(ear: Ear, first: string | null = null) {
  const [now, setNow] = useState<string | null>(first), [open, setOpen] = useState<ReadonlySet<string>>(new Set()), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  return {
    now, open, shut: () => setOpen(new Set()),
    /** 点一下放。盖着的，听完了自己掀开 */
    tap: (key: string, p: Phrase, o?: { quiet?: boolean; /** 跟着上面那行的，点了还算点着上面那行 */ also?: boolean }) => {
      if (!o?.also) setNow(key); if (ear.on(key)) { ear.stop(); return; }
      const lift = () => { if (alive.current) setOpen((s) => new Set(s).add(key)); };
      if (ear.can(p)) void ear.play(key, p, o).then((ok) => { if (ok) lift(); }); else lift();
    },
  };
}
export type Rows = ReturnType<typeof useRows>;

/** 一行一句：点哪儿都是放这一句。没有录音的手机念，写清是手机念的；手机也念不了的才不出喇叭。收藏只在点着的这句、收藏过的那句上出 */
export function Row({ k, p, ear, rows, cover, note, sub, me, also, below }: { k: string; p: Phrase; ear: Ear; rows: Rows; /** 盖着 */ cover?: boolean; note?: NewNote; sub?: ReactNode; /** 你说的 */ me?: boolean; also?: boolean; /** 跟在这一行下面的（怎么答） */ below?: ReactNode }) {
  const { kana } = useLearn().prefs, on = ear.on(k), hide = cover && !rows.open.has(k), can = ear.can(p);
  return <>
    <div className={cx('bt-row', me && 'me', rows.now === k && 'now', on && 'on')}>
      {/* 用 div 不用 button：字要能选中复制 */}
      <div role="button" tabIndex={0} className="bt-tap" onClick={(e) => { if (!picking(e)) rows.tap(k, p, { also }); }} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) rows.tap(k, p, { also }); } }}>
        <span className="bt-horn" aria-hidden="true">{can ? <Volume2 size={21} /> : null}</span>
        <span className="bt-tx">{hide ? <Wave ja={p.ja} on={on} /> : <><Ja p={p} kana={kana} /><span className="zh"><Zh>{p.zh}</Zh></span></>}{can && !p.recording ? <small className="bt-phone">{common.sound.phone}</small> : null}{sub}</span>
      </div>
      {note ? <KeepIcon note={note} /> : null}
    </div>
    {below}
  </>;
}
