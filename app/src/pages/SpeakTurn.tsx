/**
 * 对方说一句，他答一句。听后回答、聊一个话题的一问一答都是它：先看场合 → 对方开口 → 轮到他，圈慢慢满，满了停在那儿等他，不催 → 他点「说完了」，放示范。
 * 答不上来的两条路：没听懂对方的，点「没听懂」，字和中文出来，慢放一遍；想不出怎么说的，先给中文提示，还是他说，再不行才听示范。
 * 不方便出声的，在心里说：什么都不自己响，对方那句直接写成字，点喇叭才放。放不出声音的，也把字写出来，写清为什么，照样轮到他。不听他说了什么，也不替他判。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MessageCircle, Mic, Volume2 } from 'lucide-react';
import { BLOCKED, canSay, rateNow, say, useRecorder, whyFailed } from '../audio';
import { common, practice, quiz, reply, review, speak, talk } from '../copy';
import { isQuiet, useQuiet } from '../quiz';
import { Wave } from '../steps/Bits';
import { spoken, useEar, type Ear } from '../steps/ear';
import { cx } from '../steps/practice';
import { Mine, Text } from '../steps/Trip';
import type { Phrase } from '../types';
import { Btn, Pix, toast, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { useOnline } from '../world/saved';
import { arrived, coming, outOfReach } from './SpeakNext';
import Compare from './SpeakRecord';

const { names } = common;
const wait = (ms: number) => new Promise<true>((ok) => { setTimeout(() => ok(true), ms); });
/** done 放完了；cut 被别的打断；stay 浏览器不让自己放，等他点；mute 放不出来，得把字写出来 */
export type Heard = 'done' | 'cut' | 'stay' | 'mute';

/** 这一句放不出声，是为什么：本来就没有录音的不怪网；没网的，连上再点就有 */
const whyMute = (p: Pick<Phrase, 'recording'>): string => (!p.recording ? common.sound.none : navigator.onLine ? common.sound.failed : common.sound.off);

