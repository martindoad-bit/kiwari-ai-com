/**
 * 口语的前两级，走法是同一个：听后回答（对方先问一句）、看中文说（给一句中文）。
 * 轮到他 → 圈慢慢满，满了停在那儿，「听听怎么说」亮起来，等他点 → 放示范 → 他自己说「没说出来／说出来了」。不听他说了什么，也不替他判。
 * 说不出来的几条路：没听懂对方的，点「没听懂」，字和中文出来，慢放一遍，还是他说；想不出怎么说的，直接听示范，隔三句再来；不方便出声的，在心里说，不问、不记。
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MessageCircle, Mic, Volume2, VolumeX } from 'lucide-react';
import { preload, useRecorder, whyFailed } from '../audio';
import { UNITS } from '../content';
import { common, practice, review, speak } from '../copy';
import { deck } from '../play/deck';
import { Wave, PaceBtn } from '../steps/Bits';
import { useEar } from '../steps/ear';
import { End, EndFoot, type Left } from '../steps/End';
import { cx } from '../steps/practice';
import { Fine, Foot, Mine, Path, secsFor, Text, Where } from '../steps/Trip';
import { BACK, bringBack } from '../steps/walk';
import type { Phrase } from '../types';
import { Btn, Pix, Task, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { plain } from '../world/cast';
import Compare from './SpeakRecord';

const { names } = common;
/** 一张：id 是记在哪；p 是示范 */
export interface Turn { id: string; p: Phrase; /** 对方先说的那句。没有的，给他看中文 */ them?: Phrase; /** 还能这么答 */ more?: Phrase[]; /** 在哪件事里 */ unit?: string }
/** 不方便出声：这回打开 App 期间都算，关了就忘 */
let hushed = false;

/** 走一轮。better：以前哪天没说出来的就是这一句（答之前问一次） */
export function Round({ title, turns, better, onAnswer, onLost, onAgain, onClose }: { title: string; turns: Turn[]; better(t: Turn): boolean; onAnswer(t: Turn, ok: boolean): void; onLost?(t: Turn): void; onAgain(): void; onClose(): void }) {
  const [list, setList] = useState(turns), [at, setAt] = useState(0), [log, setLog] = useState<{ t: Turn; ok: boolean | null }[]>([]), [quiet, setQuiet] = useState(hushed), good = useRef<Turn[]>([]), met = useRef(new Set<string>()), t = list[at] as Turn | undefined;
  // 对话还放着的，停下：声音底下没法开口
  useEffect(() => { deck.pause(); }, []);
  useEffect(() => { preload(list.slice(at, at + 3).flatMap((x) => [x.them?.recording, x.p.recording].filter((s): s is string => !!s))); }, [list, at]);
  const hush = (on: boolean) => { hushed = on; setQuiet(on); };
  /** null：在心里说的，不问他说出来没有，也不记 */
  const done = (ok: boolean | null) => {
    const me = t!, now = [...log, { t: me, ok }]; setLog(now); setAt(at + 1); if (ok === null) return;
    if (ok && !met.current.has(me.id) && better(me)) good.current.push(me); met.current.add(me.id); onAnswer(me, ok);
    if (ok || now.filter((x) => x.t.id === me.id && x.ok === false).length > BACK) return;
    const last = new Map(now.map((x) => [x.t.id, x.ok])); setList((xs) => bringBack(xs, at, () => me, (x) => x.id, (id) => last.get(id) === true));
  };
  if (t) return (
    <Task title={title} closeIcon="back" onClose={onClose} right={<PaceBtn />} foot={<div id="wk-foot" />}>
      <Path n={list.length} at={at} grave={!!t.unit && plain(t.unit)} />
      <One key={at} t={t} quiet={quiet} onQuiet={hush} onLost={onLost && (() => onLost(t))} onDone={done} />
    </Task>
  );
  const missed = [...new Map(log.filter((x) => x.ok === false).map((x) => [x.t.id, x.t])).values()], row = (x: Turn): Left => ({ p: x.p, me: true }), said = log.every((x) => x.ok !== null), unit = turns.find((x) => x.unit)?.unit;
  const lists = [{ title: review.better.say, xs: good.current.map(row) }, { title: review.weak.say, xs: missed.map(row) }];
  return (
    <Task title={title} closeIcon="back" onClose={onClose} foot={<EndFoot onAgain={onAgain} onLeave={onClose} />}>
      <End title={missed.length ? null : said ? review.allRight.say : review.done} lists={lists}>{unit ? <Fine unit={unit} few={lists.some((x) => x.xs.length)} /> : <div className={cx('wk-rest bread', lists.some((x) => x.xs.length) && 'few')} aria-hidden="true" />}</End>
    </Task>
  );
}

