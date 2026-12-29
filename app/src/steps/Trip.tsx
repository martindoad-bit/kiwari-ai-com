/**
 * 走一趟：一句一句来，有头有尾。练一练、练说、试 5 句、寺子屋的题都是它，只是卡不一样（cards.ts）。
 * 对了自己往下走：放一遍怎么答，停一口气，下一句。这时候碰一下屏幕就停住，慢慢看。没对的停下来，带着字慢放一遍，他点了才走。
 * 头一次按「没听懂」不揭开：对方换个最容易的说法（没有别的说法的，慢放一遍），再选一次；还不懂、选错了，才揭开，两句都列着。记的是头一回：没懂就是没懂。
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, MessageCircle, Mic, Volume2, X } from 'lucide-react';
import { preload, rateNow } from '../audio';
import { UNITS } from '../content';
import { common, phrases, practice as words, review } from '../copy';
import { KeepIcon, phraseNote } from '../pages/ca-kit';
import { work } from '../pages/packs';
import { answer } from '../review';
import { spotOf } from '../review/cards';
import { keep, update, useLearn } from '../store';
import { useSpend } from '../time';
import type { Phrase } from '../types';
import { Btn, Ja, Pix, Task, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { lazySheet } from '../ui/lazy';
import { useSettle } from '../ui/settle';
import { clipArt, ScenePic } from '../world';
import { plain } from '../world/cast';
import { thing } from '../world/things';
import { PaceBtn, Wave, Yes } from './Bits';
import type { Card } from './cards';
import { useEar } from './ear';
import type { Left, Pile } from './End';
import type { QuizOpt } from './kinds';
import { cx } from './practice';
import { useSee } from './see';
import { BACK, bringBack } from './walk';
import './trip.css';

const Record = lazySheet(work, 'Record');
const { names } = common;
/** 答的那一下，看得见对错再翻过来；怎么答放完，隔多久下一句；没有录音可放的，多留一会儿（毫秒） */
const FLASH = 480, MISS = 950, REST = 2000, READ = 3400;
/** 开口的那三秒。长的句子多留一点 */
export const secsFor = (p: Phrase) => Math.min(6, 3 + Math.max(0, [...p.kana || p.ja].length - 12) * 0.12);

/** 答了一句，记进复习。练一练、练说、口语的「听后回答」都从这里记 */
export function noted(key: string, a: Omit<Parameters<typeof answer>[2], 'pace'>) { update((l) => answer(l, key, { ...a, pace: l.prefs.pace }, Date.now())); keep(); }

