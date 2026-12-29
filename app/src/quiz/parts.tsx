// 【系统：答题】三种题共用的：题面、揭晓的卡、底下的按钮、答完以后怎么走
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Turtle, Volume2, X } from 'lucide-react';
import { common, quiz as words } from '../copy';
import { Wave } from '../steps/Bits';
import { Btn, Ja, Pix, Zh } from '../ui';
import { picking } from '../ui/pick';
import { settled, useSettle } from '../ui/settle';
import { plainOf } from '../ui/text';
import { judge, SLOW, stopwatch, whyShaky } from './judge';
import { Mute } from './kit';
import type { Sound } from './sound';
import { BLANK, type Grade, type Q, type Saying } from './types';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/** 每种题都拿到这些 */
export interface FormProps {
  q: Q; sound: Sound; kana: boolean;
  /** 不方便出声：什么都不自己响，点喇叭才响 */
  quiet: boolean;
  /** 第几回问。第二回起不再打分，也没有「蒙的」 */
  nth: number;
  /** 这回再答错，这一组里还会不会再问 */
  more: boolean;
  /** 已经记下来了，改不了：答完切出去过 */
  sealed: boolean;
  /** 定了分，返回几天后再来；同一个词还有别的样要问、说不准的，是 null。离开这道之前能改 */
  onGrade(g: Grade): number | null;
  onNext(): void;
}

/* ---------- 底下 ---------- */
/** 外框是 Task 的，给了位置。on 是哪一屏：用键盘、读屏按的，换了屏焦点跟到绿的按钮上；手指点的不管。没有绿的（自己判三档）就停在答案上：停在「没说出来」上，按空格想再听一遍，就替他判了 */
export const FOOT = <div id="qz-foot" />;
export function Foot({ on, children }: { on: string; children: ReactNode }) {
  const [el, set] = useState<HTMLElement | null>(null), box = useRef<HTMLDivElement>(null), last = useRef(on), keys = useRef(false);
  useLayoutEffect(() => set(document.getElementById('qz-foot')), []);
  useLayoutEffect(() => { if (last.current === on) return; last.current = on; if (keys.current) (box.current?.querySelector<HTMLElement>('[data-main]') ?? document.querySelector<HTMLElement>('.qz-answer'))?.focus({ preventScroll: true }); }, [on]);
  return el ? createPortal(<div className="qz-foot" ref={box} onClickCapture={(e) => { keys.current = !e.detail; }}>{children}</div>, el) : null;
}

/* ---------- 题面 ---------- */
/** 一句日文，挖掉的那一截画成一个空格子。格子一样宽，看不出答案几个字 */
const Text = ({ p, kana }: { p: Pick<Saying, 'ja' | 'ruby'>; kana: boolean }) => {
  const xs = (p.ruby ?? p.ja).split(BLANK);
  return <>{xs.map((x, i) => <Fragment key={i}>{i ? <span className="qz-gap" /> : null}{x ? <Ja p={p.ruby ? { ja: plainOf(x), ruby: x } : { ja: x }} kana={kana} /> : null}</Fragment>)}</>;
};
/** 「还没有录音，去手机设置里加」这么长的说明，一组里只说头一回 */
export interface Told { by: string | null }

/**
 * 题面的声音：一出来就放，放完了才开始数他想了几秒。
 * mute：听不到，题面摆出假名；补空的摆中文（judge.ts 的 unheard）。none 没有录音、手机也不会念；failed 这一回没读到，还能再点；quiet 不方便出声，点喇叭照样响
 */
export function useCue({ q, sound, quiet }: FormProps, { clock, res }: ReturnType<typeof useResult>) {
  const p = q.hear, can = p ? sound.can(p) : true, [failed, setFailed] = useState(false), slowed = useRef(false);
  const hear = async (slow = false, auto = false) => {
    if (!p) return;
    if (slow) slowed.current = true;
    const x = await sound.play('q', p, { slow, auto }); if (x === 'failed' || x === 'done') setFailed(x === 'failed');
    if (x !== 'blocked' && !document.hidden) clock.go();
  };
  useEffect(() => { if (res) return; if (!p || can === false || quiet) clock.go(); else if (can) void hear(false, true); }, [can, quiet]); // eslint-disable-line react-hooks/exhaustive-deps
  return { mute: can === false ? 'none' as const : failed ? 'failed' as const : p && quiet ? 'quiet' as const : null, slowed, hear };
}
type Cue = ReturnType<typeof useCue>;

