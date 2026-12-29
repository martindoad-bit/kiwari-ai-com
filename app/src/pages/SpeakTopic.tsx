/**
 * 聊一个话题 /speak/topic：选一个 → 对方问一句、他答一句，几句看话题；示范里绿的词点了换成自己的，别的说法也能挑来用 → 最后把刚才几句连起来说两遍，第二遍的时间短一点（4/3/2 练法：同一段话，一遍比一遍短，说着说着就顺了）。
 * 不听他说了什么，也不判。聊到一半走了，回来从那一个问题接着；换过的词一直记着，下回还是他自己的说法。
 * 不方便出声的，在心里说：什么都不自己响，不出录音，也不算说过。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Lightbulb, Mic, Volume2 } from 'lucide-react';
import { readyToSay, useRecorder, type Recorder } from '../audio';
import { getTopics, type Saying, type Topic } from '../course';
import { common, practice, quiz, reply, review, speak, talk, title as titles, topic as words } from '../copy';
import { dayNo } from '../engine/day';
import { deck } from '../play/deck';
import { isQuiet, QuietBtn, useQuiet } from '../quiz';
import { saidTopic } from '../review/words';
import { back, go, up, usePath } from '../router';
import { PaceBtn } from '../steps/Bits';
import { cx } from '../steps/practice';
import { stepFor } from '../steps/reply';
import { Foot, Path, secsFor } from '../steps/Trip';
import { getLearn, useLearn } from '../store';
import { getBase, updateBase, useBase } from '../store/base';
import { useSpend } from '../time';
import { Btn, Failed, IconBtn, Ja, Loading, Pix, Task, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Settle } from '../ui/settle';
import { Missing } from './ca-kit';
import { keepTopic, topicsLeft, type Talked } from './SpeakHalf';
import { clock, cutAt, dayOf, mineOf, nextTopic, secsOf, spoke, swapIn, wholeOf, type Pick1, type Picks } from './SpeakKit';
import { bring } from './SpeakNext';
import Compare from './SpeakRecord';
import { AskFoot, Block, MyTurn, RecordRow, see, Them, useExchange, useVoice } from './SpeakTurn';

const { names } = common, HOME = '/speak/topic';
const today = () => dayNo(Date.now());
/** 几句连着放，中间空一下（毫秒） */
const GAP = 350;

export default function TopicPage() {
  const id = new URLSearchParams(usePath().split('?')[1] ?? '').get('t'), [xs, setXs] = useState<Topic[] | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0), close = () => (id ? up(HOME) : back('/speak'));
  useEffect(() => { let on = true; getTopics().then((ys) => { if (on) setXs(ys); }, () => { if (on) setBad(true); }); return () => { on = false; }; }, [n]);
  if (!xs) return <Task title={names.topic} closeIcon="back" onClose={close}>{bad ? <Failed text={navigator.onLine ? undefined : speak.off} retry={() => { setBad(false); setN(n + 1); }} /> : <Loading />}</Task>;
  if (!id) return <Choose xs={xs} close={close} />;
  const t = xs.find((x) => x.id === id); return t ? <Talk key={id} t={t} close={close} /> : <Missing what={speak.none} to={HOME} label={words.pick} />;
}

/** 名字下面的小字：几个问题。聊到一半的，还剩几个；问题都答完了的，剩下「连起来说一遍」 */
export const restOf = (t: Topic, at = 0): string => { const n = t.turns.length; return !at ? words.count(n) : at < n ? titles.at(words.count(n), quiz.left(n - at)) : words.whole.title; };

