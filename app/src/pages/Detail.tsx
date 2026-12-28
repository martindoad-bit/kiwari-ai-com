/**
 * 听力题 /detail/5.L1：一段长对话放完，三道选择题（steps/detail.ts）。选完看答案在哪一句，点了再听，也能回播放页从那句接着放。三道答完，从头再听一遍，或者接着放下一段。
 * 不记对错，也不进复习：不做也行，做了随时能走。没写题的那几段，直接回去听；编号不对的，说找不到。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Play, Volume2, X } from 'lucide-react';
import { hush, preload, stopOthers } from '../audio';
import { common, detail as words, practice, review } from '../copy';
import { headOf } from '../engine';
import { lineNote } from '../notes';
import { deck, nowId } from '../play/deck';
import { homeOf, levelOf, queueOf } from '../play/list';
import { playClip } from '../play/open';
import { back, replace, up } from '../router';
import { Row, useRows } from '../steps/Bits';
import { detailsOf, type Detail as Quiz } from '../steps/detail';
import { useEar } from '../steps/ear';
import { cx } from '../steps/practice';
import { useSee } from '../steps/see';
import { Fine, Path, Text } from '../steps/Trip';
import type { Clip } from '../types';
import { Btn, Failed, Loading, Pix, Task, who, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Settle, useSettle } from '../ui/settle';
import { useClip } from '../useContent';
import { clipArt, grave } from '../world';
import { FOCUS } from '../world/art';
import { spotOf } from '../world/things';
import { Missing } from './ca-kit';
import './Detail.css';

/** 点了「不知道」 */
const UNKNOWN = -1;
/** 选完看得见对错，再翻过来（毫秒）。选错的多看一会儿 */
const FLASH = 480, MISS = 950;
/** 做到一半，去听那一句了：半小时里回来，接着这一题 */
let kept: { id: string; picks: number[]; at: number } | null = null;
const HOLD = 30 * 60_000;

export default function Detail({ id }: { id: string }) {
  const { clip, failed, missing, retry } = useClip(id), [xs, setXs] = useState<Quiz[] | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0), close = () => back(`/play/${id}`);
  /** 答案那一句对话里真有的才出 */
  const ready = useMemo(() => (clip && xs ? xs.filter((x) => clip.lines[x.line]) : null), [clip, xs]), none = !!ready && !ready.length;
  // 播放页还在放、正数着要接下一段的，停下
  useEffect(() => { deck.pause(); return () => { hush(); stopOthers(); }; }, []);
  useEffect(() => { let on = true; detailsOf(id).then((ys) => { if (on) setXs(ys); }, () => { if (on) setBad(true); }); return () => { on = false; }; }, [id, n]);
  // 这一段没写题：回去听它
  useEffect(() => { if (none) replace(`/play/${id}`); }, [none, id]);
  if (!headOf(id) || missing) return <Missing what={common.noClip} />;
  if (clip && ready?.length) return <Three clip={clip} xs={ready} close={close} />;
  return <Task title={words.title} closeIcon="back" onClose={close}>{failed || bad ? <Failed text={navigator.onLine ? undefined : words.off} retry={() => { if (failed) retry(); setBad(false); setN(n + 1); }} /> : <Loading />}</Task>;
}

function Three({ clip, xs, close }: { clip: Clip; xs: Quiz[]; close(): void }) {
  const [picks, setPicks] = useState<number[]>(() => (kept?.id === clip.id && Date.now() - kept.at < HOLD ? kept.picks : [])), [at, setAt] = useState(() => Math.min(xs.length - 1, Math.max(0, picks.length - 1))), over = at >= xs.length, sober = grave(clip.id);
  const pick = (i: number) => { const next = [...picks.slice(0, at), i]; setPicks(next); kept = { id: clip.id, picks: next, at: Date.now() }; };
  const next = () => { if (at + 1 >= xs.length) kept = null; setAt(at + 1); };
  if (over) return <Over clip={clip} xs={xs} picks={picks} close={close} />;
  return <One key={at} clip={clip} x={xs[at]} n={xs.length} at={at} sober={sober} was={picks[at] ?? null} onPick={pick} onNext={next} close={close} />;
}

/** 回播放页，从第几句放起。播放页上停着的就是这一段的，接着用那一处，不另开 */
function playFrom(id: string, line: number) {
  if (nowId(deck.view) !== id) { playClip(id, line); return; }
  if (line) deck.playFrom(line); else deck.restart(); up('/play');
}
/** 接着放下一段。后面没有了的是 null */
function onward(id: string): (() => void) | null {
  if (nowId(deck.view) === id) return deck.hasMore() ? () => { deck.next(); up('/play'); } : null;
  const src = { by: 'unit', unit: homeOf(id), level: levelOf(id) } as const, ids = queueOf(src); return ids.length > 1 ? () => { deck.open(src, ids, (ids.indexOf(id) + 1) % ids.length); up('/play'); } : null;
}

/** 在哪儿。跟播放页一样：有对得上这一段的画才放画；没有的放这件事的小图，不拿那个地方的画顶（买洗衣机的不放便利店） */
function Spot({ clip }: { clip: Clip }) {
  const url = clipArt(clip), [bad, setBad] = useState(false);
  if (!url || bad) return <Pix name={spotOf(clip.id, homeOf(clip.id))} size={92} className="dt-spot" />;
  return <div className="wk-where"><span className="sp" aria-hidden="true"><img src={url} alt="" style={{ objectPosition: `50% ${FOCUS[/([\w-]+)\.webp$/.exec(url)?.[1] ?? ''] ?? 50}%` }} onError={() => setBad(true)} /></span></div>;
}

