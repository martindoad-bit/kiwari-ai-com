/** 播放页底下：句子条（旁边是「⋯」里开着的几样，点了就关）；没听懂、上一句、放、下一句、快慢；听、跟读、换你说。一段放完，底下两排换成接下来做什么 */
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { AlarmClock, Headphones, Hourglass, LoaderCircle, Mic, Pause, Play, Repeat, RotateCcw, SkipForward, StepBack, StepForward } from 'lucide-react';
import { turnPace } from '../audio/pace';
import { UNITS } from '../content';
import { common, play } from '../copy';
import { go } from '../router';
import { getLearn, setPrefs, useLearn } from '../store';
import type { Line } from '../types';
import { Btn, IconBtn, Seg, who } from '../ui';
import { PaceMark } from '../ui/PaceMark';
import { Settle } from '../ui/settle';
import { thing } from '../world/things';
import { deck, type DeckView } from './deck';
import { DialEnd, type Dialing } from './Dial';
import { isMade, unitAt } from './list';
import { atEnd, nowOf, type Main } from './now';
import { MODES, playOf, wayOf, type Mode, type Play as How } from './steps';
import { wentOn } from './went';
import './Dock.css';

const MAIN: Record<Main, { icon: typeof Play; name: string }> = {
  load: { icon: LoaderCircle, name: play.main.pause }, pause: { icon: Pause, name: play.main.pause }, play: { icon: Play, name: play.main.play },
  said: { icon: Play, name: play.main.said }, again: { icon: RotateCcw, name: play.main.again }, retry: { icon: RotateCcw, name: play.main.retry },
};
/** 每句停一下，只有「听」用得上：换去跟读、换你说再换回来，还照原来的 */
let stops = false;
export const setHow = (p: Partial<How>) => { const old = playOf(getLearn().prefs.way); if (old.mode === 'listen') stops = old.stop; setPrefs({ way: wayOf({ ...old, ...(p.mode === 'listen' && old.mode !== 'listen' ? { stop: stops } : {}), ...p }) }); };
export const setMode = (mode: Mode) => setHow({ mode });

/** 一段放完问的那一句（After.tsx）。asking 还没答完；choosing 正等着他选，绿的先让开；onLost 「没听懂」；onNext 往下走，答满五句的先去看小结 */
interface Asked { asking: boolean; choosing: boolean; streak: number; wrong: boolean; onLost(): void; onNext(go: () => void): void }
export default function Dock({ v, d, note, must, ask }: { v: DeckView; /** 难度。复习的连续播放没有 */ d: Dialing | null; /** 自己跳过去了、换了难度：说一声，过一会儿自己没有 */ note: ReactNode; /** 轮到你，得先选一句（Turn.tsx）：「说完了」不给点 */ must: boolean; ask: Asked }) {
  const { prefs } = useLearn(), { clip } = v, how = playOf(prefs.way), hands = !!clip && isMade(clip.id), /** 广播、通知：里面没有「你」的话，「换你说」点了什么也不会发生，不摆 */ alone = !!clip && !clip.lines.some((l) => l.isMe), now = nowOf(v, deck.hasNext()), main = MAIN[now.main], word = now.main === 'said', said = now.note ? <span>{now.note}</span> : note;
  return (
    <footer className="pl-dock">
      <p className="pl-note" role="status">{said}</p>
      <div>
        <div className="pl-line">
          <Strip lines={clip?.lines ?? []} now={clip ? v.line : null} played={v.furthest} />
          {how.loop ? <IconBtn label={play.menu.loop} aria-pressed onClick={() => setHow({ loop: false })}><Repeat size={19} /></IconBtn> : null}
          {how.stop && !hands ? <IconBtn label={play.menu.stop} aria-pressed onClick={() => setHow({ stop: false })}><Hourglass size={18} /></IconBtn> : null}
          {v.timer !== null ? <IconBtn label={play.menu.timer} aria-pressed onClick={() => deck.setTimer(null)}><AlarmClock size={19} /></IconBtn> : null}
        </div>
        {/* 两套按钮换过来的时候，绿的换了意思的时候，都等一等再接点按。「没听懂」不等：两套里位置、意思都一样，人又常常慢半拍才按 */}
        {atEnd(v) ? <End v={v} d={d} how={how} ask={ask} /> : <><div className="pl-keys">
          <Btn small disabled={!clip} onClick={ask.onLost}>{common.names.lost}</Btn>
          <Settle>
            <IconBtn up label={common.prevLine} disabled={!clip} onClick={deck.back}><StepBack size={23} fill="currentColor" /></IconBtn>
            {/* 还在读、正在放，点下去都是停，算一个意思 */}
            <Settle on={must ? 'must' : now.main === 'load' ? 'pause' : now.main}>{must ? <span className="pl-must" aria-hidden="true">{play.now.turn}</span> : <button type="button" className={`btn primary pl-main ${now.main}`} aria-label={main.name} disabled={v.bad === 'missing'} onClick={deck.toggle}>
              {now.ring ? <Ring key={`${v.line}/${v.phase}`} secs={now.ring} /> : null}
              {word ? main.name : <main.icon size={30} strokeWidth={2.2} fill={now.main === 'play' || now.main === 'pause' ? 'currentColor' : 'none'} className={now.main === 'load' ? 'spin' : undefined} aria-hidden="true" />}
            </button>}</Settle>
            <IconBtn up label={common.nextLine} disabled={!deck.hasNext()} onClick={deck.forward}><StepForward size={23} fill="currentColor" /></IconBtn>
            <Btn small aria-label={play.paces.now(play.paces[prefs.pace])} className={prefs.pace === 'normal' ? undefined : 'set'} onClick={turnPace}><PaceMark pace={prefs.pace} /></Btn>
          </Settle>
        </div>
        {hands ? null : <Settle><Seg label={play.modes.name} value={alone && how.mode === 'role' ? 'listen' : how.mode} options={MODES.filter((m) => m !== 'role' || !alone).map((m) => ({ v: m, name: play.modes[m] }))} onPick={setMode} /></Settle>}</>}
      </div>
    </footer>
  );
}

