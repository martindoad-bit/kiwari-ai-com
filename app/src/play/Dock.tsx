/** 播放页底下固定的三排：句子条；循环、前后段、前后句、放、倍速；四种放法和细调。上面的字归「字」管，声音都归这里管 */
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { ArrowRight, Check, LoaderCircle, Pause, Play, Repeat, Repeat1, RotateCcw, SkipBack, SkipForward, SlidersHorizontal, StepBack, StepForward, X } from 'lucide-react';
import { common, play } from '../copy';
import { cx, Kbd } from '../steps/practice';
import { getLearn, setPrefs, useLearn } from '../store';
import type { Line, Way, WayName } from '../types';
import { Sheet, who } from '../ui';
import { deck, type DeckView } from './deck';
import { slower } from '../audio/timing';
import FineSheet, { left, SlowTick, Speeds } from './FineSheet';
import { nowOf, type Main } from './now';
import { wayName, WAYS } from './steps';
import './Dock.css';

export const WAY_KEYS: WayName[] = ['flow', 'stop', 'echo', 'role'];
const LOOPS: Way['loop'][] = ['list', 'clip', 'line'];
const LOOP_ICON = { list: Repeat, clip: Repeat, line: Repeat1 };
const MAIN: Record<Main, { icon: typeof Play; name: string; /** 图标底下写不写字：放、停认得出，别的要写 */ word?: true }> = {
  load: { icon: LoaderCircle, name: play.main.pause }, pause: { icon: Pause, name: play.main.pause }, play: { icon: Play, name: play.main.play },
  next: { icon: ArrowRight, name: play.main.next, word: true }, said: { icon: Check, name: play.main.said, word: true }, again: { icon: RotateCcw, name: play.main.again, word: true }, retry: { icon: RotateCcw, name: play.main.retry, word: true },
};

const wayNow = () => getLearn().prefs.way;
/** 换放法。循环哪一种、每段几遍、段间停多久，不跟着变 */
export const pickWay = (k: WayName) => { const { loop, laps, rest } = wayNow(); setPrefs({ way: { ...WAYS[k], loop, laps, rest } }); };
/** 按钮上只写一个数：开着「放慢」，就写真正放的那个 */
const realSpeed = (v: DeckView, speed: number) => (v.slow ? Math.round(slower(speed) * 100) / 100 : speed);
/** 单独循环着的一句也算「循环这句」 */
const loopNow = (v: DeckView) => (v.solo?.loop ? 'line' : wayNow().loop);
export const turnLoop = (v: DeckView) => { const loop = LOOPS[(LOOPS.indexOf(loopNow(v)) + 1) % LOOPS.length]; deck.unloop(); setPrefs({ way: { ...wayNow(), loop } }); return loop; };

export default function Dock({ v, flash }: { v: DeckView; /** 放不出来、自己跳过去了：在那一行里说一声，过一会儿自己没有 */ flash: { text: string } }) {
  const { prefs } = useLearn(), [sheet, setSheet] = useState<'fine' | 'speed' | null>(null);
  const { clip } = v, now = nowOf(v, prefs.way), one = v.ids.length < 2, on = wayName(prefs.way), loop = loopNow(v), Loop = LOOP_ICON[loop], main = MAIN[now.main];
  // 放不出来是要紧的，不让刚才那句说明盖住
  const timer = useLeft(v), note = now.tone === 'bad' ? '' : flash.text, text = note || now.text;
  return (
    <footer className="pl-dock"><div>
      <Strip lines={clip?.lines ?? []} now={clip ? v.line : null} played={v.furthest} range={v.range} />
      <div className={cx('pl-now', now.tone)}>
        <p>{v.range && now.tone === 'calm' && !note ? play.now.range(v.range[0] + 1, v.range[1] + 1) : text}{now.ring && !note ? <span className="pl-secs">{play.now.secs(Math.round(now.ring))}</span> : null}</p>
        {v.range ? <button type="button" aria-label={play.now.rangeOff} title={play.now.rangeOff} onClick={() => deck.setRange(null)}><X size={16} strokeWidth={2.4} /></button> : null}
        {timer && now.tone === 'calm' && !v.range && !note ? <small>{timer}</small> : null}
      </div>
      {/* 读屏：只念状态变了，不然每句都抢着念 */}
      <p className="vh" role="status">{note || (now.tone !== 'calm' || v.waiting || v.ended || v.slept || v.offline ? now.text : '')}</p>
      <div className="pl-keys">
        <Key name={play.loop.short[loop]} label={play.loop.now(play.loop[loop])} k="L" className={cx(loop !== 'list' && 'set')} onClick={() => turnLoop(v)}><Loop /></Key>
        <Key name={play.prevClip} disabled={one} onClick={deck.prev}><SkipBack fill="currentColor" /></Key>
        <Key name={play.prevLine} k="←" disabled={!clip} onClick={deck.back}><StepBack fill="currentColor" /></Key>
        <button type="button" className={cx('pl-main', now.main, now.tone, v.ended && !one && !v.before?.once && 'less')} aria-label={main.name} disabled={v.lost === 'missing'} onClick={() => deck.toggle()}>
          {now.ring ? <svg className="pl-ring" key={`${v.line}/${v.round}/${v.phase}`} style={{ '--secs': `${now.ring}s` } as CSSProperties} aria-hidden="true"><rect pathLength={1} /></svg> : null}
          <main.icon size={main.word ? 21 : 30} strokeWidth={main.word ? 2.6 : 2} fill={now.main === 'play' || now.main === 'pause' ? 'currentColor' : 'none'} className={now.main === 'load' ? 'spin' : undefined} aria-hidden="true" />
          {main.word ? <span>{main.name}</span> : null}<Kbd>{common.spaceKey}</Kbd>
        </button>
        <Key name={play.nextLine} k="→" disabled={!deck.hasNext()} onClick={deck.forward}><StepForward fill="currentColor" /></Key>
        <Key name={play.nextClip} k="↵" disabled={one} className={cx(v.ended && !v.before?.once && 'lead')} onClick={deck.next}><SkipForward fill="currentColor" /></Key>
        <Key name={v.slow ? play.slow.name : play.speed} label={(v.slow ? play.slow.now : play.speedNow)(realSpeed(v, prefs.speed))} className={cx(v.slow ? 'slow' : prefs.speed !== 1 && 'set')} popup onClick={() => setSheet('speed')}><b>{realSpeed(v, prefs.speed)}×</b></Key>
      </div>
      <div className="pl-ways">
        <div role="group" aria-label={play.ways.label}>
          {WAY_KEYS.map((k, i) => <button key={k} type="button" aria-pressed={k === on} title={play.ways.about[k]} onClick={() => pickWay(k)}>{play.ways[k]}<Kbd>{i + 1}</Kbd></button>)}
        </div>
        <button type="button" className={cx('pl-fine', !on && 'set')} aria-haspopup="dialog" onClick={() => setSheet('fine')}><SlidersHorizontal size={18} aria-hidden="true" />{play.fine.title}</button>
      </div>
      {sheet === 'fine' ? <FineSheet v={v} onClose={() => setSheet(null)} /> : null}
      {sheet === 'speed' ? <Sheet title={play.speed} onClose={() => setSheet(null)}><Speeds speed={prefs.speed} onPick={() => setSheet(null)} /><SlowTick v={v} /></Sheet> : null}
    </div></footer>
  );
}

