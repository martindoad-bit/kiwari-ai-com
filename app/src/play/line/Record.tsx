/** 录音对比：听原句，录，放自己的，两个轮着放。能识别语音的手机，再让它听一遍，看听成了什么 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Ear, Gauge, Mic, Square, UserRound, Volume2 } from 'lucide-react';
import { hush, playOne, playPart, say, stopAll, useDictation, usePlaying, useRecorder, useSaying, whyFailed } from '../../audio';
import { idle } from '../../audio/engine';
import { lines as copy } from '../../copy';
import type { Line } from '../../types';
import { Heard } from './Answer';
import { match } from './match';
import { useReadings } from './readings';
import { Panel, Tool } from './Tool';

const words = copy.record;
/** 说过「录音不会传出去」了 */
const TOLD = 'kiwari.say';
const told = () => { try { return !!(JSON.parse(localStorage.getItem(TOLD) ?? '{}') as { told?: boolean } | null)?.told; } catch { return false; } };
const tell = () => { try { localStorage.setItem(TOLD, JSON.stringify({ ...(JSON.parse(localStorage.getItem(TOLD) ?? '{}') as object | null), told: true })); } catch { /* 下次再说一遍 */ } };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** 说完了、字不再变，过这么久自己停 */
const QUIET = 1600;

export default function Record({ line: l, no, rate, slow, onSlow, ping, part, onClose }: { line: Line; no: number; /** 原句放多快，算上放慢 */ rate: number; slow: boolean; onSlow(): void; /** 点了气泡：再听一遍原句 */ ping: number; /** 只练一截：这条录音的第几秒到第几秒。line 也只是那一截 */ part?: [number, number]; onClose(): void }) {
  const rec = useRecorder(), dict = useDictation(), playing = usePlaying(), saying = useSaying(), key = `rec:${no}`, readings = useReadings();
  const [both, setBoth] = useState(false), [first] = useState(() => !told()), [bad, setBad] = useState<string | null>(null), [tried, setTried] = useState(false);
  /** 每换一件事加一，过时的回调认出自己 */
  const turn = useRef(0), after = useRef<'mine' | 'phone' | 'record' | null>(null), over = useRef<(() => void) | null>(null), was = useRef(rec.state), speed = useRef(rate); speed.current = rate;
  const { state } = rec, going = state === 'recording', has = state === 'ready' || state === 'playing';

  const calm = () => { turn.current++; hush(); setBoth(false); setBad(null); after.current = null; };
  /** 原句：有录音放录音，只练一截的放那一截，没有录音的手机念 */
  const voice = () => { const o = { key, rate: speed.current }; return part ? playPart(l.recording, part, o) : l.recording ? playOne(l.recording, o) : say(l.kana || l.ja, key, 0.9 * speed.current); };
  const model = () => voice().then((ok) => { if (!ok) setBad(whyFailed()); return ok; });
  const original = () => { calm(); if (going) rec.stop(); if (dict.on) dict.stop(); void model(); };
  const record = () => {
    if (going) { after.current = 'mine'; rec.stop(); return; }
    calm();
    // 两个不能同时开着麦克风：等识别放开了再录
    if (dict.on) { after.current = 'record'; dict.stop(); return; }
    dict.clear(); setTried(false); rec.start();
  };
  const phone = () => {
    if (dict.on) { dict.stop(); return; }
    calm(); setTried(true); dict.clear();
    if (going) { after.current = 'phone'; rec.stop(); return; }
    dict.start();
  };
  const alternate = async () => {
    if (both) { calm(); stopAll(); return; }
    calm(); if (dict.on) dict.stop(); setBoth(true);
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
    tell(); const next = after.current; after.current = null;
    // 自己停的，或者录满了：放给他听。去听原句、去让手机听的，不放
    if (next === 'phone') dict.start(); else if (next === 'mine' || idle()) rec.play();
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dict.on && after.current === 'record') { after.current = null; dict.clear(); setTried(false); rec.start(); } }, [dict.on]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dict.on || !dict.text) return; const t = setTimeout(dict.stop, QUIET); return () => clearTimeout(t); }, [dict.on, dict.text]); // eslint-disable-line react-hooks/exhaustive-deps
  // 一打开就放一遍原句；以后点气泡也是
  useEffect(() => { original(); }, [ping]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { turn.current++; hush(); over.current?.(); }, []);

  const heard = useMemo(() => (!dict.on && dict.text ? match(l, dict.text, readings) : null), [dict.on, dict.text, l, readings]);
  const failed = tried && !dict.on && !dict.text ? (dict.error === 'denied' ? words.phoneDenied : after.current ? null : words.phoneFailed) : null;
  return (
    <Panel title={words.title} onClose={onClose}>
      <div className="ln-tools five">
        <Tool icon={Gauge} label={copy.tools.slow} on={slow} onClick={onSlow} />
        <Tool icon={Volume2} label={words.original} on={playing === key || saying === key} onClick={original} />
        <Tool main icon={going ? Square : Mic} solid={going} label={going ? words.stopShort : has ? words.again : words.start} on={going} disabled={!rec.supported || state === 'asking'} aria-label={going ? words.stop(rec.seconds) : undefined} onClick={record} />
        <Tool icon={UserRound} label={words.mine} on={state === 'playing' && !both} disabled={!has} onClick={() => { calm(); rec.play(); }} />
        <Tool icon={ArrowLeftRight} label={words.both} on={both} disabled={!has} onClick={() => void alternate()} />
      </div>
      <p className="ln-note" role="status">{rec.error ?? bad ?? (going ? words.going(rec.seconds) : first ? words.note : null)}</p>
      {dict.can ? (
        <div className="ln-phone">
          <button type="button" className="btn soft small" disabled={state === 'asking'} aria-pressed={dict.on} onClick={phone}>{dict.on ? <Square size={15} fill="currentColor" aria-hidden="true" /> : <Ear size={18} aria-hidden="true" />}{dict.on ? words.phoneStop : words.phone}</button>
          <small>{dict.on ? words.listening : words.phoneNote}</small>
          <div role="status">{dict.on && dict.text ? <p lang="ja">{dict.text}</p> : failed ? <p className="ln-bad">{failed}</p> : heard ? <Heard m={heard} /> : null}</div>
        </div>
      ) : null}
    </Panel>
  );
}