const kin = (c: Card) => c.kin ?? c.id;
export interface Result {
  right: number; all: number;
  /** 没答上来的，一句一张，照先后。同一问换了两种说法都没答上来的，是两句 */
  missed: Card[];
  /** 一句都没错：上面写什么。有错的是 null */
  title: string | null;
}
interface Props {
  unit: string; cards: Card[];
  /** 没过的，换个说法再来；不写就不回来。used：这一组里它放过的、后面排着的 */
  again?(c: Card, used: Card[]): Card;
  onAnswer(c: Card, ok: boolean): void;
  /** 试：平常速度，每句只能再听一遍，选一个才往下走 */
  strict?: boolean;
  onClose(): void;
  children(r: Result): { body: ReactNode; foot: ReactNode };
}
export function Walk({ unit, cards, again, onAnswer, strict, onClose, children }: Props) {
  const [list, setList] = useState(cards), [at, setAt] = useState(0), [log, setLog] = useState<{ c: Card; ok: boolean; soft?: boolean }[]>([]), card = list[at] as Card | undefined;
  // 练一练、试 5 句、寺子屋的题都从这里报练习时间，那几页自己不再挂
  useSpend(cards[0]?.how === 'say' ? 'say' : 'quiz');
  // 后面两句先读好，点了当场出声
  useEffect(() => { preload(list.slice(at, at + 3).flatMap((c) => [c.them?.recording, c.p.recording, c.soft?.recording, c.reply?.recording].filter((x): x is string => !!x))); }, [list, at]);
  const done = (ok: boolean, soft?: boolean) => {
    const c = card!, now = [...log, { c, ok, soft }]; setLog(now); onAnswer(c, ok);
    if (ok || !again || now.filter((x) => kin(x.c) === kin(c) && !x.ok).length > BACK) return;
    const used = [...now.flatMap((x) => (x.soft && x.c.soft ? [x.c, { ...x.c, v: x.c.soft.v }] : [x.c])), ...list.slice(at + 1)].filter((x) => kin(x) === kin(c)), last = new Map(now.map((x) => [kin(x.c), x.ok]));
    // 后面本来就排着它的，也换成跟这一张同一种考法：刚才没听出来在问什么，别接着问他该怎么答
    setList((xs) => { const j = xs.findIndex((x, i) => i > at && kin(x) === kin(c)), ys = j < 0 || c.how !== 'ear' ? xs : xs.map((x, i) => (i === j ? again(c, used.filter((y) => y !== x)) : x)); return bringBack(ys, at, () => again(c, used), kin, (id) => last.get(id) === true); });
  };
  const step = { unit, last: at === list.length - 1, onDone: done, onNext: () => setAt(at + 1) };
  if (card) return (
    <Task title={thing(unit).name} closeIcon="back" onClose={onClose} right={strict ? undefined : <PaceBtn />} foot={<div id="wk-foot" />}>
      <Path n={list.length} at={at} grave={plain(unit)} />
      {card.how === 'say' ? <Speak key={at} card={card} {...step} /> : <Hear key={at} card={card} strict={strict} {...step} />}
    </Task>
  );
  const missed = [...new Map(log.filter((x) => !x.ok).map(({ c }) => [`${c.how} ${c.p.ja}`, c])).values()];
  const end = children({ right: log.filter((x) => x.ok).length, all: log.length, missed, title: missed.length ? null : allRight(new Set(cards.map((c) => c.how))) });
  return <Task title={thing(unit).name} closeIcon="back" onClose={onClose} foot={end.foot}>{end.body}</Task>;
}
const allRight = (hows: Set<Card['how']>): string => (hows.size > 1 || hows.has('read') ? review.allRight.read : hows.has('say') ? review.allRight.say : review.allRight.ear);

/** 走到哪了：一条石子路，小人在走。看病、出事的不放小人。口语、听力题也用它 */
export function Path({ n, at, grave, hold, label = words.aria.path }: { n: number; at: number; grave: boolean; /** 小人先不画，地方留着：网慢的时候让录音先到 */ hold?: boolean; /** 读屏：第几句。听力题写第几题 */ label?: (n: number) => string }) {
  return (
    <div className={cx('wk-path', grave && 'grave')} role="img" aria-label={label(at + 1)}>
      {Array.from({ length: n }, (_, i) => <i key={i} className={cx(i < at && 'past', i === at && 'here')} />)}
      {grave || hold ? null : <span style={{ left: `${((at + 0.5) / n) * 100}%` }}><Pix key={at} name="huahua" size={38} /></span>}
    </div>
  );
}
/**
 * 在哪儿：画，下面写着场合。写了场合的，画要跟它对得上，规矩跟播放页一样：这一段（at）自己有画才放画，没有的放这件事的小图，不拿那件事、那个地方的画顶（邻居在浇花，不放夜里的居酒屋）；画读不到也换小图，再读不到就只有字。
 * 没写场合的，是这件事的画。name：哪个地方的哪件事，写在场合上面。hold：图先不取，地方留着
 */
