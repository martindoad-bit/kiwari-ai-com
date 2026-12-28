// 【系统：页·基础】四页共用的零件。样子跟练一练、复习是一套（steps/trip.css、Bits），走法也是：先放、先答，再揭开。先读 docs/系统.md。
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, MessageCircle, Mic, Volume2, VolumeX, X } from 'lucide-react';
import { BLOCKED, canSay, hush, rateNow, readyToSay, say as speak, stopOthers, useCanSay, whyFailed } from '../audio';
import { basics as words, common, play as playing, practice, review } from '../copy';
import type { CourseWord, Saying } from '../course';
import { dayNo } from '../engine/day';
import { cx } from '../pages/ca-kit';
import { work } from '../pages/packs';
import { wordsDue } from '../review/words';
import { Wave } from '../steps/Bits';
import { useEar } from '../steps/ear';
import { useSee } from '../steps/see';
import '../steps/trip.css';
import { useBase, useLearn } from '../store';
import { Btn, Failed, Ja, Link, Pix, toast, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { lazySheet } from '../ui/lazy';
import { picking } from '../ui/pick';
import { useSettle } from '../ui/settle';
import { Tap } from '../ui/Tap';
import { useOnline } from '../world/saved';
import { askable, type Words } from './plan';
import './basics.css';

const Record = lazySheet(work, 'Record');
const { names } = common;
/** 选的那一下，看得见对错再翻过来；对了，看一眼意思就自己往下走；两句中间停一口气（毫秒） */
const FLASH = 480, MISS = 950, REST = 2200, GAP = 450;
/** 开口的那三秒。长的多留一点，再留出看中文的工夫 */
const secsFor = (p: Saying) => Math.min(8, 3 + Math.max(0, [...p.kana].length - 12) * 0.12 + Math.min(2, p.zh.length / 9));

/* ---------- 读内容 ---------- */
/** 读一样东西。没网的时候读不到，网回来了自己再读一次 */
export function useLoad<T>(get: () => Promise<T>, key: string): { got: T | null; bad: unknown; retry(): void } {
  const [st, set] = useState<{ key: string; got: T | null; bad: unknown }>({ key, got: null, bad: null }), [n, setN] = useState(0), online = useOnline(), mine = st.key === key ? st : { got: null, bad: null };
  useEffect(() => { let on = true; get().then((got) => { if (on) set({ key, got, bad: null }); }, (e: unknown) => { if (on) set({ key, got: null, bad: e ?? true }); }); return () => { on = false; }; }, [key, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const retry = () => { set({ key, got: null, bad: null }); setN((x) => x + 1); };
  useEffect(() => { if (online && mine.bad) retry(); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...mine, retry };
}
/** 读不到。off：没网的时候写哪一句 */
export const Lost = ({ off, retry }: { off: string; retry(): void }) => (useOnline() ? <Failed retry={retry} /> : <Failed retry={retry} text={off} />);

/** 今天是第几天。开着不关、跨过换天的时候（早上 4 点），切走了再回来，都看一眼 */
export function useDay(): number {
  const [day, set] = useState(() => dayNo(Date.now()));
  useEffect(() => {
    const look = () => set(dayNo(Date.now())), t = setInterval(look, 30000); document.addEventListener('visibilitychange', look); addEventListener('pageshow', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); removeEventListener('pageshow', look); };
  }, []);
  return day;
}
/** 到日子的词：一行，点了就开始一轮。一个词都没学过的不出；due：没有到日子的也不出 */
export function ReviewRow({ all, due }: { all: Words; due?: boolean }) {
  const b = useBase(), phone = useCanSay(), day = useDay(), count = (more: boolean) => askable(wordsDue(b, all, Date.now(), more), all, (w) => !!w.recording || phone).length;
  const [n, any] = useMemo(() => { const x = count(false); return [x, x > 0 || count(true) > 0]; }, [b, all, phone, day]); // eslint-disable-line react-hooks/exhaustive-deps
  if (due ? !n : !any) return null;
  return <Link className={cx('li bs-review', due && 'box')} to={n ? '/basics/go' : '/basics/go?more=1'}><Pix name="notebook" size={42} /><span className="grow"><b>{names.wordReview}</b><small><Zh>{n ? review.vocab.due(n) : review.vocab.none}</Zh></small></span><span className="btn secondary small">{n ? names.startReview : review.today.early}</span></Link>;
}

/* ---------- 出声 ---------- */
type Said = Pick<Saying, 'ja' | 'kana' | 'recording'>;
export interface Sound {
  /** 放得了：有录音，或者手机念得出日语。null 是还在问手机 */
  can(p: Said): boolean | null;
  /** 没有录音，是手机在念 */
  phone(p: Said): boolean;
  on(k: string): boolean;
  /** 放一句。auto：自己放的，浏览器没让放，不出声就算了，等他点；told：放不出来卡上会写，不再弹一次。没网、录音读不到的，手机念得出就让手机念 */
  play(k: string, p: Said, o?: { slow?: boolean; auto?: boolean; told?: boolean }): Promise<'done' | 'cut' | 'failed'>;
  /** 一句接一句，中间停一口气；被打断了就不往下放 */
  run(xs: [k: string, p: Said, o?: { slow?: boolean }][]): Promise<void>;
  stop(): void;
}
/** 离开这一页就停。底下小播放条在放的对话不归这里管 */
export function useSound(): Sound {
  const ear = useEar(), now = useCanSay(), [asked, setAsked] = useState(now), alive = useRef(true), turn = useRef(0), phone = now || (asked ? false : null);
  useEffect(() => { let on = true; void canSay().then(() => { if (on) setAsked(true); }); return () => { on = false; }; }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; turn.current++; hush(); stopOthers(); }; }, []);
  // 一句话照字念，助词才念得对；一个词照假名念，汉字才不会念错
  const text = (p: Said) => (/[。？！、]/.test(p.ja) ? p.ja : p.kana || p.ja);
  const one = async (k: string, p: Said, o: { slow?: boolean; auto?: boolean; told?: boolean } = {}): Promise<'done' | 'cut' | 'failed'> => {
    if (!p.recording && !phone) return 'failed';
    if (await ear.play(k, { ...p, kana: text(p) }, { slow: o.slow, quiet: true })) return 'done';
    const why = p.recording ? whyFailed() : null; if (!alive.current || !why) return 'cut';
    if (why === BLOCKED) { if (!o.auto) toast(why); return 'cut'; }
    if (phone) return await speak(text(p), k, 0.9 * rateNow()) ? 'done' : 'cut';
    if (!o.told) toast(why); return 'failed';
  };
  return {
    can: (p) => !!p.recording || phone, phone: (p) => !p.recording && !!phone, on: ear.on,
    play: (k, p, o) => { turn.current++; return one(k, p, o); },
    run: async (xs) => { const me = ++turn.current; for (const [i, [k, p, o]] of xs.entries()) { if (i) await new Promise((r) => setTimeout(r, GAP)); if (turn.current !== me || !alive.current || await one(k, p, { ...o, auto: true }) !== 'done') return; } },
    stop: () => { turn.current++; ear.stop(); },
  };
}
/** iPhone 只让点过一次的页面自己开口念：要靠手机念的，在开始的那一下点按里叫 */
export const wakePhone = (xs: Said[]) => { if (xs.some((x) => !x.recording)) readyToSay(); };
/** 这一样东西放不放得出来：none 没有录音、手机也不会念；failed 这一回没放出来 */
function useCue(p: Said, k: string, sound: Sound) {
  const can = sound.can(p), [failed, setFailed] = useState(false), hear = (o?: { auto?: boolean }) => sound.play(k, p, { ...o, told: true }).then((x) => { if (x === 'failed') setFailed(true); return x; });
  useEffect(() => { if (can) void hear({ auto: true }); }, [can]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ready: can !== null, why: can === false ? common.sound.none : failed ? common.sound.failed : null, hear };
}
export const Mute = ({ children }: { children: string }) => <p className="bs-mute" role="status"><VolumeX size={20} aria-hidden="true" /><span><Zh>{children}</Zh></span></p>;

/* ---------- 底下的按钮 ---------- */
/** 外框是 Task 的，给了位置。on 是哪一屏：用键盘、读屏按的，换了屏焦点跟着到新的按钮上，不会丢；手指点的不管 */
export const FOOT = <div id="bs-foot" />;
export function Foot({ on, children }: { on: string; children: ReactNode }) {
  const [el, set] = useState<HTMLElement | null>(null), box = useRef<HTMLDivElement>(null), last = useRef(on), keys = useRef(false);
  useLayoutEffect(() => set(document.getElementById('bs-foot')), []);
  useLayoutEffect(() => { if (last.current === on) return; last.current = on; if (keys.current) (box.current?.querySelector<HTMLElement>('[data-main]') ?? box.current?.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }); }, [on]);
  return el ? createPortal(<div className="bs-foot" ref={box} onClickCapture={(e) => { keys.current = !e.detail; }}>{children}</div>, el) : null;
}
/** 继续。going：自己往下走，还剩多久 */
export const Next = ({ onNext, going = 0 }: { onNext(): void; going?: number }) => <button type="button" data-main className={cx('btn primary wide wk-next', !!going && 'going')} style={{ '--ms': `${going}ms` } as object} onClick={onNext}><span>{review.next}</span></button>;

