/** 只练一截：在句子上点一个词当头、一个词当尾，反复放这一截。哪个词在第几秒，看 slice.ts */
import { useEffect, useState, type KeyboardEvent } from 'react';
import { Play, Scissors, Square, X } from 'lucide-react';
import { absolute } from '../../audio/engine';
import { lines as copy } from '../../copy';
import { cx } from '../../steps/practice';
import { cut } from '../../study/cut';
import type { Line } from '../../types';
import { IconBtn, Ja } from '../../ui';
import { align, listen, type Bit, type Heard, type Timing } from './slice';

export interface Timed { t: Timing; h: Heard }
const RATE = 24000, ready = new Map<string, Promise<Timed>>();
/** 读录音、找停顿。同一条只算一次；读不出来的，下次再试 */
function timing(l: Line): Promise<Timed> {
  let p = ready.get(l.recording);
  if (!p) {
    p = fetch(absolute(`./audio/${l.recording}`)).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((b) => new OfflineAudioContext(1, 1, RATE).decodeAudioData(b)).then((a) => { const h = listen(a.getChannelData(0), a.sampleRate); return { h, t: align(l, h) }; });
    p.catch(() => ready.delete(l.recording)); ready.set(l.recording, p);
  }
  return p;
}
export function useTiming(l: Line | null): Timed | null | 'failed' {
  const [st, set] = useState<{ of: string; x: Timed | 'failed' } | null>(null), of = l?.recording ?? '';
  useEffect(() => { if (!l || !of) return; let on = true; timing(l).then((x) => on && set({ of, x }), () => on && set({ of, x: 'failed' })); return () => { on = false; }; }, [of]); // eslint-disable-line react-hooks/exhaustive-deps
  return st && st.of === of ? st.x : null;
}
/** 句子里的那一截，当成一句：听写、手机听成什么，都只比这一截 */
export function partOf(l: Line, b: Bit): Line { const x = cut(l, b.s, b.e); return { ...l, ja: x.ja, ruby: x.ruby, kana: x.read ?? x.ja, w: undefined, g: undefined }; }

/** 气泡里的句子，一小块一小块地点 */
export function CutText({ line, bits, a, b, kana, wait, onPick }: { line: Line; bits: Bit[]; a: number | null; b: number | null; kana: boolean; /** 录音还没读好，先不能点 */ wait: boolean; onPick(k: number): void }) {
  const lo = a === null ? -1 : a, hi = b === null ? lo : b;
  return (
    <p className="ln-cuts" lang="ja" role="group" aria-label={copy.cut.name}>{bits.map((x, k) => {
      const press = () => { if (!wait) onPick(k); }, before = line.ja.slice(k ? bits[k - 1].e : 0, x.s), on = k >= lo && k <= hi && lo >= 0;
      return (
        <span key={x.s}>{before}<wbr />
          <span role="button" tabIndex={0} aria-pressed={on} className={cx('ln-cutb', on && 'on', k === lo && 'first', k === hi && 'last')} onClick={(e) => { e.stopPropagation(); press(); }} onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(); } }}><Ja p={cut(line, x.s, x.e)} kana={kana} /></span>
          {k === bits.length - 1 ? line.ja.slice(x.e) : null}
        </span>
      );
    })}</p>
  );
}
/** 工具上面的一条：现在该点什么；选好以后，放、停、回到整句 */
export function CutBar({ text, step, loud, failed, onPlay, onClose }: { text: string | null; step: 'from' | 'to' | 'on'; loud: boolean; failed: boolean; onPlay(): void; onClose(): void }) {
  const { cut: words } = copy;
  return (
    <div className="ln-cutbar">
      {step === 'on' ? <button type="button" className="ln-cutgo" aria-label={loud ? words.stop : words.play} onClick={onPlay}>{loud ? <Square size={15} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button> : <Scissors size={18} aria-hidden="true" />}
      <p role="status">{failed ? words.failed : step === 'from' ? words.from : step === 'to' ? words.to : <><span>{words.on}</span><b lang="ja">{text}</b></>}</p>
      <IconBtn label={words.whole} onClick={onClose}><X size={20} /></IconBtn>
    </div>
  );
}