export function Where({ unit, place, at, name, hold }: { unit: string; place?: string; at?: string; name?: string; hold?: boolean }) {
  const [bad, setBad] = useState(0), art = !place || !!(at && clipArt({ id: at })), big = art && !(place && bad), pic = <ScenePic scene={UNITS[unit].scene} unit={unit} clip={at} />;
  return (
    <div className={cx('wk-where', !!place && 'told', !big && 'mini')} onErrorCapture={() => setBad(bad + 1)}>
      {big ? hold ? <span className="sp" aria-hidden="true" /> : pic : bad > Number(art) ? null : hold ? <span className="wk-spot" aria-hidden="true" /> : <Pix name={thing(unit).icon} size={46} className="wk-spot" />}
      {place ? <p>{name ? <b>{name}</b> : null}<Zh>{place}</Zh></p> : null}
    </div>
  );
}
/** 底下的按钮：外框是 Task 的，每一句自己往里放 */
export function Foot({ children }: { children: ReactNode }) {
  const [el, set] = useState<HTMLElement | null>(null); useLayoutEffect(() => set(document.getElementById('wk-foot')), []);
  return el ? createPortal(children, el) : null;
}
/** 日文一行，标不标读音照设置；寺子屋的题，读音整句写在上面 */
export const Text = ({ card, p, zh = true }: { card?: Card; p: Phrase; zh?: boolean }) => { const { kana } = useLearn().prefs; return <><Ja p={p} kana={card?.line ? 'line' : kana} />{zh ? <span className="zh"><Zh>{p.zh}</Zh></span> : null}</>; };
/** 收藏哪一句：编号跟「对方会怎么说」「你要怎么说」里的是同一个 */
const noteOf = (c: Card) => (c.id.startsWith('q:') ? phraseNote(c.id.slice(2), c.v!, c.p) : phraseNote(spotOf(c.id).clip, spotOf(c.id).line, c.p));

interface Step { card: Card; unit: string; last: boolean; /** soft：没听懂，正要换个说法再问他一次 */ onDone(ok: boolean, soft?: boolean): void; onNext(): void }

