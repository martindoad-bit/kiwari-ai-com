/** 一题一题做：能跳过、能往回翻、能直接去第几题；翻回来还是当时的样子。没有总分 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, EyeOff, MessageCircleQuestion, RotateCcw, X } from 'lucide-react';
import { preload } from '../audio';
import { common, lines, practice } from '../copy';
import { toggleNote, useKept } from '../notes';
import { KeepIcon, phraseNote } from '../pages/ca-kit';
import { getLearn, useLearn } from '../store';
import { Btn, IconBtn, Sheet, Task, toast, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import type { Card } from './cards';
import { Compare } from './Compare';
import { homeOf, lineOf, type Home } from './home';
import { useLook, Why } from './Look';
import { SpeedBtn } from './practice';
import { Choice, Choices, clampMs, Ear, hasKana, MiniPlay, Place, Prompt, Said, Steer, toTop, useVoice, type Opt } from './qz';
import { ToolBtn } from './SayLine';
import './Deal.css';

const words = practice.quiz;
/** 一题上他做了什么。ok：null 是看着字答的，不记对错 */
interface Did { ja: boolean; zh: boolean; picked: number | null; done: boolean; ok: boolean | null }
/** 做对了没有。看着字答的不记，可是对就是对 */
const good = (c: Card, d: Did) => (d.picked === null ? d.ok === true : c.opts[d.picked].right);
const NEW: Did = { ja: false, zh: false, picked: null, done: false, ok: null };

