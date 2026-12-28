/**
 * 口语的「录音对比」：录自己的，跟示范对着听。不录也往下走得了：麦克风没开、录不了，写一句，别的键照旧。
 * 录完不自己放：自己的声音，他想听才听。录音的那个 rec 由外面拿着，换一屏还在，离开就删（audio/recorder.ts）。
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Mic, Square, UserRound, Volume2 } from 'lucide-react';
import { hush, stopAll, type Recorder } from '../audio';
import { idle } from '../audio/engine';
import { lines, speak } from '../copy';
import { Panel, Tool } from '../play/line/Tool';

const words = speak.record;
/** 说过「录音不上传」了。跟播放页的录音对比是同一个记号 */
const TOLD = 'kiwari.say';
const read = (): { told?: boolean } => { try { return (JSON.parse(localStorage.getItem(TOLD) ?? 'null') as { told?: boolean } | null) ?? {}; } catch { return {}; } };
const tell = () => { try { localStorage.setItem(TOLD, JSON.stringify({ ...read(), told: true })); } catch { /* 下次再说一遍 */ } };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Compare({ rec, model, on, onClose }: { rec: Recorder; /** 放示范，放完 true。示范还没出来的不写 */ model?: () => Promise<boolean>; /** 正在放示范 */ on?: boolean; /** 收起。一直摆着的不写 */ onClose?: () => void }) {
  const [both, setBoth] = useState(false), [first] = useState(() => !read().told), turn = useRef(0), over = useRef<(() => void) | null>(null), was = useRef(rec.state);
  const { state } = rec, going = state === 'recording', has = state === 'ready' || state === 'playing', calm = () => { turn.current++; setBoth(false); };
  const record = () => { calm(); if (going) rec.stop(); else rec.start(); };
  const mine = () => { calm(); if (state === 'playing') rec.stop(); else { hush(); rec.play(); } };
  /** 一句示范、一句自己的，轮着来，点了别的就停 */
  const alternate = async () => {
    if (both) { calm(); hush(); stopAll(); return; }
    calm(); setBoth(true); const me = turn.current, live = () => me === turn.current;
    while (live()) {
      if (!await model!() || !live()) break;
      await wait(300); if (!live() || !idle()) break;
      const done = new Promise<void>((r) => { over.current = r; }); rec.play(); await done;
      await wait(500); if (!live() || !idle()) break;
    }
    if (live()) setBoth(false);
  };
  useEffect(() => { const b = was.current; was.current = state; if (b === 'playing' && state !== 'playing') { over.current?.(); over.current = null; } if (b === 'recording' && state === 'ready') tell(); }, [state]);
  useEffect(() => () => { turn.current++; over.current?.(); }, []);
  const body = (
    <>
      <div className="ln-tools">
        {model ? <Tool icon={on ? Square : Volume2} solid={on && !both} label={words.model} on={on && !both} onClick={() => { calm(); if (on) { hush(); stopAll(); } else void model(); }} /> : null}
        <Tool main icon={going ? Square : Mic} solid={going} label={going ? words.stop : has ? words.again : words.start} on={going} disabled={state === 'asking'} aria-label={going ? lines.record.going(rec.seconds) : undefined} onClick={record} />
        {model || has ? <Tool icon={UserRound} label={words.mine} on={state === 'playing' && !both} disabled={!has} onClick={mine} /> : null}
        {model ? <Tool icon={ArrowLeftRight} label={words.both} on={both} disabled={!has} onClick={() => void alternate()} /> : null}
      </div>
      <p className="ln-note" role="status">{rec.error ?? (first && !has ? words.note : null)}</p>
    </>
  );
  return onClose ? <Panel title={words.title} onClose={onClose}>{body}</Panel> : <section className="ln-panel sk-rec" aria-label={words.title}>{body}</section>;
}
