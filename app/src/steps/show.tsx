/** 字给到哪，和盖着、掀开时一句话的样子 */
import { useEffect, useState } from 'react';
import { common, phrases } from '../copy';
import { useDeck } from '../play/deck';
import MiniBar from '../play/MiniBar';
import { setPrefs, useLearn } from '../store';
import type { Phrase, Show } from '../types';
import { Ja, Zh } from '../ui';
import { BREAK, plainOf } from '../ui/text';
import { JaTap } from './Look';
import type { Home } from './home';
import './show.css';

const words = phrases.show, SHOWS: Show[] = ['none', 'ja', 'zh', 'cn'];
/** 你要说的：总得知道要说什么，盖着的只有日文 */
export const sayShow = (s: Show): Show => (s === 'none' ? 'cn' : s);
/** 四选一的「字」，跟播放页是同一个开关；旁边是标读音。mine：你要说的那一页，没有「盖着」 */
export function ShowBar({ mine }: { mine?: boolean }) {
  const { list: s, kana } = useLearn().prefs, show = mine ? sayShow(s) : s;
  return (
    <div className="sh-bar">
      <div className="sh-seg" role="group" aria-label={words.label}>
        {SHOWS.filter((s) => !mine || s !== 'none').map((s) => <button key={s} type="button" aria-pressed={show === s} onClick={() => setPrefs({ list: s })}>{words[s]}</button>)}
      </div>
      <button type="button" className="sh-kana" aria-pressed={kana} onClick={() => setPrefs({ kana: !kana })}>{common.kana}</button>
    </div>
  );
}

/** 盖着的一句：一个文节一块灰的，看得出长短，看不出是什么 */
export const Cloth = ({ p, label }: { p: Pick<Phrase, 'ja' | 'ruby'>; label: string }) => (
  <span className="sh-cloth" role="img" aria-label={label}>{(p.ruby ? plainOf(p.ruby) : p.ja).split(BREAK).flatMap((c) => (c.length > 9 ? [c.slice(0, Math.ceil(c.length / 2)), c.slice(Math.ceil(c.length / 2))] : [c])).map((c, i) => <i key={i} style={{ width: `${c.replace(/[、。？！!?]/g, '').length * 0.92}em` }} />)}</span>
);

/** 一句，照「字」的开关给。给了 home 的，里面的词能点；still 是这一句还没点开，先不能点 */
export const Text = ({ p, show, kana, label, home, still, mark }: { p: Pick<Phrase, 'ja' | 'zh' | 'ruby' | 'kana'>; show: Show; kana: boolean; /** 盖着时读屏念什么 */ label: string; home?: Home; still?: boolean; mark?: { s: number; e: number } | null }) => (
  <span className="sh-tx">
    {show === 'none' ? <Cloth p={p} label={label} /> : show === 'cn' ? <span className="sh-cn"><Zh>{p.zh}</Zh></span> : home ? <JaTap home={home} kana={kana} still={still} mark={mark} /> : <Ja p={p} kana={kana} />}
    {show === 'zh' ? <span className="zh"><Zh>{p.zh}</Zh></span> : null}
  </span>
);

/** 从播放页过来，对话还在放：给他一条能停的。停着就不占地方 */
export const StillOn = () => (useDeck().playing ? <MiniBar /> : null);

/** 电脑上放得下两栏 */
export function useWide(min = 900): boolean {
  const q = `(min-width: ${min}px)`, [on, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return on;
}
