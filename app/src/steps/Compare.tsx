/** 自己答一句录下来：录自己的，跟示范（或者原句）两个轮着放。录音只留在这台设备上，离开就删 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Mic, Repeat2, RotateCcw, Square, UserRound, Volume2 } from 'lucide-react';
import { playOne, stopAll, usePlaying, useRecorder, whyFailed } from '../audio';
import { idle } from '../audio/engine';
import { practice } from '../copy';
import { toast } from '../ui';
import { cx } from './practice';
import './Compare.css';

const words = practice.compare;
/** 录过一次就不再说「录音不会传出去」 */
const KEY = 'kiwari.mic';
const told = () => { try { return localStorage.getItem(KEY) !== null; } catch { return false; } };
/** 两个轮着放时，中间停一下（毫秒） */
const GAP = 350;

/** model：跟谁比。没有就只能听自己的。children：跟「录」并排的别的按钮 */
export function Compare({ model, rate = 1, label, children }: { model?: string; rate?: number; label: string; children?: ReactNode }) {
  const rec = useRecorder(), key = `cmp:${model}`, playing = usePlaying() === key;
  const [turns, setTurns] = useState(false), chain = useRef(0), on = useRef(false), was = useRef(rec.state), timer = useRef(0);
  const stopTurns = () => { chain.current++; on.current = false; clearTimeout(timer.current); setTurns(false); };
  useEffect(() => () => { chain.current++; on.current = false; clearTimeout(timer.current); }, []);

  const theirs = async () => {
    const me = chain.current, ok = await playOne(model!, { rate, key });
    if (!on.current || me !== chain.current) { if (!ok && !on.current && whyFailed()) toast(whyFailed()!); return; }
    if (ok) later(rec.play); else stopTurns();
  };
  /** 中间那一下，他要是点了别的声音，就让开 */
  const later = (f: () => void) => { const me = chain.current; timer.current = window.setTimeout(() => { if (me !== chain.current) return; if (idle()) f(); else stopTurns(); }, GAP); };
  useEffect(() => { if (rec.state === 'ready') try { localStorage.setItem(KEY, '1'); } catch { /* 存不了，下次再说一遍 */ } }, [rec.state]);
  useEffect(() => {
    const before = was.current; was.current = rec.state;
    if (on.current && before === 'playing' && rec.state === 'ready') { if (idle()) later(() => void theirs()); else stopTurns(); }
  }, [rec.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const one = (f: () => void, busy = false) => () => { const had = turns; stopTurns(); if (busy) { stopAll(); if (rec.state === 'playing') rec.stop(); } else { if (had) stopAll(); f(); } };
  const { state } = rec, mine = state === 'ready' || state === 'playing';
  return (
    <div className="cmp">
      <div className={cx('cmp-row', mine && !!children && 'many')}>
        {state === 'recording' || state === 'asking' ? (
          <button type="button" className="cmp-btn live" onClick={rec.stop}><Square size={16} fill="currentColor" aria-hidden="true" /><span>{state === 'asking' ? words.asking : words.stop(rec.seconds)}</span></button>
        ) : mine ? <>
          <button type="button" className="cmp-btn" aria-pressed={state === 'playing' && !turns} onClick={one(rec.play, state === 'playing' && !turns)}><UserRound size={20} aria-hidden="true" /><span>{words.mine}</span></button>
          {model ? <button type="button" className="cmp-btn" aria-pressed={playing && !turns} onClick={one(() => void theirs(), playing && !turns)}><Volume2 size={20} aria-hidden="true" /><span>{label}</span></button> : null}
          {model ? <button type="button" className="cmp-btn" aria-pressed={turns} onClick={() => { if (turns) { stopTurns(); stopAll(); rec.stop(); return; } stopAll(); chain.current++; on.current = true; setTurns(true); void theirs(); }}><Repeat2 size={20} aria-hidden="true" /><span>{words.turns}</span></button> : null}
          <button type="button" className="cmp-btn" onClick={one(rec.start)}><RotateCcw size={20} aria-hidden="true" /><span>{words.again}</span></button>
        </> : <>
          <button type="button" className="cmp-btn rec" onClick={one(rec.start)} disabled={!rec.supported}><Mic size={20} aria-hidden="true" /><span>{words.record}</span></button>
          {model ? <button type="button" className="cmp-btn" aria-pressed={playing} onClick={one(() => void theirs(), playing)}><Volume2 size={20} aria-hidden="true" /><span>{label}</span></button> : null}
        </>}
        {children}
      </div>
      {rec.error ? <p className="cmp-note" role="alert">{rec.error}</p> : mine || told() ? null : <p className="cmp-note">{words.private}</p>}
    </div>
  );
}