/** 一道题：选一个，或者「不知道」。对错亮一下，换成答案和那一句 */
function One({ clip, x, n, at, sober, was, onPick, onNext, close }: { clip: Clip; x: Quiz; n: number; at: number; sober: boolean; /** 回来接着的：刚才选了第几个 */ was: number | null; onPick(i: number): void; onNext(): void; close(): void }) {
  const ear = useEar(), [picked, setPicked] = useState(was), [open, setOpen] = useState(was !== null), line = clip.lines[x.line], ok = picked === x.ok, wrong = picked !== null && picked !== UNKNOWN && !ok ? x.opts[picked] : null, on = ear.on('line'), box = useSee<HTMLDivElement>(open), settle = useSettle(open), stop = useRef(ear.stop); stop.current = ear.stop;
  useEffect(() => { preload([line.recording]); return () => stop.current(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (i: number) => { if (picked !== null || i >= x.opts.length) return; setPicked(i); onPick(i); }, hear = () => { if (on) ear.stop(); else void ear.play('line', line); };
  useEffect(() => { if (picked === null || open) return; const t = setTimeout(() => setOpen(true), ok ? FLASH : picked === UNKNOWN ? 0 : MISS); return () => clearTimeout(t); }, [picked, open]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys({ 1: () => choose(0), 2: () => choose(1), 3: () => choose(2), 0: () => choose(UNKNOWN), ' ': open && hear });
  return (
    <Task title={words.title} closeIcon="back" onClose={close} foot={<Settle on={open}>{open ? <Btn wide kind="primary" data-main onClick={onNext}>{at + 1 < n ? words.next : words.last}</Btn> : <Btn wide disabled={picked !== null} onClick={() => choose(UNKNOWN)}>{practice.unknown}</Btn>}</Settle>}>
      <Path n={n} at={at} grave={sober} label={words.at} />
      <div className={cx('wk dt', open && 'open')} {...settle}>
        <Spot clip={clip} />
        <div className="wk-in" ref={box}>
          <h2 className="wk-q" id="dt-q"><Zh>{x.q}</Zh></h2>
          {open ? <div className="wk-told">
            <div className="wk-marks" role="status">{wrong ? <p className="wrong"><X size={20} aria-label={practice.aria.wrong} /><span><Zh>{wrong}</Zh></span></p> : null}<p className="right"><Check size={20} aria-label={practice.aria.right} /><span><Zh>{x.opts[x.ok]}</Zh></span></p></div>
            <h3 className="dt-h">{words.line}</h3>
            <button type="button" className={cx(line.isMe ? 'wk-me' : 'dt-them', on && 'on')} aria-label={(on ? common.stopHear : common.hear)(line.ja)} onClick={hear}><span className="wk-horn" aria-hidden="true"><Volume2 size={22} /></span><span className="wk-tx"><small>{who(line)}</small><Text p={line} /></span></button>
            <button type="button" className="wk-more dt-from" onClick={() => playFrom(clip.id, x.line)}><Play size={17} fill="currentColor" aria-hidden="true" />{words.from}</button>
          </div> : <div className="wk-opts" role="group" aria-labelledby="dt-q">{x.opts.map((o, i) => {
            const mark = picked === null ? undefined : i === x.ok ? 'right' : i === picked ? 'wrong' : 'rest';
            return <button key={i} type="button" className="btn secondary wk-opt" data-mark={mark} disabled={picked !== null} onClick={() => choose(i)}><span><Zh>{o}</Zh></span>{mark === 'right' ? <Check size={22} aria-label={practice.aria.right} /> : mark === 'wrong' ? <X size={22} aria-label={practice.aria.wrong} /> : null}</button>;
          })}</div>}
        </div>
      </div>
    </Task>
  );
}

/** 三道答完：没选对的列出来，每道题面、答案、那一句 */
function Over({ clip, xs, picks, close }: { clip: Clip; xs: Quiz[]; picks: number[]; close(): void }) {
  const ear = useEar(), rows = useRows(ear), missed = xs.filter((x, i) => picks[i] !== x.ok), [go] = useState(() => onward(clip.id));
  const again = <Btn wide kind={go ? 'secondary' : 'primary'} data-main={!go || undefined} onClick={() => playFrom(clip.id, 0)}>{words.again}</Btn>;
  return (
    <Task title={words.title} closeIcon="back" onClose={close} foot={<Settle>{go ? <div className="pair">{again}<Btn kind="primary" data-main onClick={go}>{words.onward}</Btn></div> : again}</Settle>}>
      <div className="wk-over wk-end">
        <Fine unit={homeOf(clip.id)} few={!!missed.length} />
        <h1>{missed.length ? words.done : review.allRight.read}</h1>
        {missed.length ? <section><h2>{words.missed}</h2><div className="dt-missed">{missed.map((x) => <div key={x.line + x.q} className="box"><div className="dt-ask"><p><Zh>{x.q}</Zh></p><p className="wk-marks"><span className="dt-ok"><Check size={20} aria-label={practice.aria.right} /><Zh>{x.opts[x.ok]}</Zh></span></p></div><Row k={`${x.line}/${x.q}`} p={clip.lines[x.line]} me={clip.lines[x.line].isMe} note={lineNote(clip.id, x.line, clip.lines[x.line])} ear={ear} rows={rows} /></div>)}</div></section> : null}
      </div>
    </Task>
  );
}