/* ---------- 选一个 ---------- */
/** 最上面一张是接下来聊的：聊到一半的，或者还没聊过的。下面三十个，由易到难，聊过的打勾，写着哪天 */
function Choose({ xs, close }: { xs: Topic[]; close(): void }) {
  const { topics: said } = useBase(), [left] = useState(topicsLeft), at = (t: Topic) => left[t.id]?.at ?? 0;
  const [top] = useState(() => nextTopic(xs, getBase().topics, Object.fromEntries(xs.flatMap((t) => (at(t) ? [[t.id, left[t.id].day]] : []))), stepFor(getLearn())));
  // iPhone 只让点过一次的页面自己开口念：进去第一句可能要靠手机念，点的时候先叫醒它
  const open = (t: Topic) => { readyToSay(); go(`${HOME}?t=${t.id}`); };
  return (
    <Task title={names.topic} closeIcon="back" onClose={close}>
      <h1 className="bt-h1">{words.pick}</h1>
      {top ? <button type="button" className="box sk-next" data-main onClick={() => open(top)}><Pix name="friend" size={64} /><span><b><Zh>{top.title}</Zh></b><small><Zh>{restOf(top, at(top))}</Zh></small></span><span className="btn primary">{at(top) ? review.next : talk.start}</span></button> : null}
      <div className="box">{xs.map((t) => { const day = said[t.id], on = at(t) > 0; return (
        <button key={t.id} type="button" className={cx('li sk-topic', day !== undefined && 'past')} onClick={() => open(t)}>
          <span className="grow"><b><Zh>{t.title}</Zh></b><small><Zh>{restOf(t, at(t))}</Zh></small></span>
          {day === undefined ? null : <span className="n"><Check size={17} strokeWidth={3} aria-hidden="true" />{words.said(dayOf(day, today()))}</span>}
          <ChevronRight size={20} aria-hidden="true" data-on={on || undefined} />
        </button>
      ); })}</div>
    </Task>
  );
}

/* ---------- 聊 ---------- */
function Talk({ t, close }: { t: Topic; close(): void }) {
  const n = t.turns.length, [quiet] = useQuiet(), [box, setBox] = useState<Talked>(() => { const x = topicsLeft()[t.id]; return x ? { ...x, at: Math.min(n, x.at) } : { at: 0, picks: {}, day: today() }; }), { at, picks } = box;
  useSpend(quiet ? 'quiz' : 'say');
  // 对话还放着的，停下：声音底下没法开口
  useEffect(() => { deck.pause(); }, []);
  useEffect(() => { bring([...t.turns.slice(at, at + 2).flatMap((x) => [x.them, x.me, ...x.alt]), ...(at + 2 >= n ? t.whole : [])].flatMap((p) => p.recording ?? [])); }, [t, at, n]);
  const put = (x: Partial<Talked>) => { const next = { ...box, ...x, day: today() }; setBox(next); keepTopic(t.id, next); };
  /** 走完了：下回从头聊，换过的词还留着。这一屏还停在这儿，所以不动 box */
  const done = (loud: boolean) => { keepTopic(t.id, { at: 0, picks, day: today() }); if (loud) updateBase((b) => saidTopic(b, t.id, Date.now())); };
  return (
    <div style={{ display: 'contents' }} onClickCapture={readyToSay}>
      <Task title={t.title} closeIcon="back" onClose={close} right={<PaceBtn />} foot={<div id="wk-foot" />}>
        <Path n={n + 1} at={at} grave={false} />
        {at < n ? <Ask key={at} t={t} i={at} picks={picks} onPick={(p) => put({ picks: { ...picks, [at]: p } })} onNext={() => put({ at: at + 1 })} /> : <Whole t={t} picks={picks} onSaid={done} close={close} />}
      </Task>
    </div>
  );
}

/** 前面聊过的一来一回：小一点，往上翻得着 */
function Past({ them, me }: { them: Saying; me: Saying }) {
  const { kana } = useLearn().prefs;
  return <div className="sk-past"><p><Ja p={them} kana={kana} /></p><p className="me"><Ja p={me} kana={kana} /></p></div>;
}

