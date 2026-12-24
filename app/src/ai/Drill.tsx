/** 文桑写的一句，拿来练：放慢，录音对比（跟手机念的轮着放），连着练，复制。没有日语声音的手机，只有录自己的和复制 */
import { useEffect, useRef, useState } from 'react';
import { Copy, Mic, Repeat, Repeat2, RotateCcw, Square, Turtle, UserRound, Volume2 } from 'lucide-react';
import { hush, say, stopAll, useCanSay, useRecorder, useSaying } from '../audio';
import { ai, common, practice } from '../copy';
import { inBook } from '../engine';
import { toggleNote, type NewNote } from '../notes';
import { playMade } from '../play/open';
import { ToolBtn } from '../steps/SayLine';
import '../steps/Compare.css';
import { getLearn } from '../store';
import { toast } from '../ui';
import { voiceOf, type Ja } from './ja';

const words = ai.drill, rec_ = practice.compare;
/** 手机念的，平常 0.9 */
const SLOW = 0.6, GAP = 350;

export function Drill({ j, note }: { j: Ja; /** 「练这句」先记进手帐，再去播放页跟读 */ note: NewNote }) {
  const can = useCanSay(), saying = useSaying(), [open, setOpen] = useState(false), [copied, setCopied] = useState(false), slow = `${j.ja}/slow`;
  const copy = () => navigator.clipboard.writeText(j.ja).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }, () => toast(common.copyFailed));
  const practise = () => { hush(); if (!inBook(getLearn(), note.id)) toggleNote(note); playMade(`book/ids/${encodeURIComponent(note.id)}`, 'book'); };
  return (
    <div className="cmp wen-drill">
      <div className="cmp-row" role="group" aria-label={words.label}>
        {can ? <ToolBtn icon={Turtle} on={saying === slow} onClick={() => { if (saying === slow) hush(); else void say(voiceOf(j), slow, SLOW); }}>{words.slow}</ToolBtn> : null}
        <ToolBtn icon={Mic} on={open} onClick={() => { hush(); setOpen(!open); }}>{words.compare}</ToolBtn>
        {can ? <ToolBtn icon={Repeat} onClick={practise}>{words.practise}</ToolBtn> : null}
        <ToolBtn icon={Copy} onClick={() => void copy()}>{copied ? words.copied : words.copy}</ToolBtn>
      </div>
      {open ? <Turns j={j} can={can} /> : null}
    </div>
  );
}

/** 录自己的，跟手机念的比 */
function Turns({ j, can }: { j: Ja; can: boolean }) {
  const rec = useRecorder(), key = `${j.ja}/model`, playing = useSaying() === key, [turns, setTurns] = useState(false), me = useRef(0), over = useRef<(() => void) | null>(null), was = useRef(rec.state);
  const { state } = rec, live = state === 'recording' || state === 'asking', mine = state === 'ready' || state === 'playing';
  const calm = () => { me.current++; setTurns(false); hush(); };
  useEffect(() => { const b = was.current; was.current = state; if (b === 'playing' && state !== 'playing') { over.current?.(); over.current = null; } }, [state]);
  useEffect(() => () => { me.current++; over.current?.(); }, []);
  const alternate = async () => {
    if (turns) { calm(); stopAll(); return; }
    calm(); setTurns(true); const id = me.current, on = () => id === me.current, wait = () => new Promise((r) => setTimeout(r, GAP));
    while (on()) {
      if (!await say(voiceOf(j), key) || !on()) break;
      await wait(); if (!on()) break;
      const done = new Promise<void>((r) => { over.current = r; }); rec.play(); await done;
      await wait();
    }
    if (on()) setTurns(false);
  };
  return (
    <>
      <div className="cmp-row">
        {live ? <button type="button" className="cmp-btn live" onClick={rec.stop}><Square size={16} fill="currentColor" aria-hidden="true" /><span>{state === 'asking' ? rec_.asking : rec_.stop(rec.seconds)}</span></button> : <>
          {can ? <ToolBtn icon={Volume2} on={playing && !turns} onClick={() => { const on = playing; calm(); if (!on) void say(voiceOf(j), key); }}>{rec_.model}</ToolBtn> : null}
          <ToolBtn icon={mine ? RotateCcw : Mic} disabled={!rec.supported} onClick={() => { calm(); rec.start(); }}>{mine ? rec_.again : rec_.record}</ToolBtn>
          {mine ? <ToolBtn icon={UserRound} on={state === 'playing' && !turns} onClick={() => { const on = state === 'playing'; calm(); if (on) rec.stop(); else rec.play(); }}>{rec_.mine}</ToolBtn> : null}
          {mine && can ? <ToolBtn icon={Repeat2} on={turns} onClick={() => void alternate()}>{rec_.turns}</ToolBtn> : null}
        </>}
      </div>
      <p className="cmp-note" role="status">{rec.error ?? (mine ? '' : rec_.private)}</p>
    </>
  );
}