/** 放一句。有录音放录音，没有的手机念。有的手机过一会儿才把日语语音列出来，等它一下；有的念完了不说一声，怎么也该念完了，就当念完 */
export function useVoice() {
  const raw = useEar(), now = useRef(raw), order = useRef(0); now.current = raw;
  useEffect(() => () => { order.current++; }, []);
  /** calm：放不出来不弹，已经写在屏幕上了（Mute） */
  const play = async (key: string, p: Phrase, { slow, calm }: { slow?: boolean; calm?: boolean } = {}): Promise<Heard> => {
    const n = ++order.current;
    if (p.recording) {
      // 正在取的，等它到了再放：边取边放，慢网上同一条要取两份
      const here = !coming(p.recording) || await arrived(p.recording); if (n !== order.current) return 'cut';
      if (here) { if (await now.current.play(key, p, { slow, quiet: true })) return 'done'; const why = whyFailed(); if (!why) return 'cut'; if (why !== common.sound.failed && !(why === BLOCKED && await outOfReach(p.recording))) { toast(why); return 'stay'; } }
      // 录音没读到（网断了、等不来）：手机念得了就念
      if (!(await canSay())) { if (!calm && n === order.current) toast(whyMute(p)); return 'mute'; }
    }
    if (!(await canSay())) return 'mute'; if (n !== order.current) return 'cut';
    // 还没碰过屏幕的页面（刷新、从书签进来），手机不出声也不说一声
    if ((navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive === false) { toast(BLOCKED); return 'stay'; }
    return (await Promise.race([say(spoken(p), key, 0.9 * rateNow() * (slow ? 0.8 : 1)), wait(4000 + p.ja.length * 400)])) ? 'done' : 'cut';
  };
  // 点喇叭放的也走上面那一条：录音取不到的手机念，念不了的说清为什么。还在等录音的那一下，也要停得掉：点了别的、走了，等到了也不放
  const ear = useMemo((): Ear => ({ ...raw, play: async (key, p, o) => { if (p.recording) return await play(key, p as Phrase, { slow: o?.slow }) === 'done'; order.current++; return raw.play(key, p, o); }, stop: () => { order.current++; raw.stop(); } }), [raw]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ear, play };
}

type Phase = 'look' | 'them' | 'me' | 'due' | 'model';
export interface Exchange {
  phase: Phase; /** 示范出来了 */ open: boolean; /** 轮到他了 */ mine: boolean;
  /** 对方那句的字出来了 */ told: boolean; /** 中文提示出来了 */ hinted: boolean;
  /** 对方那句放不出声，是为什么。放得出的 null */ mute: string | null;
  /** 圈第几回从头走，走几秒 */ round: number; secs: number;
  ear: Ear; ask(): void; lost(): void; hint(): void; model(): void; /** 再听一遍对方的，按现在在哪一步来 */ again(): void;
  /** 底下几个键的 0.4 秒 */ settle: ReturnType<typeof useSettle>;
}
/** look：对方开口之前，先给几秒看场合。secs：给他说的工夫。k：示范那句放的时候叫什么。onLost：头一回点「没听懂」 */
export function useExchange({ them, p, k = 'me', look, secs, onLost }: { them: Phrase; p: Phrase; k?: string; look: number; secs: number; onLost?(): void }): Exchange {
  const { ear, play } = useVoice(), [phase, setPhase] = useState<Phase>('look'), [round, setRound] = useState(0), [told, setTold] = useState(isQuiet), [mute, setMute] = useState<string | null>(null), [hinted, setHinted] = useState(false), alive = useRef(true), turn = useRef(0), slow = useRef(false), [quiet] = useQuiet();
  const open = phase === 'model', due = phase === 'due', settle = useSettle(`${open}/${told}/${hinted}`), start = () => { setPhase('me'); setRound((n) => n + 1); };
  /** 放对方那句，放完轮到他。只认最后点的那一下。calm：页面自己放的 */
  const ask = (calm = false) => {
    const n = ++turn.current; setPhase('them');
    void play('them', them, { slow: slow.current, calm }).then((x) => { if (!alive.current || n !== turn.current || x === 'stay') return; setMute(x === 'mute' ? whyMute(them) : null); if (x === 'mute') setTold(true); start(); });
  };
  // 还在看场合，他就点了别的（先听了、先要提示、直接听示范）：不再自己放。不方便出声的，字早就在那儿了，直接轮到他
  useEffect(() => { alive.current = true; const t = setTimeout(() => { if (!turn.current) { if (isQuiet()) start(); else ask(true); } }, look * 1000); return () => { alive.current = false; clearTimeout(t); ear.stop(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase !== 'me') return; const t = setTimeout(() => setPhase('due'), secs * 1000); return () => clearTimeout(t); }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps
  // 说到一半点了不方便出声：正在响的停了，对方那句换成字，往下走。又能出声了，不替他重放
  useEffect(() => { if (!quiet || open) return; setTold(true); if (phase === 'them') { turn.current++; ear.stop(); start(); } }, [quiet]); // eslint-disable-line react-hooks/exhaustive-deps
  const model = () => { if (open) return; turn.current++; setPhase('model'); if (!isQuiet()) void play(k, p, { calm: !!mute }); };
  return {
    phase, open, mine: phase === 'me' || due, told, hinted, mute, round, secs, ear, ask, model, settle,
    lost: () => { if (open || told) return; setTold(true); onLost?.(); slow.current = true; ask(); },
    hint: () => { if (open || hinted) return; setHinted(true); if (due) start(); },
    again: () => { if (open) void play('them', them); else ask(); },
  };
}

/** 对方的一句：没露出来的是声波。who：是谁在说 */
export function Them({ x, them, who }: { x: Exchange; them: Phrase; who?: string }) {
  // 字在那儿、又没有声音可放的，不摆喇叭。只是没网取不到的还摆着：连上了就点它
  const show = x.open || x.told, on = x.ear.on('them'), mute = show && !x.ear.can(them);
  return (
    <div className={cx('wk-them', on && 'on')}>
      <button type="button" className={cx('wk-say', mute && 'mute')} aria-label={mute ? undefined : common.replay} onClick={x.again}>
        {mute ? null : <span className="wk-horn" aria-hidden="true"><Volume2 size={24} /></span>}
        <span className="wk-tx">{who ? <small className="sk-who">{who}</small> : null}{show ? <Text p={them} /> : <Wave ja={them.ja} on={on} />}{!mute && !them.recording && x.ear.can(them) ? <small className="sk-by">{common.sound.phone}</small> : null}</span>
      </button>
    </div>
  );
}

/** 对方那句放不出声，写清为什么。同一个缘故，一个话题、一轮里只写头一回：said 由那一页拿着。连上网了，「没网」就收掉 */
export function Mute({ why, said }: { why: string; said: { current: string } }) {
  const [mine] = useState(() => said.current !== why), online = useOnline(); useEffect(() => { said.current = why; }, [why]); // eslint-disable-line react-hooks/exhaustive-deps
  return mine && !(online && why === common.sound.off) ? <p className="sk-mute" role="status"><Zh>{why}</Zh></p> : null;
}

/** 轮到他的那张卡。提示点了才出：small 是提示上面那行小字，不写就还是「轮到你」 */
export function MyTurn({ x, hint, small, sober }: { x: Exchange; hint: string; small?: string; /** 看病、出事的不放玩偶 */ sober?: boolean }) {
  const [quiet] = useQuiet(), box = useRef<HTMLDivElement>(null), you = quiet ? review.think : practice.you;
  // 字大、屏幕小的时候这张卡会落在外面：轮到他了，卷过来
  useLayoutEffect(() => { if (x.mine || x.hinted) see(box.current); }, [x.mine, x.hinted]);
  return (
    <div className={cx('wk-turn', x.mine ? x.phase : !x.hinted && 'them')} ref={box}>
      {x.mine ? <i key={x.round} className="push" style={{ '--ms': `${x.secs * 1000}ms` } as object} aria-hidden="true" /> : null}
      <span className="wk-ring" aria-hidden="true">{sober ? <MessageCircle size={32} /> : <Pix name="huahua-speak" size={54} />}</span>
      <p role="status">{x.hinted ? <><small>{small ?? you}</small><Zh>{hint}</Zh></> : <><small>{you}</small><Zh>{speak.reply}</Zh></>}</p>
    </div>
  );
}
/** 卷到看得见。手机设了少动的，不滑，直接到 */
export const see = (el: HTMLElement | null, block: ScrollLogicalPosition = 'nearest') => el?.scrollIntoView({ block, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });

/** 说之前底下的键。上面一排是帮忙的，用过一样少一样；下面绿的：说完了，听示范。不方便出声的不会响，写「看答案」 */
export function AskFoot({ x }: { x: Exchange }) {
  const [quiet] = useQuiet(), both = !x.told && !x.hinted;
  return (
    <div className="sk-foot">
      {x.told && x.hinted ? null : <div className={both ? 'pair' : undefined}>{x.told ? null : <Btn wide onClick={x.lost}>{names.lost}</Btn>}{x.hinted ? null : <Btn wide onClick={x.hint}>{reply.hint}</Btn>}</div>}
      <Btn wide kind={x.mine ? 'primary' : 'secondary'} data-main onClick={x.model}>{quiet ? quiz.answer : x.hinted ? reply.model : talk.micOff}</Btn>
    </div>
  );
}

/** 示范的一句，在他那边。没有录音的，写清是手机念的；手机也念不了，照样看得见字 */
export const Said = ({ p, on, can, onPlay }: { p: Phrase; on: boolean; can: boolean; onPlay(): void }) => <>
  <Mine p={p} on={on} onPlay={can ? onPlay : undefined} />
  {can && !p.recording ? <small className="sk-by">{common.sound.phone}</small> : null}
</>;
/** 一小段：小标题，下面几句。first：揭开以后要看得见的就是它 */
export function Block({ title, first, children }: { title: string; first?: boolean; children: ReactNode }) {
  const box = useRef<HTMLElement>(null); useLayoutEffect(() => { if (first) see(box.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <section className="sk-block" ref={box}><h2 className="sk-h">{title}</h2>{children}</section>;
}

/** 录音对比，收成一行，点开才出。录不了音的、不方便出声的，不出 */
export function RecordRow({ ear, k, p }: { ear: Ear; /** 示范那句放的时候叫什么 */ k: string; p: Phrase }) {
  const rec = useRecorder(), [quiet] = useQuiet(), [open, setOpen] = useState(false); if (!rec.supported || quiet) return null;
  return open ? <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><Compare rec={rec} model={ear.can(p) ? () => ear.play(k, p) : undefined} on={ear.on(k)} onClose={() => { rec.stop(); setOpen(false); }} /></div>
    : <button type="button" className="wk-more" onClick={() => { ear.stop(); setOpen(true); }}><Mic size={18} aria-hidden="true" />{speak.record.title}</button>;
}