/** 对方问一句，他答一句。答完了挑一个自己的说法，再到下一个问题 */
function Ask({ t, i, picks, onPick, onNext }: { t: Topic; i: number; picks: Picks; onPick(p: Pick1): void; onNext(): void }) {
  const { them, tip, me, alt } = t.turns[i], pick = picks[i] ?? {}, mine = mineOf(t, i, pick), [quiet, turn] = useQuiet(), more = i + 1 < t.turns.length, box = useRef<HTMLDivElement>(null);
  // 多给一口气：说的是自己的事，要先想想是哪样
  const x = useExchange({ them, p: mine, k: pick.alt === undefined ? 'me' : `alt${pick.alt}`, look: 0.6, secs: secsFor(mine) + 1.5 }), { ear, open } = x, { play } = useVoice(), s = swapIn(t, i), base = pick.swap === undefined ? me : mineOf(t, i, { swap: pick.swap });
  // 前面聊过的在上头，眼前这一句露全
  useEffect(() => { if (i) see(box.current, 'end'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (p: Pick1, k: string) => { onPick(p); void play(k, mineOf(t, i, p)); };
  useKeys({ ' ': open ? () => void play('me', mine) : x.again, 0: !open && !x.told && x.lost, 9: !open && !x.hinted && x.hint, Enter: !open && x.model });
  return (
    <div className={cx('wk say sk', open && 'open')} {...x.settle}>
      {t.turns.slice(0, i).map((y, k) => <Past key={k} them={y.them} me={mineOf(t, k, picks[k])} />)}
      <div className="wk-in" ref={box}>
        <div className="sk-face"><Pix name="friend" size={56} /><Them x={x} them={them} who={open ? undefined : words.them} /></div>
        {x.mute ? <Mute /> : null}
        {open ? <>
          <Block title={speak.sample} first><div className="box" role="radiogroup" aria-label={speak.sample}>
            <Line p={base} cut={s ? cutAt(me, s.from) : null} to={pick.swap === undefined ? undefined : s?.to[pick.swap]} opts={s?.to} on={ear.on('me')} can={ear.can(base)} chosen={pick.alt === undefined} onPlay={() => choose({ swap: pick.swap }, 'me')} onSwap={(k) => { const to = k === null ? {} : { swap: k }; if (quiet) onPick(to); else choose(to, 'me'); }} />
          </div>{s ? <p className="sk-tip"><Zh>{words.swap}</Zh></p> : null}</Block>
          {alt.length ? <Block title={names.other}><div className="box" role="radiogroup" aria-label={names.other}>{alt.map((p, k) => <Line key={k} p={p} on={ear.on(`alt${k}`)} can={ear.can(p)} chosen={pick.alt === k} onPlay={() => choose({ ...pick, alt: k }, `alt${k}`)} />)}</div></Block> : null}
          <RecordRow ear={ear} k={pick.alt === undefined ? 'me' : `alt${pick.alt}`} p={mine} />
        </> : <><MyTurn x={x} hint={tip} /><QuietBtn on={quiet} turn={turn} /></>}
      </div>
      <Foot>{open ? <Btn wide kind="primary" data-main onClick={() => { ear.stop(); onNext(); }}>{more ? words.next : words.whole.title}</Btn> : <AskFoot x={x} />}</Foot>
    </div>
  );
}
/** 手机里没有日语语音、录音也还没有：说一声怎么才有。一个话题里只说头一回 */
let told = '';
function Mute() { const at = usePath(), [mine] = useState(() => told !== at); useEffect(() => { told = at; }, [at]); return mine ? <p className="sk-mute" role="status"><Zh>{common.sound.none}</Zh></p> : null; }

/** 他能说的一句：点了放一遍，这一轮就用它。绿的词点开，底下几个，点了就换进去、念一遍 */
function Line({ p, cut, to, opts, on, can, chosen, onPlay, onSwap }: { p: Saying; /** 能换的那个词，两头切开 */ cut?: [string, string, string] | null; /** 换成了哪个 */ to?: Saying; opts?: Saying[]; on: boolean; can: boolean; chosen: boolean; onPlay(): void; onSwap?(k: number | null): void }) {
  const { kana } = useLearn().prefs, [open, setOpen] = useState(false), bit = (ruby: string) => (ruby ? <Ja p={{ ja: ruby, ruby }} kana={kana} /> : null), word = to ? to.ruby ?? to.ja : cut?.[1] ?? '';
  return (
    <div className={cx('sk-line', on && 'on', chosen && 'mine')}>
      <button type="button" role="radio" aria-checked={chosen} aria-label={p.ja} className="sk-pickup" onClick={onPlay} />
      <span className="wk-horn" aria-hidden="true">{can ? <Volume2 size={22} /> : null}</span>
      <div>
        <p className="sk-ja" lang="ja">{cut && opts ? <>{bit(cut[0])}<button type="button" className="sk-word" aria-expanded={open} onClick={() => setOpen(!open)}>{bit(word)}</button>{bit(cut[2])}</> : <Ja p={p} kana={kana} />}</p>
        <Mean p={p} to={to} can={can} />
        {open && cut && opts ? <div className="sk-own" ref={(el) => el?.scrollIntoView({ block: 'nearest' })} role="group" aria-label={words.own}><small>{words.own}</small><div>
          <button type="button" aria-pressed={!to} onClick={() => onSwap?.(null)}>{bit(cut[1])}</button>
          {opts.map((x, k) => <button key={k} type="button" aria-pressed={to === x} onClick={() => onSwap?.(k)}>{bit(x.ruby ?? x.ja)}{x.zh === x.ja ? null : <small><Zh>{x.zh}</Zh></small>}</button>)}
        </div></div> : null}
      </div>
      {chosen ? <Check className="sk-tick" size={20} strokeWidth={3.2} aria-hidden="true" /> : null}
    </div>
  );
}
/** 一句的中文。换过词的，整句的中文对不上了，只写换进去的那个词 */
const Mean = ({ p, to, can }: { p: Saying; to?: Saying; can: boolean }) => <p className="zh">{to && !p.zh ? <>{to.ja === to.zh ? null : <span lang="ja">{to.ja}</span>}<Zh>{to.zh}</Zh></> : <Zh>{p.zh}</Zh>}{can && !p.recording ? <small>{common.sound.phone}</small> : null}</p>;

/* ---------- 连起来说 ---------- */
/**
 * 照着几个中文提示，把刚才几句连着说出来。说完了听示范；再说一遍，时间短一点。可以录下来对着听。
 * 时间到了不催，也不停：条走满了停在那儿，等他点「说完了」。
 */
function Whole({ t, picks, onSaid, close }: { t: Topic; picks: Picks; onSaid(loud: boolean): void; close(): void }) {
  const { ear, play } = useVoice(), rec = useRecorder(60), [quiet, flip] = useQuiet(), [step, setStep] = useState<'ready' | 'go' | 'told' | 'end'>('ready'), [pass, setPass] = useState(1), [peek, setPeek] = useState<ReadonlySet<number>>(new Set()), [all, setAll] = useState(false);
  const lines = useMemo(() => wholeOf(t, picks), [t, picks]), secs = secsOf(t.whole, pass), from = useRef(0), turn = useRef(0), was = useRef(rec.state), top = useRef<HTMLDivElement>(null), can = lines.every((x) => ear.can(x.p));
  useEffect(() => () => { turn.current++; ear.stop(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { top.current?.closest('.taskbody')?.scrollTo({ top: 0 }); }, [step]);
  /** 示范从头放到尾。中间点了别的，就停 */
  const playAll = async (): Promise<boolean> => {
    const me = ++turn.current; let ok = true; setAll(true);
    for (let i = 0; ok && i < lines.length; i++) { ok = (await play(`w${i}`, lines[i].p)) === 'done' && me === turn.current; if (ok) await new Promise((r) => setTimeout(r, GAP)); ok &&= me === turn.current; }
    if (me === turn.current) setAll(false); return ok;
  };
  const one = (key: string, p: Saying) => { turn.current++; setAll(false); if (ear.on(key)) ear.stop(); else void play(key, p); };
  const start = () => { turn.current++; setAll(false); ear.stop(); from.current = Date.now(); setStep('go'); };
  const finish = (taped = false) => {
    onSaid(!quiet && (taped || spoke((Date.now() - from.current) / 1000, secs)));
    setStep('told'); if (can && !isQuiet()) void playAll();
  };
  const said = () => { if (rec.state === 'recording') rec.stop(); else finish(); };
  // 录音真的开了才开始走；停了（他点的，或者录满了），就是说完了
  useEffect(() => { const b = was.current; was.current = rec.state; if (step === 'ready' && rec.state === 'recording') start(); if (step === 'go' && b === 'recording' && rec.state !== 'recording') finish(rec.state === 'ready'); }, [rec.state]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 再说一遍：上一遍录了的，这一遍也录 */
  const again = () => { const taped = rec.state === 'ready' || rec.state === 'playing'; turn.current++; ear.stop(); setAll(false); setPass(pass + 1); setPeek(new Set()); if (taped) { setStep('ready'); rec.start(); } else start(); };
  const tapeable = rec.supported && !quiet, first = pass === 1;
  if (step === 'end') return <Over t={t} on={ear.on('back')} can={!!t.back && ear.can(t.back)} onPlay={() => one('back', t.back!)} close={close} />;
  return (
    <div className="wk say sk" ref={top}>
      {step === 'told' ? <>
        <Block title={words.sample}><div className="box">{lines.map(({ p, to }, i) => <button key={i} type="button" className={cx('sk-line', ear.on(`w${i}`) && 'on')} disabled={!ear.can(p)} onClick={() => one(`w${i}`, p)}><span className="wk-horn" aria-hidden="true">{ear.can(p) ? <Volume2 size={22} /> : null}</span><div><p className="sk-ja"><Mark p={p} /></p><Mean p={p} to={to} can={ear.can(p)} /></div></button>)}</div></Block>
        {tapeable ? <Tape rec={rec} model={can ? playAll : undefined} on={all} /> : null}
      </> : <>
        <div className="sk-title"><h1 className="bt-h1">{words.whole.title}</h1><p><Zh>{words.whole.about}</Zh></p></div>
        <div className={cx('wk-turn sk-cues', step === 'go' && 'me')}>
          <header><Pix name="huahua-speak" size={54} /><span className="sk-bar" aria-hidden="true">{step === 'go' ? <i key={pass} style={{ '--ms': `${secs * 1000}ms` } as object} /> : null}</span><time>{clock(secs)}</time></header>
          <ol>{t.turns.map((x, i) => { const mine = mineOf(t, i, picks[i]), open = peek.has(i); return (
            <li key={i}><div><b><Zh>{x.tip}</Zh></b><IconBtn label={`${quiet && !open ? quiz.answer : reply.model}：${x.tip}`} aria-pressed={open} onClick={() => { setPeek(new Set(peek).add(i)); if (ear.can(mine) && (open || !quiet)) one(`p${i}`, mine); }}>{open && ear.can(mine) ? <Volume2 size={22} /> : <Lightbulb size={22} />}</IconBtn></div>{open ? <p className={cx('sk-peek', ear.on(`p${i}`) && 'on')} ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><Mark p={mine} /></p> : null}</li>
          ); })}</ol>
        </div>
        {step === 'ready' ? <QuietBtn on={quiet} turn={() => { rec.clear(); flip(); }} /> : null}
        {rec.error && tapeable ? <p className="sk-mute" role="status"><Zh>{rec.error}</Zh></p> : null}
      </>}
      <Foot><Settle on={`${step}/${pass}`}>{step === 'ready' ? <div className={tapeable ? 'pair' : undefined}>{tapeable ? <Btn wide disabled={rec.state === 'asking'} onClick={rec.start}><Mic size={20} aria-hidden="true" />{speak.record.start}</Btn> : null}<Btn wide kind="primary" data-main onClick={start}>{talk.start}</Btn></div>
        : step === 'go' ? <Btn wide kind="primary" data-main onClick={said}>{quiet ? quiz.answer : talk.micOff}</Btn>
        : <div className="pair"><Btn kind={first ? 'secondary' : 'primary'} data-main={!first || undefined} onClick={() => { turn.current++; ear.stop(); rec.stop(); setStep('end'); }}>{practice.done}</Btn><Btn kind={first ? 'primary' : 'secondary'} data-main={first || undefined} onClick={again}>{words.whole.again}</Btn></div>}</Settle></Foot>
    </div>
  );
}
const Mark = ({ p }: { p: Saying }) => { const { kana } = useLearn().prefs; return <Ja p={p} kana={kana} />; };
/** 录过的，直接摆出来对着听；没录的收成一行 */
function Tape({ rec, model, on }: { rec: Recorder; model?: () => Promise<boolean>; on: boolean }) {
  const [open, setOpen] = useState(rec.state !== 'idle');
  return open ? <div ref={(el) => { if (el && rec.state === 'idle') see(el); }}><Compare rec={rec} model={model} on={on} /></div> : <button type="button" className="wk-more" onClick={() => setOpen(true)}><Mic size={18} aria-hidden="true" />{speak.record.title}</button>;
}

/** 聊完了：把话递回给对方的一句，下回真碰上了用得着 */
function Over({ t, on, can, onPlay, close }: { t: Topic; on: boolean; can: boolean; onPlay(): void; close(): void }) {
  return (
    <div className="wk-over wk-end">
      <div className="wk-rest bread" aria-hidden="true" />
      <h1>{words.done}</h1>
      {t.back ? <section><h2>{words.back.sample}</h2><div className="box"><button type="button" className={cx('sk-line', on && 'on')} disabled={!can} onClick={onPlay}><span className="wk-horn" aria-hidden="true">{can ? <Volume2 size={22} /> : null}</span><div><p className="sk-ja"><Mark p={t.back} /></p><Mean p={t.back} can={can} /></div></button></div></section> : null}
      <Foot><Settle><Btn wide kind="primary" data-main onClick={close}>{words.other}</Btn></Settle></Foot>
    </div>
  );
}