/** 还剩多久：一层浅色从左推到右，跟练一练的「下一句」是一个样子 */
const Ring = ({ secs }: { secs: number }) => <i className="push" style={{ '--ms': `${secs * 1000}ms` } as CSSProperties} aria-hidden="true" />;

/**
 * 一段放完：「没听懂」还在原来的地方，说的是刚放完的；右边是绿的「下一段」，底下是再来一遍、换你说。
 * 听一件事的时候，「下一段」上有一圈在走，走完自己接下去（deck 里的 linger）。
 * 上面多一排「太难｜难度 2｜太简单」（Dial.tsx）：点了就是拨那个开关，马上从那一档里放起，后面一直是那一档。连着答对两段，或者这一档放完了、最近答的又对得够多（went.ts，裁决 141），请他「难一点」；没听懂、答错了，请他「简单点」（pages/PlayPiles.ts）。
 * 正在问一句的时候（After.tsx）也是这两排，那一圈就是等他答的倒数；上面那一排不出，答完再说。最后几秒他还没答，「下一段」亮成绿的：要走了。
 * 拨着的这一档一段不剩了，这件事就放完了：绿的是练一练，下一件写在旁边，不自己接。循环开着、后面没有了的，绿的是「再来一遍」。
 */
function End({ v, d, how, ask }: { v: DeckView; d: Dialing | null; how: How; ask: Asked }) {
  const t = play.end, clip = v.clip!, role = how.mode === 'role', two = clip.lines.some((l) => l.isMe);
  const more = !v.before && deck.hasMore(), step = deck.ahead(), done = !v.before && step.done, unit = unitAt(v.src, v.ids, v.at), after = unitAt(step.src, step.ids, step.to), to = done && more && after !== unit ? after : null;
  const main = greenOf(v, how), onward = () => ask.onNext(deck.next);
  const as = (m: Mode) => () => { setMode(m); deck.restart(); };
  const again = <Btn key="again" onClick={deck.restart}><RotateCcw size={20} aria-hidden="true" />{t.again}</Btn>;
  const next = to ? <Btn key="next" onClick={() => ask.onNext(deck.nextThing)}><span className="pl-to"><i>{t.thing}</i><i>{thing(to).name}</i></span></Btn> : more && !done ? <Btn key="next" onClick={onward}><SkipForward size={20} fill="currentColor" aria-hidden="true" />{t.next}</Btn> : null;
  const mine = two ? <Btn key="mine" onClick={as(role ? 'listen' : 'role')}>{role ? <Headphones size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}{role ? t.listen : t.mine}</Btn> : null;
  // 下一件的名字长，总在右边
  const pair = (to ? [main === 'again' ? mine : again, next] : [main === 'again' ? null : again, main === 'next' ? null : next, mine]).filter(Boolean).slice(0, 2);
  return (
    <>
      {d && !ask.asking ? <DialEnd d={d} went={wentOn(getLearn(), unit, { misses: v.misses, done, streak: ask.streak, wrong: ask.wrong })} by={ask.onNext} /> : null}
      <div className="pl-keys pl-end">
        <Btn small onClick={ask.onLost}>{common.names.lost}</Btn>
        <Settle on={`${main}/${ask.choosing}`}><Btn kind={ask.choosing && !v.leaving ? 'secondary' : 'primary'} className="pl-main" onClick={main === 'drill' ? () => go(`/drill/${unit}`) : main === 'next' ? onward : deck.restart}>
          {v.phase === 'rest' && v.playing ? <Ring key={v.hush} secs={v.hush} /> : null}
          {main === 'next' ? <SkipForward size={22} fill="currentColor" aria-hidden="true" /> : main === 'again' ? <RotateCcw size={22} aria-hidden="true" /> : null}{t[main]}
        </Btn></Settle>
      </div>
      <div className={`pl-pair${to && pair.length > 1 ? ' thing' : ''}`}><Settle on={main}>{pair}</Settle></div>
    </>
  );
}
/** 一段放完，绿的是哪一个 */
const greenOf = (v: DeckView, how: How): 'next' | 'again' | 'drill' => {
  if (how.loop || v.before) return 'again';
  if (!deck.ahead().done) return deck.hasMore() ? 'next' : 'again';
  return UNITS[unitAt(v.src, v.ids, v.at)]?.asks ? 'drill' : 'again';
};