/** 听一句（或者看一句），选一个 */
function Hear({ card, unit, last, strict, onDone, onNext }: Step & { strict?: boolean }) {
  const ear = useEar(), [picked, setPicked] = useState<number | null>(null), [open, setOpen] = useState(false), [left, setLeft] = useState(strict ? 1 : Infinity), [auto, setAuto] = useState(0), [hold, setHold] = useState(false), [soft, setSoft] = useState(false), [ready, setReady] = useState(!strict || card.how !== 'ear'), alive = useRef(true), held = useRef(false);
  const box = useSee<HTMLDivElement>(open), settle = useSettle(`${picked === null}/${soft}/${ready}`), { p, opts, how } = card, right = opts.findIndex((o) => o.right), ok = picked === right, plainly = { plain: strict };
  /** 换过来的那句。没有别的说法的，还是原来那句，慢一点 */
  const other = soft ? card.soft : undefined, now = other ?? p, voice = other ? 'soft' : 'them', listen = () => ear.play(voice, now, { ...plainly, slow: soft && !other });
  // 试：放完了选项才出来，不然光看字就选得出。放不出来、他自己按停的，也出来
  useEffect(() => { let on = true; alive.current = true; if (how === 'ear') void ear.play('them', p, { ...plainly, quiet: true }).then(() => { if (on) setReady(true); }); return () => { on = false; alive.current = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** -1 是没听清 */
  const choose = (i: number) => {
    if (picked !== null || !ready || i >= opts.length) return;
    if (i < 0 && !soft && how === 'ear') { setSoft(true); onDone(false, true); void ear.play(card.soft ? 'soft' : 'them', card.soft ?? p, { slow: !card.soft }); return; }
    ear.stop(); setPicked(i); if (!soft) onDone(i === right);
  };
  useEffect(() => { if (picked === null) return; const t = setTimeout(() => setOpen(true), ok ? FLASH : picked < 0 ? 0 : MISS); return () => clearTimeout(t); }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    // 没对、头一遍没听懂的：字出来了，带着字把头一句慢放一遍，停在这儿
    if (!ok || soft) { void ear.play('them', p, { ...plainly, slow: how === 'ear', quiet: true }); return; }
    const say = how === 'read' ? p : card.reply?.recording ? card.reply : null;
    if (!say) { setAuto(READ); return; }
    void ear.play(how === 'read' ? 'them' : 'me', say, { ...plainly, quiet: true }).then((x) => { if (x && alive.current && !held.current) setAuto(REST); });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // 切到别的 App 去了，就别自己往下走
  useEffect(() => { if (!auto || hold) return; const t = setTimeout(() => (document.hidden ? setHold(true) : onNext()), auto); return () => clearTimeout(t); }, [auto, hold]); // eslint-disable-line react-hooks/exhaustive-deps
  const stay = () => { if (open && ok && !soft) { held.current = true; setHold(true); } };
  const again = () => { if (left <= 0) return; if (!open && ear.on(voice)) { ear.stop(); return; } setLeft(left - (open ? 0 : 1)); void listen(); };
  useKeys({ ' ': how === 'ear' || open ? again : null, 1: () => choose(0), 2: () => choose(1), 3: () => choose(2), 0: !strict && (() => choose(-1)) });
  // 试 5 句的听力题，三个都是日文：不说一声，不知道是选「他说了哪句」还是「你怎么答」
  const stem = card.kind === 'yes' && card.q ? phrases.soHow(card.q) : card.q ?? (card.kind === 'intent' ? phrases.saying : !card.kind && card.reply ? phrases.replies : undefined);
  const canKeep = open && !strict && !card.line;
  /** 对方的一句。揭开的时候，换过说法的两句都在，先放的在上 */
  const them = (k: string, x: Phrase, hear: () => void, end: boolean) => (
    <div key={k} className={cx('wk-them', ear.on(k) && 'on')}>
      <button type="button" className="wk-say" aria-label={common.replay} disabled={!open && left <= 0} onClick={hear}>
        <span className="wk-horn" aria-hidden="true"><Volume2 size={24} /></span>
        <span className="wk-tx">{x === card.soft ? <small className="wk-soft">{names.other}</small> : soft && !other && !open ? <small className="wk-soft">{names.slower}</small> : null}{open ? <Text card={card} p={x} /> : <Wave ja={x.ja} on={ear.on(k)} />}</span>
      </button>
      {canKeep ? <KeepIcon note={x === card.soft ? phraseNote(card.id.slice(2), card.soft.v, x) : noteOf(card)} /> : null}
      {open && end && card.yes ? <Yes means={card.yes} /> : null}
    </div>
  );
  return (
    // 「没听懂」原地变成「下一句」、自己走到下一题：换了以后 0.4 秒不接点按
    <div className={cx('wk', open && 'open')} {...settle} onPointerDown={stay}>
      <Where unit={unit} place={card.place} at={card.at} />
      <div className="wk-in" ref={box}>
      {how === 'read' && !open ? <p className="wk-show" lang="ja">{card.show}</p> : (
        open && other ? [them('them', p, () => void ear.play('them', p), false), them('soft', other, () => void ear.play('soft', other), true)] : them(voice, now, again, true)
      )}
      {open ? <Told card={card} picked={picked!} ok={ok} ear={ear} strict={strict} /> : <>
        {stem ? <p className="wk-q"><Zh>{stem}</Zh></p> : null}
        <div className={cx('wk-opts', opts.length === 2 && 'two', !ready && 'wait')} role="group" aria-label={stem ?? words.aria.opts}>{opts.map((o, i) => {
          const mark = picked === null ? undefined : o.right ? 'right' : i === picked ? 'wrong' : 'rest';
          return <button key={i} type="button" className="btn secondary wk-opt" data-mark={mark} disabled={picked !== null || !ready} onClick={() => choose(i)}><Opt o={o} />{mark === 'right' ? <Check size={22} aria-label={words.aria.right} /> : mark === 'wrong' ? <X size={22} aria-label={words.aria.wrong} /> : null}</button>;
        })}</div>
      </>}
      </div>
      <Foot>{picked === null ? (strict ? <Btn wide disabled={left <= 0} onClick={again}>{common.replay}</Btn> : <Btn wide onClick={() => choose(-1)}>{how === 'read' ? words.unknown : words.missed}</Btn>)
        : <button type="button" data-main className={cx('btn primary wide wk-next', !!auto && !hold && 'going')} style={{ '--ms': `${auto}ms` } as object} onClick={onNext}><span>{last ? words.last : words.next}</span></button>}</Foot>
    </div>
  );
}
const Opt = ({ o }: { o: QuizOpt }) => { const { kana } = useLearn().prefs; return <span>{o.ja ? <Ja p={{ ja: o.text, ruby: o.ruby }} kana={kana} /> : <Zh>{o.text}</Zh>}</span>; };

/** 答完以后：他在说什么，怎么答；没对的多一句为什么 */
function Told({ card, picked, ok, ear, strict }: { card: Card; picked: number; ok: boolean; ear: ReturnType<typeof useEar>; strict?: boolean }) {
  const right = card.opts.find((o) => o.right)!, wrong = !ok && picked >= 0 ? card.opts[picked] : null, { reply, kind } = card;
  return (
    <div className="wk-told">
      {/* 「你不要袋子」跟下面的「いえ」连着才看得懂；「怎么答」下面就是那一句，不用再写 */}
      {card.q && !(reply && kind === 'reply') ? <p className="wk-q"><Zh>{card.q}</Zh></p> : null}
      <div className="wk-marks">
        {wrong ? <p className="wrong"><X size={20} aria-label={words.aria.wrong} /><span><Opt o={wrong} />{wrong.zh ? <small><Zh>{wrong.zh}</Zh></small> : null}</span></p> : null}
        {/* 选的就是怎么答的，下面那句就是它，不再写一遍；选意思的，上面的中文就是它 */}
        {reply && right.ja && kind !== 'yes' ? null : right.text === card.p.zh ? null : <p className="right"><Check size={20} aria-label={words.aria.right} /><Opt o={right} /></p>}
      </div>
      {reply ? <Mine p={reply} on={ear.on('me')} onPlay={ear.can(reply) ? () => void ear.play('me', reply, { plain: strict }) : undefined} /> : null}
      {!ok && card.why ? <p className="wk-why"><Zh>{card.why}</Zh></p> : null}
    </div>
  );
}
/** 你说的那一句，在右边 */
export const Mine = ({ p, on, onPlay, card }: { p: Phrase; on: boolean; onPlay?: () => void; card?: Card }) => (
  <button type="button" className={cx('wk-me', on && 'on')} disabled={!onPlay} onClick={onPlay}>{onPlay ? <span className="wk-horn" aria-hidden="true"><Volume2 size={22} /></span> : null}<span className="wk-tx"><Text card={card} p={p} /></span></button>
);

/** 自己说一句：对方先开口（有的话；没有录音、手机又念不出来的，把字写出来）→ 他说完了，中文才出来，三秒的圈 → 圈走完停在那儿，「听听怎么说」亮起来，等他点 → 放示范 → 说出来了没有。想录就录一遍对着听 */
function Speak({ card, unit, onDone, onNext }: Step) {
  const ear = useEar(), { them, p } = card, mute = !!them && !ear.can(them), [phase, setPhase] = useState<'them' | 'me' | 'due' | 'model'>(them && !mute ? 'them' : 'me'), [round, setRound] = useState(0), [rec, setRec] = useState(false), alive = useRef(true), turn = useRef(0), secs = secsFor(p), open = phase === 'model', box = useSee<HTMLDivElement>(open), settle = useSettle(open), due = phase === 'due';
  // 放完了，或者浏览器不让自己放：都轮到他。只认最后点的那一下
  const ask = (quiet?: boolean) => { const n = ++turn.current; setPhase('them'); void ear.play('them', them!, { quiet }).then(() => { if (alive.current && n === turn.current) { setPhase('me'); setRound((k) => k + 1); } }); };
  useEffect(() => { alive.current = true; if (them && !mute) ask(true); return () => { alive.current = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const model = () => { turn.current++; setPhase('model'); void ear.play('me', p, { quiet: true }); };
  useEffect(() => { if (phase !== 'me') return; const t = setTimeout(() => setPhase('due'), secs * 1000); return () => clearTimeout(t); }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const judge = (ok: boolean) => { ear.stop(); onDone(ok); onNext(); }, hear = () => (open ? void ear.play('them', them!) : ask());
  useKeys({ ' ': open ? () => void ear.play('me', p) : them && !mute ? () => ask() : null, 1: open && (() => judge(false)), 2: open && (() => judge(true)) });
  return (
    <div className="wk say" {...settle}>
      <Where unit={unit} place={card.place} at={card.at} />
      <div className="wk-in" ref={box}>
      {them ? <div className={cx('wk-them', ear.on('them') && 'on')}><button type="button" className={cx('wk-say', mute && 'mute')} aria-label={mute ? undefined : common.replay} disabled={mute} onClick={hear}>{mute ? null : <span className="wk-horn" aria-hidden="true"><Volume2 size={24} /></span>}<span className="wk-tx">{open || mute ? <Text card={card} p={them} zh={open} /> : <Wave ja={them.ja} on={ear.on('them')} />}</span></button></div> : null}
      {open ? <>
        <Mine p={p} card={card} on={ear.on('me')} onPlay={() => void ear.play('me', p)} />{card.why ? <p className="wk-why"><Zh>{card.why}</Zh></p> : null}
        {rec ? <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><Record line={{ ...p, recording: p.recording!, speaker: '', isMe: true }} no={0} rate={rateNow()} onClose={() => setRec(false)} /></div> : p.recording ? <button type="button" className="wk-more" onClick={() => { ear.stop(); setRec(true); }}><Mic size={18} aria-hidden="true" />{names.record}</button> : null}
      </> : (
        <div className={cx('wk-turn', phase)}>
          {phase === 'me' || due ? <i key={round} className="push" style={{ '--ms': `${secs * 1000}ms` } as object} aria-hidden="true" /> : null}
          <span className="wk-ring" aria-hidden="true">{plain(unit) ? <MessageCircle size={32} /> : <Pix name="huahua-speak" size={54} />}</span>
          <p><small>{words.you}</small>{card.show ?? <Zh>{p.zh}</Zh>}</p>
        </div>
      )}
      </div>
      <Foot>{open ? <div className="pair"><Btn onClick={() => judge(false)}>{names.unsaid}</Btn><Btn onClick={() => judge(true)}>{names.saidIt}</Btn></div> : <Btn wide kind={due ? 'primary' : 'secondary'} data-main={due || undefined} onClick={model}>{words.model}</Btn>}</Foot>
    </div>
  );
}

/** 练完要列的：以前没答上来、今天答上来了的那几句（better），再是没答上来的 */
export function pilesOf({ missed }: Pick<Result, 'missed'>, better: Card[] = []): Pile[] {
  const row = (c: Card): Left => ({ p: c.p, ...(c.how === 'say' ? { me: true } : {}), ...(c.yes ? { yes: c.yes } : {}), ...(/^[qm]:/.test(c.id) ? { note: noteOf(c) } : {}) }), some = (xs: Card[], how: Card['how']) => xs.filter((c) => c.how === how).map(row);
  return [{ title: review.better.ear, xs: some(better, 'ear') }, { title: review.better.say, xs: some(better, 'say') }, { title: review.weak.ear, xs: some(missed, 'ear') }, { title: words.shaky, xs: some(missed, 'read') }, { title: review.weak.say, xs: some(missed, 'say') }];
}
/** 没什么可列的：一张小画 */
export const Fine = ({ unit, few }: { unit: string; /** 上下还有别的，画让一让 */ few?: boolean }) => <div className={cx('wk-rest', few && 'few', !plain(unit) && 'bread')} aria-hidden="true">{plain(unit) ? <ScenePic scene={UNITS[unit].scene} /> : null}</div>;