/* ---------- 一句、一个词 ---------- */
/** 这一节教的那一处：〜ます／〜ました。只在「／」「・」后面换行，不从一个词中间断 */
export const Point = ({ children }: { children: string }) => <span className="bs-point" lang="ja">{children.split(/(?<=[／・])/).map((x, i) => <span key={i}>{x}</span>)}</span>;
/** 一行一句：点哪儿都是放。放不出来的没有喇叭，也点不动 */
export function Row({ k, p, sound, me, mark, cut, children }: { k: string; p: Saying; sound: Sound; me?: boolean; /** 右边的小签 */ mark?: ReactNode; /** 标出来的一截 */ cut?: [number, number] | null; children?: ReactNode }) {
  const { kana } = useLearn().prefs, on = sound.on(k), can = !!sound.can(p), tap = () => { if (on) sound.stop(); else void sound.play(k, p); };
  return (
    <div className={cx('bt-row bs-row', me && 'me', on && 'on now')}>
      {/* 用 div 不用 button：字要能选中复制 */}
      <div role={can ? 'button' : undefined} tabIndex={can ? 0 : undefined} className="bt-tap" onClick={(e) => { if (can && !picking(e)) tap(); }} onKeyDown={(e) => { if (can && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) tap(); } }}>
        {can ? <span className="bt-horn" aria-hidden="true"><Volume2 size={21} /></span> : null}
        <span className="bt-tx">{cut ? <Tap line={p} kana={kana} still onPick={() => {}} marks={[cut]} on={{ s: cut[0], e: cut[1] }} /> : <Ja p={p} kana={kana} />}<span className="zh"><Zh>{p.zh}</Zh></span>{sound.phone(p) ? <small className="bs-phone">{common.sound.phone}</small> : null}{children}</span>
        {mark}
      </div>
    </div>
  );
}
/** 一个词揭开以后：字、读音、意思、一句话的说明，下面是它在的那一句 */
export function WordFace({ w, sound }: { w: CourseWord; sound: Sound }) {
  const can = sound.can(w);
  return <>
    <div className="bs-word">
      <p className="ja" lang="ja">{w.ja}</p>
      {/[一-鿿々0-9]/.test(w.ja) ? <p className="read" lang="ja">{w.kana}</p> : null}
      <p className="mean"><Zh>{w.zh}</Zh></p>
      {sound.phone(w) ? <small className="bs-phone">{common.sound.phone}</small> : null}
      {w.note ? <p className="why"><Zh>{w.note}</Zh></p> : null}
      {can ? <button type="button" className={cx('bs-horn', sound.on('w') && 'on')} aria-label={common.hear(w.ja)} onClick={() => void sound.play('w', w)}><Volume2 size={24} aria-hidden="true" /></button> : null}
    </div>
    <section className="bs-part"><h2>{words.ex}</h2><div className="box"><Row k="ex" p={w.ex} sound={sound} /></div></section>
  </>;
}
/** 先出声音，字盖着：一张小画，一个泡泡，点一下再放 */
const Cue = ({ p, k, pic, sound, onHear }: { p: Saying; k: string; pic: string; sound: Sound; onHear(): void }) => (
  <div className="bs-cue"><Pix name={pic} size={132} />
    <div className={cx('wk-them', sound.on(k) && 'on')}><button type="button" className="wk-say" aria-label={common.replay} onClick={onHear}><span className="wk-horn" aria-hidden="true"><Volume2 size={24} /></span><span className="wk-tx"><Wave ja={p.ja} on={sound.on(k)} />{sound.phone(p) ? <small className="bs-phone">{common.sound.phone}</small> : null}</span></button></div>
  </div>
);

