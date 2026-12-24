/** 只练一截：在句子上点头、点尾，来回放这一截。画面和「哪个字在第几秒」用播放页的（play/line/Cut、slice），这里只管点和放 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { playPart, stopAll, usePlaying } from '../audio';
import { idle } from '../audio/engine';
import { CutBar, CutText, partOf, useTiming } from '../play/line/Cut';
import { bitsOf, spanOf } from '../play/line/slice';
import type { Line } from '../types';

/** 一截放完，隔多久再来一遍（毫秒） */
const AGAIN = 700;
export interface Cutting {
  /** 这句能不能只练一截：有录音、切得开 */
  can: boolean; on: boolean;
  /** 头尾都点好了：那一截，在录音的第几秒到第几秒 */
  part: { line: Line; span: [number, number] } | null;
  start(): void; end(): void; stop(): void;
  /** 再放一遍；正在来回放的，停下 */
  toggle(once?: boolean): void; once(): void;
  text: ReactNode; bar: ReactNode;
}
export function useCut(id: string, l: Line, rate: number, kana: boolean): Cutting {
  const [cut, set] = useState<{ a: number | null; b: number | null } | null>(null), timed = useTiming(cut ? l : null), timing = timed === 'failed' ? null : timed;
  const key = `cut:${id}`, playing = usePlaying() === key, [round, setRound] = useState(false), lap = useRef(0), pace = useRef(rate); pace.current = rate;
  const bits = useMemo(() => (cut ? bitsOf(l, !!timing && !timing.t.fine) : []), [cut, l, timing]), can = useMemo(() => !!l.recording && bitsOf(l).length > 1, [l]);
  const part = useMemo(() => {
    if (!cut || !timing || cut.a === null || cut.b === null || !bits[cut.b]) return null;
    const b = { s: bits[cut.a].s, e: bits[cut.b].e }; return { line: partOf(l, b), span: spanOf(timing.t, timing.h, b) };
  }, [cut, l, timing, bits]);
  const stop = () => { lap.current++; setRound(false); if (playing) stopAll(); };
  const sing = async (x: NonNullable<typeof part>, once = false) => {
    const me = ++lap.current; setRound(!once);
    while (me === lap.current) {
      if (!await playPart(x.line.recording, x.span, { key, rate: pace.current }) || once) break;
      await new Promise((ok) => setTimeout(ok, AGAIN)); if (!idle()) break; // 中间点了别的在放
    }
    if (me === lap.current) setRound(false);
  };
  const now = `${part?.span}`;
  // 头尾都点好了，自己放
  useEffect(() => { if (part) void sing(part); }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { lap.current++; }, []);
  const pick = (k: number) => { if (!cut) return; stop(); set(cut.a === null || cut.b !== null ? { a: k, b: null } : { a: Math.min(cut.a, k), b: Math.max(cut.a, k) }); }, end = () => { stop(); set(null); };
  const loud = round || playing, toggle = (once?: boolean) => { if (loud && !once) stop(); else if (part) void sing(part, once); };
  return {
    can, on: !!cut, part, stop, end, toggle, once: () => { if (part) void sing(part, true); }, start: () => { stopAll(); set({ a: null, b: null }); },
    text: cut ? <CutText line={l} bits={bits} a={cut.a} b={cut.b} kana={kana} wait={!timing} onPick={pick} /> : null,
    bar: cut ? <CutBar text={part?.line.ja ?? null} step={part ? 'on' : cut.a === null ? 'from' : 'to'} loud={loud} failed={timed === 'failed'} onPlay={() => toggle()} onClose={end} /> : null,
  };
}