export function Face({ q, cue, sound, kana, nth, told, children }: { q: Q; cue: Cue; sound: Sound; kana: boolean; nth: number; told: Told; children?: ReactNode }) {
  const { hear, text, zh, where } = q, me = `${q.id}/${nth}`, only = !!hear && !text && !zh;
  if (cue.mute === 'none' && told.by === null) told.by = me;
  return (
    <div className="qz-face">
      {nth > 1 || where ? <p className="qz-where">{nth > 1 ? <em>{words.again}</em> : null}{where ? <Zh>{where}</Zh> : null}</p> : null}
      {only && !cue.mute ? <Pix name="headphones" size={104} className="qz-pic" /> : null}
      {hear && cue.mute !== 'none' ? <div className="qz-hear">
        <button type="button" className={cx('qz-say', sound.on('q') && 'on')} aria-label={common.replay} onClick={() => void cue.hear()}><span className="qz-horn" aria-hidden="true"><Volume2 size={26} /></span><Wave ja={hear.ja} on={sound.on('q')} /></button>
        <button type="button" className="qz-slow" onClick={() => void cue.hear(true)}><Turtle size={20} aria-hidden="true" />{words.slow}</button>
      </div> : null}
      {hear && !cue.mute && sound.phone(hear) ? <small className="qz-small">{common.sound.phone}</small> : null}
      {hear && cue.mute && !text ? <><p className={cx('qz-big', long(hear.kana) && 'long')} lang="ja">{hear.kana}</p>{cue.mute === 'quiet' ? null : <small className="qz-small">{words.read}</small>}</> : null}
      {text ? <p className={cx('qz-big', long(text.ja) && 'long')}><Text p={text} kana={kana} /></p> : null}
      {zh ? <p className={cx('qz-zh', !!(text || hear) && 'hint')}><Zh>{zh}</Zh></p> : null}
      {children}
      {told.by === me || cue.mute === 'failed' ? <Mute>{cue.mute === 'failed' ? common.sound.failed : common.sound.none}</Mute> : null}
    </div>
  );
}
/** 「能出声了」：本来是要说的，不方便出声改成了拼、选，点了变回去。别的题没有 */
export const Loud = ({ on }: { on?(): void }) => (on ? <button type="button" className="qz-link" onClick={on}><Volume2 size={18} aria-hidden="true" />{words.loud}</button> : null);
/** 是一句话，不是一个词：字小一号，读音标在字上面 */
export const long = (ja: string) => [...ja].length > 8 || /[。？！]$/.test(ja);

