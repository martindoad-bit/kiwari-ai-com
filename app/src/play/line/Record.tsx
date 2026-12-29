/** 录音对比：听原句，录，放自己的，两个轮着放 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Mic, Square, UserRound, Volume2 } from 'lucide-react';
import { hush, playOne, say, stopAll, usePlaying, useRecorder, useSaying, whyFailed } from '../../audio';
import { idle } from '../../audio/engine';
import { lines as copy } from '../../copy';
import { useSpend } from '../../time';
import type { Line } from '../../types';
import { Panel, Tool } from './Tool';

const words = copy.record;
/** 说过「录音不上传」了 */
const TOLD = 'kiwari.say';
const told = () => { try { return !!(JSON.parse(localStorage.getItem(TOLD) ?? '{}') as { told?: boolean } | null)?.told; } catch { return false; } };
const tell = () => { try { localStorage.setItem(TOLD, JSON.stringify({ ...(JSON.parse(localStorage.getItem(TOLD) ?? '{}') as object | null), told: true })); } catch { /* 下次再说一遍 */ } };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Record({ line: l, no, rate, onClose }: { line: Line; no: number; /** 原句放几倍 */ rate: number; onClose(): void }) {
  const rec = useRecorder(), playing = usePlaying(), saying = useSaying(), key = `rec:${no}`;
  const [both, setBoth] = useState(false), [first] = useState(() => !told()), [bad, setBad] = useState<string | null>(null);
  /** 每换一件事加一，过时的回调认出自己 */
  const turn = useRef(0), mine = useRef(false), over = useRef<(() => void) | null>(null), was = useRef(rec.state), speed = useRef(rate); speed.current = rate;
  useSpend(rec.supported ? 'say' : null); // 录不了的，只是在听
  const { state } = rec, going = state === 'recording', has = state === 'ready' || state === 'playing';

  const calm = () => { turn.current++; hush(); setBoth(false); setBad(null); };
  /** 原句：没有录音的手机念 */
  const model = () => (l.recording ? playOne(l.recording, { key, rate: speed.current }) : say(l.kana || l.ja, key, 0.9 * speed.current)).then((ok) => { if (!ok) setBad(whyFailed()); return ok; });
  const original = () => { calm(); if (going) rec.stop(); void model(); };
  const record = () => { if (going) { mine.current = true; rec.stop(); return; } calm(); rec.start(); };
  const alternate = async () => {
    if (both) { calm(); stopAll(); return; }
    calm(); setBoth(true);
    const me = turn.current, on = () => me === turn.current;
    while (on()) {
      if (!await model() || !on()) break;
      await wait(300); if (!on() || !idle()) break;
      const done = new Promise<void>((r) => { over.current = r; }); rec.play(); await done;
      await wait(500); if (!on() || !idle()) break; // 中间点了别的在放，就不接着轮了
    }
    if (on()) setBoth(false);
  };
  useEffect(() => {
    const b = was.current; was.current = state;
    if (b === 'playing' && state !== 'playing') { over.current?.(); over.current = null; }
    if (b !== 'recording' || state !== 'ready') return;
    // 自己停的，或者录满了：放给他听。去听原句的，不放
    tell(); if (mine.current || idle()) rec.play(); mine.current = false;
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  // 一打开就放一遍原句
  useEffect(() => { original(); return () => { turn.current++; hush(); over.current?.(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Panel title={words.title} onClose={onClose}>
      <div className="ln-tools">
        <Tool icon={Volume2} label={words.original} on={playing === key || saying === key} onClick={original} />
        <Tool main icon={going ? Square : Mic} solid={going} label={going ? words.stop : has ? words.again : words.start} on={going} disabled={!rec.supported || state === 'asking'} aria-label={going ? words.going(rec.seconds) : undefined} onClick={record} />
        <Tool icon={UserRound} label={words.mine} on={state === 'playing' && !both} disabled={!has} onClick={() => { calm(); rec.play(); }} />
        <Tool icon={ArrowLeftRight} label={words.both} on={both} disabled={!has} onClick={() => void alternate()} />
      </div>
      <p className="ln-note" role="status">{rec.error ?? bad ?? (first && !has ? words.note : null)}</p>
    </Panel>
  );
}