export interface DealProps {
  title: string; sub: string; cards: Card[];
  /** 从第几题开始 */
  start?: number;
  /** 以前做过的：对了没有 */
  was(id: string): boolean | undefined;
  onAnswer(card: Card, ok: boolean, ms: number): void;
  onClose(): void;
}
export function Deal({ title, sub, cards: all, start = 0, was, onAnswer, onClose }: DealProps) {
  const { speed, kana } = useLearn().prefs, [cards, setCards] = useState(all), [at, setAt] = useState(start), [did, setDid] = useState<Record<string, Did>>({}), [list, setList] = useState(false);
  const voice = useVoice(speed), top = useRef<HTMLDivElement>(null), why = useRef<HTMLDivElement>(null), from = useRef(0);
  const card = cards[at] as Card | undefined, now = (card && did[card.id]) || NEW, over = !card;
  const put = (x: Partial<Did>) => card && setDid((d) => ({ ...d, [card.id]: { ...(d[card.id] ?? NEW), ...x } }));

  const listen = (c: Card, o: { auto?: boolean; slow?: boolean } = {}) => { if (c.p.recording) void voice.play(c.p.recording, 'q', o).then((ok) => { if (ok && c.how === 'ear') from.current = performance.now(); }); };
  useEffect(() => { from.current = performance.now(); if (card?.how === 'ear') listen(card, { auto: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { preload(cards.slice(at, at + 3).flatMap((c) => c.p.recording ?? [])); }, [cards, at]);
  // 答完，说明要看得到
  useEffect(() => { if (now.done) why.current?.scrollIntoView({ block: 'nearest' }); }, [now.done]);

  /** 去第 i 题。听的那种，点的这一下就放 */
  const show = (i: number, xs = cards) => { voice.stop(); setList(false); setAt(i); toTop(top.current); from.current = performance.now(); const c = xs[i]; if (c?.how === 'ear' && !did[c.id]?.done) listen(c); };
  const finish = (right: boolean, seen: boolean, x: Partial<Did> = {}) => { if (!card) return; const ok = seen ? null : right; put({ ...x, done: true, ok, ja: true, zh: true }); if (ok !== null) onAnswer(card, ok, clampMs(performance.now() - from.current)); };
  const choose = (i: number) => { if (card?.opts[i] && !now.done) finish(card.opts[i].right, card.how === 'ear' && (now.ja || now.zh), { picked: i }); };
  const again = (xs: Card[]) => { setDid((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !xs.some((c) => c.id === k)))); setCards(xs); voice.stop(); setAt(0); toTop(top.current); from.current = performance.now(); if (xs[0].how === 'ear') listen(xs[0]); };
  useKeys({ ' ': card && (card.how !== 'read' || now.done) && card.p.recording ? () => listen(card) : null, ArrowRight: !over && (() => show(at + 1)), ArrowLeft: at > 0 && (() => show(at - 1)), 1: () => choose(0), 2: () => choose(1), 3: () => choose(2) });

  // 这一题的句子放进它自己里面，词卡、文桑、手帐认得出是哪一题
  const { words: dict } = useLook(), home = useMemo(() => (card ? homeOf(card.id, card.place ?? sub, [lineOf(card.p, card.how === 'say', dict)], 0) : null), [card, sub, dict]);
  const optHome = (o: Opt): Home | undefined => (home && hasKana(o.text) && card!.how === 'ear' ? homeOf(card!.id, home.clip.scene, [home.clip.lines[0], lineOf({ ja: o.text, zh: o.zh ?? '', kana: '', ruby: o.ruby, recording: o.recording }, true, dict)], 1) : undefined);
  const missed = cards.filter((c) => did[c.id]?.done && !good(c, did[c.id]));
  const foot = over ? <>
    <Btn kind="primary" wide onClick={() => again(missed.length ? missed : all)}><RotateCcw size={18} aria-hidden="true" />{missed.length ? words.redo(missed.length) : words.restart}</Btn>
    <Btn wide onClick={onClose}>{common.back}</Btn>
  </> : (
    <Steer prev={at > 0 ? () => show(at - 1) : undefined} prevLabel={words.prev} again={card.p.recording && (card.how !== 'read' || now.done) ? () => listen(card) : undefined} againLabel={card.how === 'say' ? words.model : undefined}
      next={() => show(at + 1)} nextLabel={now.done ? words.next : words.skip} strong={now.done} />
  );
  return (
    <Task title={title} sub={sub} closeIcon="back" onClose={onClose} right={<SpeedBtn speed={speed} />} foot={foot}>
      <div className="qz-col" ref={top}>
        {over ? <Over cards={cards} did={did} voice={voice} kana={kana} show={show} /> : <>
          <button type="button" className="dl-at" aria-haspopup="dialog" onClick={() => setList(true)}><span>{words.place(at + 1, cards.length)}</span><small>{card.group}</small><ChevronDown size={18} aria-hidden="true" /></button>
          {card.place ? <Place><Zh>{card.place}</Zh></Place> : null}
          {card.how === 'ear' ? <Ear voice={voice} name="q" p={card.p} kana={card.line ? 'line' : kana} home={home!} ja={now.ja} zh={now.zh} onJa={(ja) => put({ ja })} onZh={(zh) => put({ zh })} onAsk={() => { voice.stop(); put({ ja: true }); }} onPlay={(slow) => listen(card, { slow })} note={phraseNote(card.id, 0, card.p)} />
            : <Show card={card} />}
          <Prompt ok={now.picked === null ? null : card.opts[now.picked].right} note={now.done && now.ok === null ? words.notCounted : null}>{now.picked === null ? words.ask[card.ask] : card.opts[now.picked].right ? words.right : words.wrong}</Prompt>
          {card.how === 'say' ? <Say key={card.id} card={card} home={home!} now={now} speed={speed} onOpen={() => put({ ja: !now.ja })} onJudge={(ok) => finish(ok, false)} /> : <Choices opts={card.opts} picked={now.picked} onPick={choose} homeOf={optHome} kana={!card.line && kana} voice={voice} />}
          {now.done && card.how !== 'say' ? <div className="qz-why" ref={why}>
            {card.how === 'read' ? <div className="dl-said"><Said p={card.p} kana="line" zh home={home!} /><AskIcon home={home!} /><KeepIcon note={phraseNote(card.id, 0, card.p)} /></div> : null}
            <p><Why text={card.why} home={home!} /></p>
          </div> : null}
        </>}
      </div>
      {list ? <Sheet title={words.list} onClose={() => setList(false)}><ol className="dl-grid">{cards.map((c, i) => { const ok = did[c.id]?.done ? good(c, did[c.id]) : was(c.id); return (
        <li key={c.id}><button type="button" aria-current={i === at ? 'true' : undefined} data-ok={ok} aria-label={`${words.place(i + 1, cards.length)}，${ok === undefined ? words.mark.none : ok ? words.mark.right : words.mark.wrong}`} onClick={() => show(i)}>{i + 1}{ok === undefined ? null : ok ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : <X size={13} strokeWidth={3} aria-hidden="true" />}</button></li>
      ); })}</ol></Sheet> : null}
    </Task>
  );
}

/** 看着做的题，看的那张卡。「🍎🍎🍎（用「つ」数）」：图放大，括号里的写小一点 */
function Show({ card }: { card: Card }) {
  const m = card.show.match(/^([^（）]{1,24})（(.+)）$/);
  return <div className="card dl-show" lang={card.how === 'read' ? 'ja' : undefined} data-long={card.show.length > (card.how === 'say' ? 6 : 16) || undefined}><span>{m ? <><span className="dl-pic">{m[1]}</span><small>{m[2]}</small></> : card.how === 'say' ? <Zh>{card.show}</Zh> : card.show}</span></div>;
}

/** 看着做的题没有那排工具，问文桑放在句子右边 */
const AskIcon = ({ home }: { home: Home }) => { const look = useLook(); return <IconBtn className="dl-ask" label={lines.tools.ask} onClick={() => look.ask(home)}><span className="cmp-ic"><MessageCircleQuestion size={20} /><i>AI</i></span></IconBtn>; };

/** 自己说：录不录、听不听示范、看不看，都行。说出来没有，自己点了才记 */
function Say({ card, home, now, speed, onOpen, onJudge }: { card: Card; home: Home; now: Did; speed: number; onOpen(): void; onJudge(ok: boolean): void }) {
  return (
    <section className="card dl-say">
      <Compare model={card.p.recording} rate={speed} label={practice.compare.model}><ToolBtn icon={now.ja ? EyeOff : Eye} onClick={onOpen}>{now.ja ? practice.sound.shut : practice.sound.open}</ToolBtn></Compare>
      {now.ja ? <div className="dl-open">
        <div className="dl-said"><Said p={card.p} kana="line" zh home={home} /><AskIcon home={home} /><KeepIcon note={phraseNote(card.id, 0, card.p)} /></div>
        {card.not.length ? <p>{words.notThis}<span lang="ja">{card.not.join(' ／ ')}</span></p> : null}
        <p><Why text={card.why} home={home} /></p>
      </div> : null}
      <div className="cmp-row dl-judge">{([true, false] as const).map((ok) => <button key={String(ok)} type="button" className="cmp-btn" aria-pressed={now.done && now.ok === ok} onClick={() => onJudge(ok)}>{ok ? words.didSay : words.notYet}</button>)}</div>
    </section>
  );
}

/** 最后一题后面：没答对的、跳过的、答对的各列一列，点了回到那一题 */
function Over({ cards, did, voice, kana, show }: { cards: Card[]; did: Record<string, Did>; voice: ReturnType<typeof useVoice>; kana: boolean; show(i: number): void }) {
  const kept = useKept(), rows = cards.map((c, i) => ({ c, i, d: did[c.id] })), noteOf = (c: Card) => phraseNote(c.id, 0, c.p);
  const done = rows.filter((r) => r.d?.done), missed = done.filter((r) => !good(r.c, r.d)), solved = done.filter((r) => good(r.c, r.d)),
    // 跳过的可能有一两百题，不全列
    skipped = rows.filter((r) => !r.d?.done).slice(0, 30), left = missed.filter((r) => !kept(noteOf(r.c).id));
  const keepAll = () => { const first = !getLearn().book.length; left.forEach((r) => toggleNote(noteOf(r.c))); if (first) toast(common.keptFirst); };
  const list = (name: string, xs: typeof rows) => (xs.length ? <section className="dl-part"><h2 className="qz-h">{name}</h2><ul className="qz-list">{xs.map(({ c, i }) => (
    <li key={c.id} className="qz-item">
      {c.p.recording ? <MiniPlay state={voice.stateOf(c.id)} label={common.hear(c.p.ja)} onPlay={() => void voice.play(c.p.recording!, c.id)} /> : null}
      <button type="button" className="qz-tx" onClick={() => show(i)}><Said p={c.p} kana={c.line ? 'line' : kana} zh>{c.right && xs === missed ? <span className="qz-ans">{words.correct}<b><Choice text={c.right.text} ruby={c.right.ruby} kana={kana} /></b></span> : null}</Said></button>
      <KeepIcon note={noteOf(c)} />
    </li>
  ))}</ul></section> : null);
  return <><h1 className="h2">{words.end}</h1>{list(words.missed, missed)}{left.length > 1 ? <Btn kind="soft" small className="dl-keep" onClick={keepAll}>{words.keepAll(left.length)}</Btn> : null}{list(words.solved, solved)}{list(words.skipped, skipped)}</>;
}