function One({ t, quiet, onQuiet, onLost, onDone }: { t: Turn; quiet: boolean; onQuiet(on: boolean): void; onLost?: () => void; onDone(ok: boolean | null): void }) {
  const { them, p, more = [], unit } = t, ear = useEar(), rec = useRecorder(), [phase, setPhase] = useState<'them' | 'me' | 'due' | 'model'>(them ? 'them' : 'me'), [round, setRound] = useState(0), [told, setTold] = useState(false), [cmp, setCmp] = useState(false), alive = useRef(true), turn = useRef(0);
  // 没有对方先开口的，先给看中文的工夫
  const secs = secsFor(p) + (them ? 0 : Math.min(2, p.zh.length / 9)), open = phase === 'model', due = phase === 'due', eye = useRef<HTMLDivElement>(null), settle = useSettle(`${open}/${told}`), grave = !!unit && plain(unit);
  /** 放对方那句，放完轮到他。读不到录音的，把字写出来，照样轮到他；浏览器没让放的，停在这儿，再点一下就放 */
  const ask = (slow?: boolean) => {
    const n = ++turn.current; setPhase('them');
    void ear.play('them', them!, { slow }).then((ok) => { if (!alive.current || n !== turn.current) return; const why = ok ? null : whyFailed(); if (why === common.sound.failed) setTold(true); else if (why) return; setPhase('me'); setRound((k) => k + 1); });
  };
  useEffect(() => { alive.current = true; if (them) ask(); return () => { alive.current = false; ear.stop(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase !== 'me') return; const x = setTimeout(() => setPhase('due'), secs * 1000); return () => clearTimeout(x); }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps
  // 字大、屏幕小的时候，轮到他的那张卡、头一句示范会落在外面：卷过来
  useLayoutEffect(() => { if (open || phase === 'me') eye.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, [open, phase]);
  const lost = () => { setTold(true); onLost?.(); ask(true); };
  const model = () => { turn.current++; setPhase('model'); void ear.play('me', p); };
  const judge = (ok: boolean | null) => { ear.stop(); onDone(ok); }, mine = open && !quiet;
  useKeys({ ' ': open ? () => void ear.play('me', p) : them ? () => ask(told) : null, 0: !open && !!them && !told && lost, 1: mine && (() => judge(false)), 2: mine && (() => judge(true)), Enter: phase === 'me' && model });
  return (
    <div className={cx('wk say sk', told && 'told', open && 'open')} {...settle}>
      {unit ? <Where unit={unit} place={UNITS[unit].name} /> : null}
      <div className="wk-in">
        {them ? <div className={cx('wk-them', ear.on('them') && 'on')}><button type="button" className="wk-say" aria-label={common.replay} onClick={() => (open ? void ear.play('them', them) : ask(told))}><span className="wk-horn" aria-hidden="true"><Volume2 size={24} /></span><span className="wk-tx">{open || told ? <Text p={them} /> : <Wave ja={them.ja} on={ear.on('them')} />}</span></button></div> : null}
        {open && them ? null : (
          <div className={cx('wk-turn', phase, !them && 'big')} ref={open ? undefined : eye}>
            {phase === 'me' || due ? <i key={round} className="push" style={{ '--ms': `${secs * 1000}ms` } as object} aria-hidden="true" /> : null}
            <span className="wk-ring" aria-hidden="true">{grave ? <MessageCircle size={32} /> : <Pix name="huahua-speak" size={54} />}</span>
            {them ? <p><small>{quiet ? review.think : practice.you}</small>{speak.reply}</p> : <p><small>{quiet ? review.think : speak.swap}</small><Zh>{p.zh}</Zh></p>}
          </div>
        )}
        {open ? <>
          <div className="sk-eg" ref={eye}>{them ? <h2 className="sk-h">{speak.sample}</h2> : null}<Said p={p} on={ear.on('me')} can={ear.can(p)} zh={!!them} onPlay={() => void ear.play('me', p)} /></div>
          {more.map((x, i) => <div key={i} className="sk-eg"><Said p={x} zh on={ear.on(`more${i}`)} can={ear.can(x)} onPlay={() => void ear.play(`more${i}`, x)} /></div>)}
          {!mine || !rec.supported ? null : cmp ? <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><Compare rec={rec} model={ear.can(p) ? () => ear.play('me', p) : undefined} on={ear.on('me')} onClose={() => { rec.stop(); setCmp(false); }} /></div>
            : <button type="button" className="wk-more" onClick={() => { ear.stop(); setCmp(true); }}><Mic size={18} aria-hidden="true" />{speak.record.title}</button>}
        </> : <button type="button" className="wk-more" aria-pressed={quiet} onClick={() => onQuiet(!quiet)}>{quiet ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}{quiet ? review.loud : review.quiet}</button>}
      </div>
      <Foot>{open ? quiet ? <Btn wide kind="primary" data-main onClick={() => judge(null)}>{review.next}</Btn> : <><p className="sk-judge"><Zh>{speak.judge}</Zh></p><div className="pair"><Btn onClick={() => judge(false)}>{names.unsaid}</Btn><Btn onClick={() => judge(true)}>{names.saidIt}</Btn></div></>
        : <div className={them && !told ? 'pair' : undefined}>{them && !told ? <Btn onClick={lost}>{names.lost}</Btn> : null}<Btn wide kind={due ? 'primary' : 'secondary'} data-main={due || undefined} onClick={model}>{practice.model}</Btn></div>}</Foot>
    </div>
  );
}
/** 示范的一句。没有录音的，写清是手机念的；手机也念不了，照样看得见字 */
const Said = ({ p, zh, on, can, onPlay }: { p: Phrase; zh?: boolean; on: boolean; can: boolean; onPlay(): void }) => <>
  <Mine p={zh ? p : { ...p, zh: '' }} on={on} onPlay={can ? onPlay : undefined} />
  {p.recording ? null : <small className="sk-by">{can ? common.sound.phone : common.sound.none}</small>}
</>;