/* ---------- 三种卡 ---------- */
/** 认一个词：先放，认识不认识，再揭开。放不出来的直接给字，不问也不记：看着汉字说认识，不算听出来 */
export function WordCard({ w, sound, onAnswer, onNext }: { w: CourseWord; sound: Sound; onAnswer(yes: boolean): void; onNext(): void }) {
  const { ready, why, hear } = useCue(w, 'w', sound), [yes, setYes] = useState<boolean | null>(null), open = yes !== null || !!why, box = useSee<HTMLDivElement>(open), on = `${open}/${yes}`;
  const judge = (ok: boolean) => { if (!ready || yes === ok || (why && yes === null)) return; setYes(ok); onAnswer(ok); if (ok) sound.stop(); else void sound.run([['w', w], ...(sound.can(w.ex) ? [['ex', w.ex] as [string, Said]] : [])]); };
  useKeys({ ' ': () => void hear(), 1: yes !== false && (() => judge(false)), 2: yes === null && (() => judge(true)) });
  return (
    <div className="bs-card" {...useSettle(on)}>
      {open ? <div className="bs-open" ref={box}><WordFace w={w} sound={sound} />{why ? <Mute>{why}</Mute> : null}</div> : <Cue p={w} k="w" pic="huahua-listen" sound={sound} onHear={() => void hear()} />}
      <Foot on={on}>{!open ? <><p className="bs-ask">{words.ask}</p><div className="pair"><Btn big disabled={!ready} onClick={() => judge(false)}>{review.strange}</Btn><Btn big disabled={!ready} onClick={() => judge(true)}>{review.know}</Btn></div></>
        : yes ? <div className="pair bs-pair"><Btn onClick={() => judge(false)}>{review.not.word}</Btn><Next onNext={onNext} /></div> : <Next onNext={onNext} />}</Foot>
    </div>
  );
}