/* ---------- 揭晓 ---------- */
/** 一行一句，点哪儿都是放。放不出来的没有喇叭，也点不动 */
export function Row({ k, p, sound, kana }: { k: string; p: Saying; sound: Sound; kana: boolean }) {
  const can = !!sound.can(p), on = sound.on(k), tap = () => { if (on) sound.stop(); else void sound.play(k, p); };
  return (
    // 用 div 不用 button：字要能选中复制
    <div role={can ? 'button' : undefined} tabIndex={can ? 0 : undefined} className={cx('qz-row', on && 'on')} onClick={(e) => { if (can && !picking(e)) tap(); }} onKeyDown={(e) => { if (can && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) tap(); } }}>
      {can ? <span className="qz-horn" aria-hidden="true"><Volume2 size={21} /></span> : null}
      <span className="qz-tx"><Ja p={p} kana={kana} /><span className="zh"><Zh>{p.zh}</Zh></span>{sound.phone(p) ? <small className="qz-small">{common.sound.phone}</small> : null}</span>
    </div>
  );
}
/** 对的那一样：字、读音、意思、一句说明，下面是例句 */
export function Answer({ q, sound, kana, k = 'r' }: { q: Q; sound: Sound; kana: boolean; k?: string }) {
  const { right: p, note, ex } = q, big = !long(p.ja);
  // 短的单写一行读音；长的句子标在字上面；没有标的（他自己收来的）也单写一行，这时候不让 Ja 再写一遍
  const read = p.kana !== p.ja && /[一-鿿々0-9]/.test(p.ja) && (big || (kana && !p.ruby));
  return (
    <div className="qz-answer box" tabIndex={-1}>
      <div className="qz-right">
        <p className={cx('qz-big', !big && 'long')}><Ja p={p} kana={kana && !big && !!p.ruby} /></p>
        {read ? <p className="qz-read" lang="ja">{p.kana}</p> : null}
        <p className="qz-mean"><Zh>{p.zh}</Zh></p>
        {sound.phone(p) ? <small className="qz-small">{common.sound.phone}</small> : null}
        {sound.can(p) ? <button type="button" className={cx('qz-horn', sound.on(k) && 'on')} aria-label={common.hear(p.ja)} onClick={() => void sound.play(k, p)}><Volume2 size={24} aria-hidden="true" /></button> : null}
      </div>
      {note ? <p className="qz-note"><Zh>{note}</Zh></p> : null}
      {ex ? <Row k={`${k}x`} p={ex} sound={sound} kana={kana} /> : null}
    </div>
  );
}

/* ---------- 答完以后 ---------- */
/** 答对了自己往下走：声音放完以后再停这么久，看得完，也来得及点「蒙对的」；声音一直放不完的，最多等这么久（毫秒） */
const REST = 4000, MOST = 10000;
const wait = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms); });
/**
 * 答对了，开始自己往下走。onRun 声音放完、绿键上开始走；onNext 走完了；onHalt 他碰了屏幕、切出去了，停下来等他。返回的函数收摊。
 * 刚答完 0.4 秒里碰的不算：那一下点「继续」本来就不接（ui/settle.tsx），要是还把它停住，他什么也没点着，又得再点一次
 */
export function onward(doc: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>, heard: Promise<unknown>, { onRun, onNext, onHalt }: { onRun(): void; onNext(): void; onHalt(): void }): () => void {
  let on = true, t: ReturnType<typeof setTimeout> | undefined; const from = performance.now();
  void Promise.race([heard, wait(MOST)]).then(() => { if (on) { onRun(); t = setTimeout(onNext, REST); } });
  const touch = () => { if (settled(from, performance.now())) onHalt(); }, away = () => { if (doc.hidden) onHalt(); };
  doc.addEventListener('pointerdown', touch, true); doc.addEventListener('visibilitychange', away);
  return () => { on = false; clearTimeout(t); doc.removeEventListener('pointerdown', touch, true); doc.removeEventListener('visibilitychange', away); };
}

export interface Result { ok: boolean; /** 点了「蒙对的」：选对了，打 1 分 */ g: Grade; /** null：还没定，不写 */ days: number | null; /** 2 分是为什么 */ why?: ReturnType<typeof whyShaky> }
/** 选的、拼的共用：对没对 → 记几分 → 放一遍（不方便出声的不放）→ 对了自己往下走，绿键上看得见在走；错了等他。走着的时候碰一下屏幕哪儿都行、切出去，就停下来等他 */
export function useResult({ q, sound, quiet, nth, onGrade, onNext }: FormProps) {
  const [clock] = useState(() => stopwatch(() => performance.now())), [res, set] = useState<Result | null>(null), [stay, setStay] = useState(false), [run, setRun] = useState(false), heard = useRef<Promise<unknown>>(Promise.resolve()), next = useRef(onNext); next.current = onNext;
  const going = !!res?.ok && !stay;
  // 切到别的 App、锁屏的那一会儿不算他在想
  useEffect(() => { const look = () => { if (document.hidden) clock.rest(); else clock.go(); }; document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look); }, [clock]);
  const tell = (ok: boolean, slowed: boolean) => {
    if (res) return;
    const g = judge(ok, clock.secs(), slowed);
    set({ ok, g, days: onGrade(g), why: whyShaky(g, slowed) });
    if (!quiet && sound.can(q.right)) heard.current = sound.play('r', q.right, { auto: true });
  };
  /** 「蒙对的」：就是不会（裁决 139），改成 1 分，这一组里再问。停下来让他看 */
  const guess = () => { if (res) { set({ ...res, g: 1, days: onGrade(1) }); setStay(true); } };
  useEffect(() => {
    if (!going) return;
    const off = onward(document, heard.current, { onRun: () => setRun(true), onNext: () => next.current(), onHalt: () => setStay(true) }); return () => { off(); setRun(false); };
  }, [going]);
  return { clock, res, going, /** 绿键上走多久（毫秒）；没在走是 0 */ run: going && run ? REST : 0, stay: () => { if (going) setStay(true); }, tell, guess, canGuess: !!res?.ok && res.g > 1 && nth === 1 };
}