const Key = ({ name, label = name, k, popup, className, children, ...p }: { name: string; label?: string; k?: string; popup?: boolean; className?: string; disabled?: boolean; onClick(e: MouseEvent): void; children: ReactNode }) => (
  <button type="button" {...p} className={cx('pl-key', className)} aria-label={label} aria-haspopup={popup ? 'dialog' : undefined}>{children}<span>{name}</span>{k ? <Kbd>{k}</Kbd> : null}</button>
);

/** 定时停还有多久 */
function useLeft(v: DeckView): string {
  const [, tick] = useState(0), on = typeof v.timer === 'number';
  useEffect(() => { if (!on) return; const t = setInterval(() => tick((n) => n + 1), 10_000); return () => clearInterval(t); }, [on]);
  return left(v.timer);
}

/** 格子比这还多就画成一条，不然细得看不清 */
const MANY = 60;
/** 句子条：对方的在上面，你的在下面。整条能按住拖：长对话一格只有几像素，按下去先看到是第几句，松手才放 */
function Strip({ lines, now, played, range }: { lines: Line[]; now: number | null; played: number; range: [number, number] | null }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<{ i: number; x: number } | null>(null), n = lines.length, plain = n > MANY;
  const find = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    if (plain) { const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * n))); setAt({ i, x: ((i + .5) / n) * b.width }); return; }
    const bars = [...box.current!.querySelectorAll('i')].map((x) => x.getBoundingClientRect()), hit = bars.findIndex((x) => e.clientX < x.right + 1), i = hit < 0 ? n - 1 : hit;
    setAt({ i, x: (bars[i].left + bars[i].right) / 2 - b.left });
  };
  const here = at?.i ?? now, name = (i: number) => [who(lines[i]), play.at(i + 1)].filter(Boolean).join(' · ');
  if (!n) return <div className="pl-strip" />;
  return (
    <div className={cx('pl-strip', plain ? 'plain' : n > 30 ? 'most' : n > 16 && 'many')} ref={box} role="slider" tabIndex={0} aria-label={play.strip} aria-valuemin={1} aria-valuemax={n} aria-valuenow={(now ?? 0) + 1} aria-valuetext={name(now ?? 0)}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); find(e); }} onPointerMove={(e) => { if (at) find(e); }} onPointerUp={() => { if (at) { setAt(null); deck.playFrom(at.i); } }} onPointerCancel={() => setAt(null)}>
      {at ? <span className="pl-tip" style={{ left: `clamp(56px, ${at.x}px, 100% - 56px)` }}>{name(at.i)}</span> : null}
      {plain ? <b><i style={{ width: `${(((here ?? 0) + 1) / n) * 100}%` }} /></b> : lines.map((l, i) => (
        <span key={i} style={{ flexGrow: Math.min(24, Math.max(10, l.ja.length)) }}><i className={cx(l.isMe && 'me', i === here && 'now', i < played && 'past', range && (i < range[0] || i > range[1]) && 'out')} /></span>
      ))}
    </div>
  );
}