export interface Opt { zh: string; right: boolean }
/**
 * 听一句（一个词），几个意思里选一个，都没听出来点「不知道」。选了，对错当场亮，再揭开。
 * auto：对了自己往下走，碰一下屏幕就停住。错了的、点「不知道」的，都停在这儿
 */
export function Quiz({ p, ask, opts, sound, auto, still, after, onAnswer, onNext, children }: { p: Saying; ask: string; opts: Opt[]; sound: Sound; auto?: boolean; /** 开着「更多」：先别走，不然「不再复习」点到的是下一个词 */ still?: boolean; /** 揭开以后放什么 */ after(ok: boolean): void; onAnswer(ok: boolean): void; onNext(): void; children: ReactNode }) {
  const { ready, why, hear } = useCue(p, 'q', sound), [picked, setPicked] = useState<number | null>(null), [open, setOpen] = useState(false), [hold, setHold] = useState(false), right = opts.findIndex((o) => o.right), ok = picked === right, shown = open || (!!why && picked === null), box = useSee<HTMLDivElement>(shown), going = open && ok && auto && !hold && !still ? REST : 0, it = picked === null ? undefined : opts[picked];
  const choose = (i: number) => { if (picked !== null || !ready || why || i >= opts.length) return; sound.stop(); setPicked(i); onAnswer(i === right); };
  useEffect(() => { if (picked === null) return; const t = setTimeout(() => { setOpen(true); after(ok); }, ok ? FLASH : picked < 0 ? 0 : MISS); return () => clearTimeout(t); }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  // 切到别的 App 去了，就别自己往下走
  useEffect(() => { if (!going) return; const t = setTimeout(() => (document.hidden ? setHold(true) : onNext()), going); return () => clearTimeout(t); }, [going]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys({ ' ': () => void (shown ? sound.play('q', p) : hear()), 1: () => choose(0), 2: () => choose(1), 3: () => choose(2), 0: () => choose(-1) });
  const on = `${picked === null}/${shown}`;
  return (
    <div className="bs-card" {...useSettle(on)} onPointerDown={() => { if (open && ok) setHold(true); }}>
      <div className={shown ? 'bs-open' : 'bs-none'} ref={box}>
        {/* 空着的时候也留在那儿，不然读屏不念新出来的 */}
        <div role="status" className="bs-res">{open && it ? <p className={cx('bs-mark', !ok && 'wrong')}>{ok ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}{ok ? playing.quiz.right : playing.quiz.wrong}{ok ? null : <s><Zh>{it.zh}</Zh></s>}</p> : null}</div>
        {shown ? <>{children}{why ? <Mute>{why}</Mute> : null}</> : null}
      </div>
      {shown ? null : <>
        <Cue p={p} k="q" pic="wen-listen" sound={sound} onHear={() => { if (picked === null) void hear(); }} />
        <div className="wk-opts" role="group" aria-label={ask}><p className="wk-q"><Zh>{ask}</Zh></p>{opts.map((o, i) => {
          const mark = picked === null ? undefined : o.right ? 'right' : i === picked ? 'wrong' : 'rest';
          return <button key={i} type="button" className="btn secondary wk-opt" data-mark={mark} disabled={picked !== null || !ready} onClick={() => choose(i)}><span><Zh>{o.zh}</Zh></span>{mark === 'right' ? <Check size={22} aria-label={review.aria.right} /> : mark === 'wrong' ? <X size={22} aria-label={review.aria.wrong} /> : null}</button>;
        })}</div>
      </>}
      <Foot on={on}>{picked === null && !shown ? <Btn wide disabled={!ready} onClick={() => choose(-1)}>{practice.unknown}</Btn> : <Next going={going} onNext={onNext} />}</Foot>
    </div>
  );
}

/** 不方便出声：这回打开 App 期间都算，关了就忘 */
let hushed = false;
/** 给中文，自己先说：三秒的圈走完停在那儿，等他点「听听怎么说」，再放示范，自己说说出来没有。不方便出声的，在心里说，不问也不记（跟复习一样） */
export function SayCard({ p, sound, onAnswer, onNext, children }: { p: Saying; sound: Sound; onAnswer(ok: boolean): void; onNext(): void; children?: ReactNode }) {
  const [phase, setPhase] = useState<'me' | 'due' | 'model'>('me'), [quiet, setQuiet] = useState(hushed), [rec, setRec] = useState(false), secs = secsFor(p), open = phase === 'model', due = phase === 'due', can = sound.can(p), box = useSee<HTMLDivElement>(open), asking = open && !quiet, on = `${open}`;
  useEffect(() => { if (phase !== 'me') return; const t = setTimeout(() => setPhase('due'), secs * 1000); return () => clearTimeout(t); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const model = () => { setPhase('model'); if (can) void sound.play('me', p); }, judge = (ok: boolean) => { sound.stop(); onAnswer(ok); onNext(); }, turn = () => { hushed = !quiet; setQuiet(!quiet); };
  useKeys({ ' ': open && can ? () => void sound.play('me', p) : null, 1: asking && (() => judge(false)), 2: asking && (() => judge(true)), Enter: phase === 'me' && model });
  return (
    <div className="bs-card bs-say" {...useSettle(on)}>
      <p className="wk-q"><Zh>{words.say}</Zh></p>
      {open ? <div className="bs-open" ref={box}>
        <div className="box"><Row k="me" p={p} sound={sound} me /></div>
        {can === false ? <Mute>{common.sound.none}</Mute> : null}
        {children}
        {rec ? <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><Record line={{ ...p, recording: p.recording ?? '', speaker: '', isMe: true }} no={0} rate={rateNow()} onClose={() => setRec(false)} /></div> : can && !quiet ? <button type="button" className="bs-link" onClick={() => { sound.stop(); setRec(true); }}><Mic size={18} aria-hidden="true" />{names.record}</button> : null}
      </div> : <>
        <button type="button" className={cx('wk-turn bs-turn', phase)} aria-label={`${quiet ? review.think : practice.you}：${p.zh}`} onClick={model}>
          <i className="push" style={{ '--ms': `${secs * 1000}ms` } as object} aria-hidden="true" />
          <span className="wk-ring" aria-hidden="true">{quiet ? <MessageCircle size={32} /> : <Pix name="huahua-speak" size={54} />}</span>
          <span className="p"><small>{quiet ? review.think : practice.you}</small><Zh>{p.zh}</Zh></span>
        </button>
        <button type="button" className="bs-link bs-hush" aria-pressed={quiet} onClick={turn}>{quiet ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}{quiet ? review.loud : review.quiet}</button>
      </>}
      <Foot on={on}>{!open ? <Btn big wide kind={due ? 'primary' : 'secondary'} data-main={due || undefined} onClick={model}>{practice.model}</Btn> : quiet ? <Next onNext={onNext} /> : <div className="pair"><Btn big onClick={() => judge(false)}>{names.unsaid}</Btn><Btn big onClick={() => judge(true)}>{names.saidIt}</Btn></div>}</Foot>
    </div>
  );
}
