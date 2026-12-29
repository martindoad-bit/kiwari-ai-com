/**
 * 听力题 /detail/5.L1：一段长对话放完，三道选择题（steps/detail.ts）。答之前能把整段再听一遍，不出字，再点就停。选完先放答案那一句，听完了才出字；也能回播放页从那句接着放。三道答完，从头再听一遍，或者接着放下一段。
 * 不记对错，也不进复习：不做也行，做了随时能走。没写题的那几段，直接回去听；编号不对的，说找不到。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Play, Volume2, X } from 'lucide-react';
import { hush, preload, stopOthers } from '../audio';
import { common, detail as words, practice, review } from '../copy';
import { headOf } from '../engine';
import { gradeOf } from '../grade';
import { lineNote } from '../notes';
import { deck, nowId } from '../play/deck';
import { homeOf, queueOf } from '../play/list';
import { playClip } from '../play/open';
import { back, go, replace, up } from '../router';
import { PaceBtn, Row, useRows, Wave } from '../steps/Bits';
import { detailsOf, type Detail as Quiz } from '../steps/detail';
import { useEar } from '../steps/ear';
import { cx } from '../steps/practice';
import { useSee } from '../steps/see';
import { Fine, Path, Text } from '../steps/Trip';
import { useSpend } from '../time';
import type { Clip } from '../types';
import { Btn, Failed, Loading, Pix, Task, who, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Settle, useSettle } from '../ui/settle';
import { useClip } from '../useContent';
import { clipArt, grave } from '../world';
import { FOCUS } from '../world/art';
import { spotOf } from '../world/things';
import { Missing } from './ca-kit';
import { toldAt } from './DetailKit';
import './Detail.css';

/** 点了「不知道」 */
const UNKNOWN = -1;
/** 选完看得见对错，再翻过来（毫秒）。选错的多看一会儿 */
const FLASH = 480, MISS = 950;
/** 几句连着放，中间空一下（毫秒） */
const GAP = 350;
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
  useSpend('quiz');
  const pick = (i: number) => { const next = [...picks.slice(0, at), i]; setPicks(next); kept = { id: clip.id, picks: next, at: Date.now() }; };
  const next = () => { if (at + 1 >= xs.length) kept = null; setAt(at + 1); };
  if (over) return <Over clip={clip} xs={xs} picks={picks} close={close} />;
  return <One key={at} clip={clip} x={xs[at]} n={xs.length} at={at} sober={sober} was={picks[at] ?? null} onPick={pick} onNext={next} close={close} />;
}

/**
 * 回播放页，从第几句放起。播放页上停着的就是这一段的，接着用那一处，不另开。
 * hold：题做到一半去听的，在返回记录里留着这道题：点返回先回到题，再返回才是原来的地方。做完了的不留，返回不绕回来
 */
function playFrom(id: string, line: number, hold = false) {
  if (nowId(deck.view) !== id) { playClip(id, line); return; }
  if (line) deck.playFrom(line); else deck.restart(); (hold ? go : up)('/play');
}
/** 接着放下一段。后面没有了的是 null */
function onward(id: string): (() => void) | null {
  if (nowId(deck.view) === id) return deck.hasMore() ? () => { deck.next(); up('/play'); } : null;
  const src = { by: 'unit', unit: homeOf(id), level: gradeOf(id) } as const, ids = queueOf(src); return ids.length > 1 ? () => { deck.open(src, ids, (ids.indexOf(id) + 1) % ids.length); up('/play'); } : null;
}

/** 在哪儿。跟播放页一样：有对得上这一段的画才放画；没有的放这件事的小图，不拿那个地方的画顶（买洗衣机的不放便利店） */
function Spot({ clip }: { clip: Clip }) {
  const url = clipArt(clip), [bad, setBad] = useState(false);
  if (!url || bad) return <Pix name={spotOf(clip.id, homeOf(clip.id))} size={92} className="dt-spot" />;
  return <div className="wk-where"><span className="sp" aria-hidden="true"><img src={url} alt="" style={{ objectPosition: `50% ${FOCUS[/([\w-]+)\.webp$/.exec(url)?.[1] ?? ''] ?? 50}%` }} onError={() => setBad(true)} /></span></div>;
}