/** 格子比这还多就画成一条，不然细得看不清 */
const MANY = 60;
/** 句子条：对方的在上面，你的在下面。整条能按住拖：长对话一格只有几像素，按下去先看到是第几句，松手才放 */
function Strip({ lines, now, played }: { lines: Line[]; now: number | null; played: number }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<{ i: number; x: number } | null>(null), n = lines.length, plain = n > MANY;
  const find = (e: PointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    if (plain) { const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * n))); setAt({ i, x: ((i + .5) / n) * b.width }); return; }
    const bars = [...box.current!.querySelectorAll('i')].map((x) => x.getBoundingClientRect()), hit = bars.findIndex((x) => e.clientX < x.right + 1), i = hit < 0 ? n - 1 : hit;
    setAt({ i, x: (bars[i].left + bars[i].right) / 2 - b.left });
  };
  const here = at?.i ?? now, name = (i: number) => [lines[i] ? who(lines[i]) : '', play.at(i + 1)].filter(Boolean).join(' · ');
  if (!n) return <div className="pl-strip" />;
  return (
    <div className={`pl-strip${plain ? ' plain' : n > 30 ? ' most' : n > 16 ? ' many' : ''}`} ref={box} role="slider" tabIndex={0} aria-label={play.strip} aria-valuemin={1} aria-valuemax={n} aria-valuenow={(now ?? 0) + 1} aria-valuetext={name(now ?? 0)}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); find(e); }} onPointerMove={(e) => { if (at) find(e); }} onPointerUp={() => { if (at) { setAt(null); deck.playFrom(at.i); } }} onPointerCancel={() => setAt(null)}>
      {at ? <span className="pl-tip" style={{ left: `clamp(56px, ${at.x}px, 100% - 56px)` }}>{name(at.i)}</span> : null}
      {plain ? <b><i style={{ width: `${(((here ?? 0) + 1) / n) * 100}%` }} /></b> : lines.map((l, i) => (
        <span key={i} style={{ flexGrow: Math.min(24, Math.max(10, l.ja.length)) }}><i className={`${l.isMe ? 'me' : ''}${i === here ? ' now' : ''}${i < played ? ' past' : ''}`} /></span>
      ))}
    </div>
  );
}