/** 问的那句话；答完了，原地换成对没对、几天后再来（定了才写） */
export function Verdict({ ask, res, unknown, soon }: { ask: string; res: Result | null; unknown?: boolean; soon: boolean }) {
  /** 蒙对的不算答对，这一行也不打勾 */
  const good = !!res && res.g > 1;
  return (
    <div className="qz-ask" role="status">
      {!res ? <p><Zh>{ask}</Zh></p> : <p className={good ? 'ok' : 'no'}>
        <i aria-hidden="true">{good ? <Check /> : <X />}</i>
        <b>{!res.ok ? (unknown ? words.unsaid : words.wrong) : res.g === 1 ? words.told.guessed : res.g === 2 ? words.shaky : words.right}</b>
        {res.days === null ? null : <span>{words.back(res.days)}</span>}
        {res.g === 1 && soon ? <small>{words.soon}</small> : res.g === 2 && res.why ? <small>{res.why === 'long' ? words.told.long(SLOW) : words.told.slowed}</small> : null}
      </p>}
    </div>
  );
}
export const After = ({ guess, run, onNext }: { guess: (() => void) | null; /** 自己往下走，还有多久：一层浅色从左推到右，跟播放页的「下一段」一个样子 */ run: number; onNext(): void }) => (
  <div className={guess ? 'qz-two' : undefined}>{guess ? <Btn big onClick={guess}>{words.guess}</Btn> : null}<Btn big wide kind="primary" data-main onClick={onNext}>{run ? <i className="push" style={{ '--ms': `${run}ms` } as CSSProperties} aria-hidden="true" /> : null}<span>{words.next}</span></Btn></div>
);

/**
 * 屏幕小、字又大，装不下的时候怎么让。画之前就量好，不会跳一下。
 * snug 问的时候就装不下。1：图不出，短的选项排成两列，四个都看得见；2：还不行（四个选项都是整句），题面和选项的字小一号，最小也不小于平常的。
 * tight 揭晓以后装不下：答对了正在走的先不出例句（碰一下停住了才出），答错的收起不相干的选项
 */
export function useFit(told: boolean, /** 题面多出假名了（放不出声音、不方便出声），重新量 */ mute: unknown) {
  const ref = useRef<HTMLDivElement>(null), [snug, setSnug] = useState(0), [tight, setTight] = useState(false);
  const over = () => { const b = ref.current?.closest('.taskbody'); return !!b && b.scrollHeight > b.clientHeight + 1; };
  useLayoutEffect(() => { if (!told && snug < 2 && over()) setSnug(snug + 1); }, [snug, mute]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (told && over()) setTight(true); }, [told]);
  return { ref, snug, tight };
}
/** 卡的外框：现在是哪一屏（样式照着它变） */
export function useCard({ going }: ReturnType<typeof useResult>, { snug, tight }: Pick<ReturnType<typeof useFit>, 'snug' | 'tight'>, on: string) {
  const settle = useSettle(on);
  return { ...settle, 'data-snug': snug || undefined, 'data-tight': tight || undefined, 'data-going': going || undefined };
}