/** 一道题：选一个，或者「不知道」。对错亮一下，换成答案和那一句 */
function One({ clip, x, n, at, sober, was, onPick, onNext, close }: { clip: Clip; x: Quiz; n: number; at: number; sober: boolean; /** 回来接着的：刚才选了第几个 */ was: number | null; onPick(i: number): void; onNext(): void; close(): void }) {
  const ear = useEar(), [picked, setPicked] = useState(was), [open, setOpen] = useState(was !== null), told = useMemo(() => toldAt(clip.lines, x.line), [clip, x]), ok = picked === x.ok, wrong = picked !== null && picked !== UNKNOWN && !ok ? x.opts[picked] : null, settle = useSettle(open), now = useRef(ear), turn = useRef(0); now.current = ear;
  /** 答完听到第几句了：听过的才出字。回来接着的，早听过了 */
  const [heard, setHeard] = useState(was === null ? -1 : x.line), [again, setAgain] = useState(false), box = useSee<HTMLDivElement>(open), end = useSee<HTMLDivElement>(open && heard >= x.line);
  // 收走的时候只停自己放的：「从这句听」点了，对话已经在放，不能连它一起停
  useEffect(() => { preload([...told, 0, 1].flatMap((i) => clip.lines[i]?.recording || [])); return () => { turn.current++; hush(); stopOthers(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const calm = () => { turn.current++; setAgain(false); ear.stop(); };
  /** 几句连着放。中间点了别的、放不出来，就停。each：放完一句做什么 */
  const run = async (xs: number[], each?: (i: number) => void): Promise<void> => {
    const me = ++turn.current;
    for (const i of xs) {
      const ok = await now.current.play(`l${i}`, clip.lines[i], { quiet: !!each }); if (me !== turn.current) return; each?.(i); if (!ok) break;
      await new Promise((r) => setTimeout(r, GAP)); if (me !== turn.current) return;
    }
    setAgain(false); if (each) setHeard(x.line);
  };
  const relisten = () => { if (picked !== null) return; if (again) { calm(); return; } setAgain(true); void run(clip.lines.map((_, i) => i)); };
  const choose = (i: number) => { if (picked !== null || i >= x.opts.length) return; calm(); setPicked(i); onPick(i); };
  /** 答案那几句，点哪句放哪句。还盖着的，点了就不等了，字都出来 */
  const hear = (i: number) => { const on = ear.on(`l${i}`), shut = heard < x.line; calm(); setHeard(x.line); if (!on && !shut) void now.current.play(`l${i}`, clip.lines[i]); };
  useEffect(() => { if (picked === null || open) return; const t = setTimeout(() => setOpen(true), ok ? FLASH : picked === UNKNOWN ? 0 : MISS); return () => clearTimeout(t); }, [picked, open]); // eslint-disable-line react-hooks/exhaustive-deps
  // 先听，再看字
  useEffect(() => { if (open && heard < x.line) void run(told, setHeard); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys({ 1: () => choose(0), 2: () => choose(1), 3: () => choose(2), 0: () => choose(UNKNOWN), ' ': open ? () => hear(x.line) : relisten });
  /** 对话里的一句：没听完的盖着 */
  const bubble = (i: number) => {
    const l = clip.lines[i], on = ear.on(`l${i}`), out = i <= heard;
    return <button key={i} type="button" className={cx(l.isMe ? 'wk-me' : 'dt-them', on && 'on')} aria-label={out ? (on ? common.stopHear : common.hear)(l.ja) : practice.aria.hidden} onClick={() => hear(i)}>{ear.can(l) ? <span className="wk-horn" aria-hidden="true"><Volume2 size={22} /></span> : null}<span className="wk-tx"><small>{who(l)}</small>{out ? <Text p={l} /> : <Wave ja={l.ja} on={on} />}</span></button>;
  };
  return (
    <Task title={words.title} closeIcon="back" onClose={close} right={<PaceBtn />} foot={<Settle on={open}>{open ? <Btn wide kind="primary" data-main onClick={onNext}>{at + 1 < n ? words.next : words.last}</Btn> : <Btn wide disabled={picked !== null} onClick={() => choose(UNKNOWN)}>{practice.unknown}</Btn>}</Settle>}>
      <Path n={n} at={at} grave={sober} label={words.at} />
      <div className={cx('wk dt', open && 'open')} {...settle}>
        <Spot clip={clip} />
        <div className="wk-in" ref={box}>
          <h2 className="wk-q" id="dt-q"><Zh>{x.q}</Zh></h2>
          {open ? <div className="wk-told">
            <div className="wk-marks" role="status">{wrong ? <p className="wrong"><X size={20} aria-label={practice.aria.wrong} /><span><Zh>{wrong}</Zh></span></p> : null}<p className="right"><Check size={20} aria-label={practice.aria.right} /><span><Zh>{x.opts[x.ok]}</Zh></span></p></div>
            {told.slice(0, -1).map(bubble)}
            <div className="dt-told" ref={end}><h3 className="dt-h">{words.line}</h3>{bubble(x.line)}</div>
            <button type="button" className={cx('wk-more dt-from', clip.lines[x.line].isMe && 'me')} onClick={() => { calm(); playFrom(clip.id, x.line, true); }}><Play size={17} fill="currentColor" aria-hidden="true" />{words.from}</button>
          </div> : <>
            <button type="button" className={cx('dt-again', again && 'on')} aria-pressed={again} disabled={picked !== null} onClick={relisten}><span className="wk-horn" aria-hidden="true"><Volume2 size={22} /></span><b>{words.again}</b><Wave ja={clip.lines[x.line].ja} on={again} /></button>
            <div className="wk-opts" role="group" aria-labelledby="dt-q">{x.opts.map((o, i) => {
            const mark = picked === null ? undefined : i === x.ok ? 'right' : i === picked ? 'wrong' : 'rest';
            return <button key={i} type="button" className="btn secondary wk-opt" data-mark={mark} disabled={picked !== null} onClick={() => choose(i)}><span><Zh>{o}</Zh></span>{mark === 'right' ? <Check size={22} aria-label={practice.aria.right} /> : mark === 'wrong' ? <X size={22} aria-label={practice.aria.wrong} /> : null}</button>;
          })}</div></>}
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
        {missed.length ? <section><h2>{words.missed}</h2><div className="dt-missed">{missed.map((x) => <div key={x.line + x.q} className="box"><div className="dt-ask"><p><Zh>{x.q}</Zh></p><p className="wk-marks"><span className="dt-ok"><Check size={20} aria-label={practice.aria.right} /><Zh>{x.opts[x.ok]}</Zh></span></p></div>{toldAt(clip.lines, x.line).map((i) => <Row key={i} k={`${i}/${x.q}`} p={clip.lines[i]} me={clip.lines[i].isMe} note={lineNote(clip.id, i, clip.lines[i])} ear={ear} rows={rows} />)}</div>)}</div></section> : null}
      </div>
    </Task>
  );
}
