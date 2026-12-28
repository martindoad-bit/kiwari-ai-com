/**
 * 一张卡：听、选他在说什么、说、词和说法、对话。样子跟「练一练」是一套（steps/trip.css、Bits），走法照 docs/产品设计.md 第 3 节。
 * 都是先放、先答，再揭开。外框（顶上、底下的按钮条）是 pages/ReviewGo.tsx 的
 */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight, MessageCircle, Mic, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { hush, playOne, preload, say as speak, stopAll, useCanSay, usePlaying, useSaying } from '../audio';
import { rateOf, slowly } from '../audio/timing';
import { common, phrases, play, review as words } from '../copy';
import { isLong } from '../engine';
import { work } from '../pages/packs';
import { homeOf as unitFor } from '../play/list';
import { Wave, Yes } from '../steps/Bits';
import { spoken } from '../steps/ear';
import { cx, Kbd } from '../steps/practice';
import '../steps/trip.css';
import { useLearn } from '../store';
import WordSheet, { type WordAsk } from '../study/WordSheet';
import type { Asked, Clip, Line, Pace } from '../types';
import { Btn, Ja, Pix, Zh } from '../ui';
import { Settle } from '../ui/settle';
import { useKeys } from '../ui/keys';
import { lazySheet } from '../ui/lazy';
import { picking } from '../ui/pick';
import { Tap, type Spot } from '../ui/Tap';
import { Face, ScenePic } from '../world';
import { FOCUS, PEOPLE, unitArtOf } from '../world/art';
import { homeOf as partOf, plain } from '../world/cast';
import { spotOf, thing } from '../world/things';
import type { QuizOpt } from '../steps/kinds';
import { useSee } from '../steps/see';
import type { Face as Told } from './face';
import { type Ear, type Say, type Shown, type Talk, type Voice, type Which, type Word } from './show';
import './card.css';

const Record = lazySheet(work, 'Record'), AskSheet = lazySheet(work, 'AskSheet');
const { names } = common;
/** 选的那一下，看得见对错再翻过来；怎么答放完，隔多久下一张；没有可放的多留一会儿（毫秒） */
const FLASH = 480, MISS = 950, REST = 1700, READ = 3200;
/** 开口的那三秒。长的多留一点；没有对方先开口的，先给看中文的工夫 */
const secsFor = (p: Voice, led: boolean) => Math.min(8, 3 + Math.max(0, [...p.kana || p.ja].length - 12) * 0.12 + (led ? 0 : Math.min(2, p.zh.length / 9)));

export interface Answer { ok: boolean; how: 'pick' | 'self'; kind: Asked; v?: number; pace: Pace }
/** 先不出声：说的卡改成三句里选一句，照记；凑不齐三句的、接话的照走，在心里说，不问说出来了没有，也不记 */
export interface Quiet { on: boolean; set(on: boolean): void }
/** onAnswer：答了，还能改，去下一张时才算数。onNext：去下一张；没答就去的，不记。onSkip：点了「跳过」，没走完就去下一张。回来的时候 was 是刚才答的，直接是揭开的样子 */
interface Of<X> { x: X; was: Answer | null; last: boolean; quiet: Quiet; onAnswer(a: Answer): void; onNext(): void; onSkip(): void; /** 去那段对话 */ link: ReactNode }

/* ---------- 放一句 ---------- */
function useVoice(x: Shown) {
  const playing = usePlaying(), saying = useSaying(), can = useCanSay(), alive = useRef(true), { pace } = useLearn().prefs;
  useEffect(() => { alive.current = true; return () => { alive.current = false; hush(); }; }, []);
  return useMemo(() => {
    const clip = x.same ? x.clip : null;
    return {
      alive, pace, can: (p: Voice) => !!p.recording || can, on: (k: string) => playing === k || saying === k,
      /** 放完了 true；被打断、放不出来 false。没有录音的手机念，照哪一种写法念跟练习页是同一条（steps/ear.ts 的 spoken） */
      play: (k: string, p: Voice, o: { me?: boolean; slow?: boolean } = {}): Promise<boolean> => {
        const now = rateOf(clip, !!o.me, pace), rate = o.slow ? slowly(now) : now; hush();
        return p.recording ? playOne(p.recording, { key: k, rate }) : can ? speak(spoken(p), k, 0.9 * rate) : Promise.resolve(false);
      },
      stop: () => { hush(); stopAll(); },
    };
  }, [x, playing, saying, can, pace]);
}
type Horn = ReturnType<typeof useVoice>;

/* ---------- 零件 ---------- */
/** 底下的按钮，外框给了位置。on 是哪一屏：一换，按钮的意思也换了，0.4 秒里落下的手指不算（ui/settle.tsx） */
function Foot({ on, children }: { on: string | number | boolean; children: ReactNode }) {
  const [el, set] = useState<HTMLElement | null>(null); useLayoutEffect(() => set(document.getElementById('rg-foot')), []);
  return el ? createPortal(<Settle on={on}>{children}</Settle>, el) : null;
}
/** 在哪儿。场合只写在原来那段对话的卡上：换了说法的对不上 */
const Where = ({ x, scene }: { x: Shown; scene?: boolean }) => {
  const told = scene && (x.place ?? (x.same && x.clip?.scene));
  const art = x.pic && /([\w-]+)\.webp$/.exec(x.pic)?.[1], [bad, setBad] = useState(false);
  if (x.scene === null) return <div className="rg-own"><Pix name="wen-listen" size={92} /></div>;
  // 长对话没有对得上的：放它自己的小图，跟播放页一样。一件事里装着好几样东西，买洗衣机的放便利店就不对了
  const id = x.clip?.id; if ((!art || bad) && id && isLong(id)) return <div className={cx('rg-spot', !!told && 'told')}><Pix name={spotOf(id, unitFor(id))} size={told ? 46 : 92} />{told ? <p><Zh>{told}</Zh></p> : null}</div>;
  // 没有对得上那段的：放这件事的画，跟练一练一样。里面有人物的不放，旁边说话的不一定是他
  if (!art || bad) { const u = x.unit ?? undefined, own = u && unitArtOf(u); return <div className={cx('wk-where', !!told && 'told')}><ScenePic scene={x.scene} unit={own && !PEOPLE[own] ? u : undefined} />{told ? <p><Zh>{told}</Zh></p> : null}</div>; }
  return <div className={cx('wk-where', !!told && 'told')}><span className="sp" aria-hidden="true"><img src={x.pic!} alt="" style={{ objectPosition: `50% ${FOCUS[art] ?? 50}%` }} onError={() => setBad(true)} /></span>{told ? <p><Zh>{told}</Zh></p> : null}</div>;
};
/** 出事的，不放玩偶。长对话是几截接起来的，看这一句本来在哪一截 */
export const graveIn = (x: Shown): boolean => { const l = x.how === 'talk' ? undefined : x.clip?.lines[x.at]; return plain(x.clip && l ? partOf(x.clip, l) : x.clip?.id ?? x.unit ?? ''); };
const ME = { speaker: '', isMe: true } as Line;
const Who = ({ x, me, at }: { x: Shown; me?: boolean; at?: number }) => {
  const clip = x.clip ?? { id: x.unit ?? '0', lines: [] } as unknown as Clip, l = clip.lines[at ?? x.at];
  return <Face clip={clip} line={me ? clip.lines.find((y) => y.isMe) ?? ME : l && !l.isMe ? l : { ...ME, isMe: false }} size={44} />;
};
/** 这一句本来在哪：点词、收藏的时候算在那里。换过的说法，算那一问的第几种 */
interface Home { clip: Clip; line: number }
function homeOf(x: Shown, p: Voice, at = x.at): Home | null {
  if (x.same && x.clip?.lines[at]?.ja === p.ja) return { clip: x.clip, line: at };
  const v = 'v' in x ? x.v : undefined; if (v === undefined || !x.ask || p !== (x.how === 'say' ? x.them : 'said' in x ? x.said : null)) return null;
  const lines: Line[] = []; lines[v] = { ...p, speaker: '', isMe: false }; return { clip: { id: x.ask, title: '', use: 'main', scene: '', note: null, lines, track: null, lv: 2, pace: 0, noise: 0, point: '' }, line: v };
}
/** 一句：谁说的、声波或者字。点一下再放；字出来了，词能点 */
function Bubble({ x, p, k, me, at, open, on: lit, bare, tag, ear, children, onTap }: { x: Shown; p: Voice; k: string; me?: boolean; at?: number; /** 字出来了 */ open: boolean; /** 点亮哪一截 */ on?: Word['on']; /** 只有日文，不标读音，也不能点：还没揭开 */ bare?: boolean; /** 上面一行小字。没写、又没有录音的：手机念的 */ tag?: string; ear: Horn; children?: ReactNode; onTap?: () => void }) {
  const on = ear.on(k), can = ear.can(p), by = tag ?? (can && !p.recording ? common.sound.phone : undefined), { kana } = useLearn().prefs, [spot, setSpot] = useState<Spot | null>(null), [ask, setAsk] = useState<WordAsk | null>(null), home = useMemo(() => (open && !bare ? homeOf(x, p, at) : null), [x, p, at, open, bare]), hear = onTap ?? (() => void ear.play(k, p, { me })), see = useSee<HTMLDivElement>(open && !bare && !me);
  return (
    <div className={cx('rg-line', me && 'me')} ref={see}>
      <Who x={x} me={me} at={at} />
      <div className={cx(me ? 'wk-me' : 'wk-them', on && 'on')}>
        {/* 用 div 不用 button：字要能选中，词要能点 */}
        <div role="button" tabIndex={0} className="wk-say" aria-label={open ? undefined : common.replay} aria-disabled={!can || undefined} onClick={(e) => { if (can && !picking(e)) hear(); }} onKeyDown={(e) => { if (can && e.target === e.currentTarget && e.key === 'Enter') { e.preventDefault(); hear(); } }}>
          {can ? <span className="wk-horn" aria-hidden="true"><Volume2 size={24} /></span> : null}
          <span className={cx('wk-tx', lit && 'rg-hl', (bare || !home) && 'still')}>{by ? <small className="wk-soft">{by}</small> : null}{open ? <><Tap line={p} kana={kana && !bare} still={!home} on={spot ?? lit} onPick={(s) => { ear.stop(); setSpot(s); }} />{p.zh && !bare ? <span className="zh"><Zh>{p.zh}</Zh></span> : null}{/* 没有录音，这台手机又念不了：说一声怎么办 */}{can ? null : <small className="rg-mute"><Zh>{common.sound.none}</Zh></small>}</> : <Wave ja={p.ja} on={on} />}</span>
        </div>
        {children}
      </div>
      {spot && home ? <WordSheet clip={home.clip} line={home.line} spot={spot} onClose={() => setSpot(null)} onAsk={(y) => { setSpot(null); setAsk(y); }} /> : null}
      {ask ? <AskSheet about={ask.about} note={ask.note} onClose={() => setAsk(null)} /> : null}
    </div>
  );
}
/** 怎么答 */
const Reply = ({ x, p, ear }: { x: Shown; p: Voice; ear: Horn }) => <Bubble x={x} p={p} k="me" me at={x.at + 1} ear={ear} open />;
const Next = ({ last, going = 0, onNext }: { last: boolean; going?: number; onNext(): void }) => <button type="button" data-main className={cx('btn primary wide wk-next', !!going && 'going')} style={{ '--ms': `${going}ms` } as object} onClick={onNext}><span>{last ? words.done : words.next}</span></button>;
/** 自己说懂没懂的两个按钮；揭开以后，左边那个还在：看了字才发现听错了，能改 */
function Judge({ no, yes, not, was, last, onPick, onNext }: { no: string; yes: string; /** 揭开以后改主意 */ not: string; was: boolean | null; last: boolean; onPick(ok: boolean): void; onNext(): void }) {
  useKeys({ 1: () => onPick(false), 2: was === null && (() => onPick(true)) });
  return was === null ? <div className="pair"><Btn big onClick={() => onPick(false)}>{no}<Kbd>1</Kbd></Btn><Btn big onClick={() => onPick(true)}>{yes}<Kbd>2</Kbd></Btn></div>
    : was ? <div className="pair rg-pair"><Btn onClick={() => { onPick(false); }}>{not}</Btn><Next last={last} onNext={onNext} /></div> : <Next last={last} onNext={onNext} />;
}

/* ---------- 听 ---------- */
/** 对方的一句。头一次没听懂，换成最容易的说法再来一次；揭开的时候两句都在，先放的在上 */
const Them = ({ x, soft, ear, open, onTap, children, ...p }: { x: Ear | Which; /** 换过了 */ soft: boolean; ear: Horn; open: boolean; /** 揭开以前，点一下再放 */ onTap: () => void; children?: ReactNode; me?: boolean; bare?: boolean; on?: Word['on'] }) => {
  const other = soft ? x.soft : undefined;
  if (!other) return <Bubble x={x} p={x.said} k="them" ear={ear} open={open} onTap={onTap} {...p} tag={soft && !open ? names.slower : undefined}>{children}</Bubble>;
  return <>{open ? <Bubble x={x} p={x.said} k="them" ear={ear} open onTap={() => void ear.play('them', x.said, { slow: true })} {...p} /> : null}<Bubble x={x} p={other} k="soft" ear={ear} open={open} tag={names.other} onTap={open ? undefined : onTap}>{children}</Bubble></>;
};
/** 先放，自己说懂没懂，再揭开。头一次没听懂：换个说法（没有的，慢放一遍），再问他一次；记的是头一回。揭开以后，带着字慢放一遍 */
function Listen({ x, was, last, onAnswer, onNext, link }: Of<Ear>) {
  const ear = useVoice(x), [ok, setOk] = useState<boolean | null>(was?.ok ?? null), [soft, setSoft] = useState(false), { said, reply } = x, blind = !ear.can(said);
  /** 揭开以前放的：换了说法的放那句，没有别的说法的慢放 */
  const hear = (s = soft) => void ear.play(s && x.soft ? 'soft' : 'them', (s && x.soft) || said, { slow: s ? !x.soft : ok === false });
  // 连着没听懂的：先慢放一遍，再放平常的
  useEffect(() => { if (!was) void ear.play('them', said, { slow: x.slow }).then((done) => { if (done && x.slow && ear.alive.current) void ear.play('them', said); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const judge = (yes: boolean) => {
    if (ok === yes) return; const save = (y: boolean) => onAnswer({ ok: y, how: 'self', kind: 'hear', v: x.v, pace: ear.pace });
    if (!yes && ok === null && !soft && !blind) { setSoft(true); save(false); hear(true); return; }
    // 换过说法才懂的，头一回还是没懂：带着字再听一遍头一句
    if (soft) { setOk(false); void ear.play('them', said, { slow: true }); return; }
    setOk(yes); save(yes); if (!yes) void ear.play('them', said, { slow: true }); else ear.stop();
  };
  useKeys({ ' ': () => (ok === null ? hear() : void ear.play('them', said, { slow: ok === false })) });
  return (
    <>
      <Where x={x} scene />
      <Them x={x} soft={soft} me={!!x.word && x.clip?.lines[x.at]?.isMe} ear={ear} open={ok !== null || blind} bare={ok === null} on={ok === null ? undefined : x.word?.on} onTap={() => (ok === null ? hear() : void ear.play('them', said, { slow: ok === false }))}>{ok !== null && x.yes ? <Yes means={x.yes} /> : null}</Them>
      {ok !== null && x.word ? <Meaning f={x.word.face} /> : null}
      {ok !== null ? <>{reply ? <Reply x={x} p={reply} ear={ear} /> : null}{link}</> : null}
      <Foot on={`${ok !== null}/${soft}`}><Judge no={names.lost} yes={names.got} not={words.not.ear} was={ok} last={last} onPick={judge} onNext={onNext} /></Foot>
    </>
  );
}

/** 一个选项：日文的照设置标读音 */
const Opt = ({ o }: { o: QuizOpt }) => { const { kana } = useLearn().prefs; return o.ja ? <Ja p={{ ja: o.text, ruby: o.ruby }} kana={kana} /> : <Zh>{o.text}</Zh>; };
/** 对没对，写在那一句上面。空着的时候也留在那儿，不然读屏不念新出来的。点「没听懂」「不知道」的，他自己知道，不写 */
function Mark({ opts, picked }: { opts: QuizOpt[]; /** 揭开了才给 */ picked: number | null }) {
  const it = picked === null ? undefined : opts[picked], ok = !!it?.right;
  // 日文的不标读音：标了，划的线就断了
  return <div role="status" className="rg-res">{it ? <p className={cx('rg-mark', !ok && 'wrong')}>{ok ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}{ok ? words.mended.wrong : words.tags.wrong}{ok ? null : <span><s>{it.ja ? <span lang="ja">{it.text}</span> : <Zh>{it.text}</Zh>}</s>{it.zh ? <small><Zh>{it.zh}</Zh></small> : null}</span>}</p> : null}</div>;
}
/** 几个选项，上面是题面。选了，对错当场亮出来 */
const Opts = ({ opts, picked, two, children, onPick }: { opts: QuizOpt[]; picked: number | null; two?: boolean; children?: ReactNode; onPick(i: number): void }) => (
  <div className={cx('wk-opts', two && 'two')} role="group">{children}{opts.map((o, i) => {
    const mark = picked === null ? undefined : o.right ? 'right' : i === picked ? 'wrong' : 'rest';
    return <button key={i} type="button" className="btn secondary wk-opt" data-mark={mark} disabled={picked !== null} onClick={() => onPick(i)}><span><Opt o={o} /></span>{mark === 'right' ? <Check size={22} aria-label={words.aria.right} /> : mark === 'wrong' ? <X size={22} aria-label={words.aria.wrong} /> : <Kbd>{i + 1}</Kbd>}</button>;
  })}</div>
);
/** 场合里就写着要选的那个数（「房租 76000 日元」）：选之前不写 */
const givesAway = (x: Which): boolean => { const nums = (s = ''): string[] => s.match(/\d+/g) ?? [], told = x.same ? nums(x.clip?.scene) : []; return x.kind === 'number' && nums(x.opts.find((o) => o.right)?.text).some((n) => told.includes(n)); };
/** 选他在说什么、答はい还是いえ、多少、该怎么回。头一次就是原来那句，场合写得出来。揭开以后先写对没对，再是那句的日文中文，跟一段放完问的那张（play/After.tsx）一样。对了放一遍怎么答，自己往下走；这时候碰一下屏幕就停住 */
function Choose({ x, was, last, onAnswer, onNext, link }: Of<Which>) {
  const ear = useVoice(x), { said, reply, opts } = x, right = opts.findIndex((o) => o.right), [picked, setPicked] = useState<number | null>(was ? (was.ok ? right : -1) : null), [open, setOpen] = useState(!!was), [auto, setAuto] = useState(0), [hold, setHold] = useState(!!was), [soft, setSoft] = useState(false), held = useRef(!!was), ok = picked === right;
  /** 揭开以前放的：换了说法的放那句，没有别的说法的慢放 */
  const hear = (s = soft) => void ear.play(s && x.soft ? 'soft' : 'them', (s && x.soft) || said, { slow: s && !x.soft });
  useEffect(() => { if (x.soft) preload([x.soft.recording]); if (!was) void ear.play('them', said); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** -1 是没听清。头一次：换个说法，再选一次；记的是头一回 */
  const choose = (i: number) => {
    if (picked !== null || i >= opts.length) return; const save = () => onAnswer({ ok: i === right, how: 'pick', kind: x.kind, v: x.v, pace: ear.pace });
    if (i < 0 && !soft) { setSoft(true); save(); hear(true); return; }
    ear.stop(); setPicked(i); if (!soft) save();
  };
  useEffect(() => { if (picked === null || open) return; const t = setTimeout(() => setOpen(true), ok ? FLASH : picked < 0 ? 0 : MISS); return () => clearTimeout(t); }, [picked, open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open || held.current) return;
    if (!ok || soft) { void ear.play('them', said, { slow: true }); return; }
    if (!reply || !ear.can(reply)) { setAuto(READ); return; }
    void ear.play('me', reply, { me: true }).then((done) => { if (done && ear.alive.current && !held.current) setAuto(REST); });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!auto || hold) return; const t = setTimeout(() => (document.hidden ? setHold(true) : onNext()), auto); return () => clearTimeout(t); }, [auto, hold]); // eslint-disable-line react-hooks/exhaustive-deps
  const again = () => (open ? void ear.play('them', said, { slow: !ok || soft }) : hear());
  useKeys({ ' ': again, 1: () => choose(0), 2: () => choose(1), 3: () => choose(2), 0: () => choose(-1) });
  const stem = x.kind === 'yes' && x.q ? phrases.soHow(x.q) : x.q ?? (x.kind === 'intent' ? phrases.saying : undefined);
  return (
    <div className="rg-fill" onPointerDown={() => { if (open && ok && !soft) { held.current = true; setHold(true); } }}>
      <Where x={x} scene={open || !givesAway(x)} />
      <Mark opts={opts} picked={open ? picked : null} />
      <Them x={x} soft={soft} ear={ear} open={open} onTap={again}>{open && x.yes ? <Yes means={x.yes} /> : null}</Them>
      {open ? (
        <div className="wk-told">
          {/* 别的几样，对的那个就在上面的中文、下面的答法里；只有答はい还是いえ，得写出来 */}
          {x.kind === 'yes' ? <p className="rg-key"><span><Zh>{stem ?? ''}</Zh></span><b><Opt o={opts[right]} /></b></p> : null}
          {reply ? <Reply x={x} p={reply} ear={ear} /> : null}{link}
        </div>
      ) : (
        <Opts opts={opts} picked={picked} two={x.kind === 'yes'} onPick={choose}>{stem ? <p className="rg-q"><Zh>{stem}</Zh></p> : null}</Opts>
      )}
      <Foot on={`${picked === null}/${soft}`}>{picked === null ? <Btn wide onClick={() => choose(-1)}>{words.notClear}<Kbd>0</Kbd></Btn> : <Next last={last} going={hold ? 0 : auto} onNext={onNext} />}</Foot>
    </div>
  );
}

/* ---------- 说 ---------- */
/** 圈走完停在那儿，等他点：点圈、点底下的「听听怎么说」都行。中文下面写着「用日语怎么说？」：光有「轮到你」和一句中文，不知道是要翻、要答还是要念 */
function Ring({ secs, round, going, grave, quiet, children, onTap }: { secs: number; round: number; going: boolean; grave: boolean; quiet: boolean; children: ReactNode; onTap(): void }) {
  return (
    <button type="button" className={cx('wk-turn rg-turn', !going && 'them')} disabled={!going} aria-label={words.model} onClick={onTap}>
      {going ? <i key={round} className="push" style={{ '--ms': `${secs * 1000}ms` } as object} aria-hidden="true" /> : null}
      <span className="wk-ring" aria-hidden="true">{grave ? <MessageCircle size={32} /> : <Pix name="huahua-speak" size={54} />}</span>
      <span className="p"><small style={{ visibility: going ? undefined : 'hidden' }}>{quiet ? words.think : words.you}</small>{children}<small className="rg-how"><Zh>{play.turn.pick}</Zh></small></span>
    </button>
  );
}
/** 不方便开口 ／ 能出声了 */
const Hush = ({ quiet }: { quiet: Quiet }) => <button type="button" className="rg-link rg-hush" aria-pressed={quiet.on} onClick={() => quiet.set(!quiet.on)}>{quiet.on ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}{quiet.on ? words.loud : words.quiet}</button>;
/** 对方先开口（有的话）→ 三秒的圈 → 停住，「听听怎么说」亮起来，等他点 → 放示范 → 说出来了没有 */
function Aloud({ x, was, last, quiet, onAnswer, onNext, link, onOpen }: Of<Say> & { /** 示范出来了 */ onOpen(): void }) {
  const ear = useVoice(x), { them, said } = x, led = !!them && ear.can(them), [phase, setPhase] = useState<'them' | 'me' | 'due' | 'model'>(was ? 'model' : led ? 'them' : 'me'), [round, setRound] = useState(0), [rec, setRec] = useState(false), secs = secsFor(said, led), open = phase === 'model', due = phase === 'due', mine = phase === 'me' || due;
  const ask = () => { setPhase('them'); void ear.play('them', them!).then(() => { if (ear.alive.current) setPhase((p) => (p === 'them' ? 'me' : p)); }); };
  useEffect(() => { if (!was && led) ask(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const model = () => { setPhase('model'); onOpen(); void ear.play('me', said, { me: true }); };
  useEffect(() => { if (phase !== 'me') return; const t = setTimeout(() => setPhase('due'), secs * 1000); return () => clearTimeout(t); }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const judge = (ok: boolean) => { ear.stop(); onAnswer({ ok, how: 'self', kind: 'say', v: x.v, pace: ear.pace }); onNext(); }, asking = open && !quiet.on;
  useKeys({ ' ': open ? () => void ear.play('me', said, { me: true }) : led ? ask : () => { setPhase('me'); setRound(round + 1); }, 1: asking && (() => judge(false)), 2: asking && (() => judge(true)), Enter: phase === 'me' && model });
  return (
    <>
      <Where x={x} scene />
      {them ? <Bubble x={x} p={them} k="them" at={x.same ? x.at - 1 : x.at} ear={ear} open={open || !led} onTap={open ? undefined : ask} /> : null}
      {open ? <>
        <Bubble x={x} p={said} k="me" me ear={ear} open />
        <div className="rg-row">{rec || quiet.on ? null : <button type="button" className="rg-link" onClick={() => { ear.stop(); setRec(true); }}><Mic size={18} aria-hidden="true" />{words.compare}</button>}{link}</div>
        {rec ? <div ref={(el) => el?.scrollIntoView({ block: 'nearest' })}><Record line={{ ...said, speaker: '', isMe: true }} no={0} rate={rateOf(null, true, ear.pace)} onClose={() => setRec(false)} /></div> : null}
      </> : <><Ring secs={secs} round={round} going={mine} grave={graveIn(x)} quiet={quiet.on} onTap={model}><Zh>{said.zh}</Zh></Ring><Hush quiet={quiet} /></>}
      <Foot on={open}>{open && quiet.on ? <Next last={last} onNext={onNext} /> : open ? <div className="pair"><Btn big onClick={() => judge(false)}>{names.unsaid}<Kbd>1</Kbd></Btn><Btn big onClick={() => judge(true)}>{names.saidIt}<Kbd>2</Kbd></Btn></div> : <Btn big wide kind={due ? 'primary' : 'secondary'} data-main={due || undefined} onClick={model}>{words.model}</Btn>}</Foot>
    </>
  );
}

/** 不方便出声：给中文，三句日文里选一句（docs/裁决.md 116）。样子、揭开、往下走都跟上面的选择题一样，揭开放的是示范。都不认识的点「不知道」，等于没选对 */
function Silent({ x, opts, was, last, quiet, onAnswer, onNext, link, onOpen }: Of<Say> & { opts: QuizOpt[]; /** 选了 */ onOpen(): void }) {
  const ear = useVoice(x), { them, said } = x, led = !!them && ear.can(them), right = opts.findIndex((o) => o.right), [picked, setPicked] = useState<number | null>(was ? (was.ok ? right : -1) : null), [open, setOpen] = useState(!!was), [auto, setAuto] = useState(0), [hold, setHold] = useState(!!was), held = useRef(!!was), ok = picked === right;
  const ask = () => { if (led) void ear.play('them', them!); }, model = () => ear.play('me', said, { me: true });
  useEffect(() => { if (!was) ask(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (i: number) => { if (picked !== null || i >= opts.length) return; ear.stop(); setPicked(i); onOpen(); onAnswer({ ok: i === right, how: 'pick', kind: 'say', v: x.v, pace: ear.pace }); };
  useEffect(() => { if (picked === null || open) return; const t = setTimeout(() => setOpen(true), ok ? FLASH : picked < 0 ? 0 : MISS); return () => clearTimeout(t); }, [picked, open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open || held.current) return; if (ok && !ear.can(said)) { setAuto(READ); return; }
    void model().then((done) => { if (ok && done && ear.alive.current && !held.current) setAuto(REST); });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!auto || hold) return; const t = setTimeout(() => (document.hidden ? setHold(true) : onNext()), auto); return () => clearTimeout(t); }, [auto, hold]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys({ ' ': () => (open ? void model() : ask()), 1: () => choose(0), 2: () => choose(1), 3: () => choose(2), 0: () => choose(-1) });
  return (
    <div className="rg-fill rg-pick" onPointerDown={() => { if (open && ok) { held.current = true; setHold(true); } }}>
      <Where x={x} scene />
      <Mark opts={opts} picked={open ? picked : null} />
      {them ? <Bubble x={x} p={them} k="them" at={x.same ? x.at - 1 : x.at} ear={ear} open={open || !led} onTap={open ? undefined : ask} /> : null}
      {open ? <div className="wk-told"><Bubble x={x} p={said} k="me" me ear={ear} open />{link}</div>
        : <Opts opts={opts} picked={picked} onPick={choose}><div className="rg-ask"><small>{play.turn.pick}</small>{picked === null ? <Hush quiet={quiet} /> : null}<p className="rg-q"><Zh>{said.zh}</Zh></p></div></Opts>}
      <Foot on={picked === null}>{picked === null ? <Btn wide onClick={() => choose(-1)}>{play.turn.unknown}<Kbd>0</Kbd></Btn> : <Next last={last} going={hold ? 0 : auto} onNext={onNext} />}</Foot>
    </div>
  );
}
/** 看着中文说。不方便出声、又凑得齐三句的，改成选。中途换主意都行；答案出来以后就不换了，换过去等于白送 */
function Speak(p: Of<Say>) {
  const { x, quiet, was } = p, [way, setWay] = useState<'pick' | 'self' | null>(was?.how ?? null);
  return x.opts && (way ?? (quiet.on ? 'pick' : 'self')) === 'pick' ? <Silent {...p} opts={x.opts} onOpen={() => setWay('pick')} /> : <Aloud {...p} onOpen={() => setWay('self')} />;
}

/* ---------- 词、说法 ---------- */
/** 大字、读音、这一截的意思，下面一行小的写它是什么说法、哪个词变来的。跟播放页点词出来的那张是一套摆法 */
export function Meaning({ f, children }: { f: Told; children?: ReactNode }) {
  const { of } = f;
  return (
    <div className="rg-word">
      <p className="ja" lang="ja">{f.ja}</p>
      {f.read ? <p className="read" lang="ja">{f.read}</p> : null}
      {f.zh ? <p className="mean"><Zh>{f.zh}</Zh></p> : null}
      {of ? <p className="of"><b lang="ja">{of.ja}</b>{of.read ? <span lang="ja">（{of.read}）</span> : null}{of.zh ? <Zh>{of.zh}</Zh> : null}</p> : null}
      {f.why ? <p className="why"><Zh>{f.why}</Zh></p> : null}
      {children}
    </div>
  );
}
/** 先放它在的那句，放完字才出来，它亮着；认识不认识，再揭开意思 */
function Vocab({ x, was, last, onAnswer, onNext, link }: Of<Word>) {
  const ear = useVoice(x), { said, on, face } = x, [ok, setOk] = useState<boolean | null>(was?.ok ?? null), [seen, setSeen] = useState(!!was || !said || !ear.can(said)), open = ok !== null, box = useSee<HTMLDivElement>(open);
  const it: Voice = { ja: face.ja, zh: '', kana: face.read ?? face.ja, recording: '' }, turn = useRef(0);
  // 放完了、放不出来，字都出来。只认最后点的那一下：放到一半又点了，等新的这遍放完
  const hear = () => { const n = ++turn.current; return (said ? ear.play('them', said) : ear.play('it', it)).then(() => { if (ear.alive.current && n === turn.current) setSeen(true); }); };
  useEffect(() => { if (!was && said) void hear(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const judge = (yes: boolean) => { if (ok === yes) return; setOk(yes); onAnswer({ ok: yes, how: 'self', kind: 'word', pace: ear.pace }); };
  useKeys({ ' ': () => void hear() });
  return (
    <>
      {/* 场合里常常就写着这个词的意思，不写 */}
      <Where x={x} />
      {said ? <Bubble x={x} p={said} k="them" me={x.clip?.lines[x.at]?.isMe} ear={ear} open={seen} bare={!open} on={seen ? on : undefined} onTap={() => void hear()} /> : null}
      {open ? <div ref={box}><Meaning f={face} /></div> : said ? null : <Meaning f={{ ja: face.ja }}>{ear.can(it) ? <button type="button" className="iconbtn" aria-label={common.hear(face.ja)} onClick={() => void hear()}><Volume2 size={22} /></button> : null}</Meaning>}
      {open ? link : null}
      <Foot on={`${seen}/${open}`}>{seen ? <Judge no={words.strange} yes={words.know} not={words.not.word} was={ok} last={last} onPick={judge} onNext={onNext} /> : <Btn big wide onClick={() => setSeen(true)}>{words.eye}</Btn>}</Foot>
    </>
  );
}

/* ---------- 对话 ---------- */
/** 换你说，走一遍：对方说的一句句放；轮到你是三秒的圈，走完停住等他点，再放示范。没有你的话的（广播），从头听到尾 */
function Role({ x, was, last, quiet, onAnswer, onNext, onSkip, link }: Of<Talk>) {
  const { clip, turns } = x, ear = useVoice(x), mine = turns.some((t) => t.me !== null), all = turns.flatMap((t) => [...t.them.map((i) => ({ i, me: false })), ...(t.me === null ? [] : [{ i: t.me, me: true }])]);
  const [n, setN] = useState(was ? all.length : 0), [asking, setAsking] = useState(true), [due, setDue] = useState(false), [held, setHeld] = useState(false), [open, setOpen] = useState(!!was), end = n >= all.length, now = all[n], l = now && clip.lines[now.i], foot = useRef<HTMLDivElement>(null);
  const secs = l ? secsFor(l, true) : 0;
  useEffect(() => { preload(clip.lines.map((y) => y.recording)); }, [clip]);
  // 一句放完，停一口气，下一句。轮到你的先走圈
  useEffect(() => {
    if (!now || held) return; let on = true, t = 0; const next = () => { t = window.setTimeout(() => { if (on) { setAsking(true); setDue(false); setN(n + 1); } }, 350); };
    if (now.me && asking) t = window.setTimeout(() => setDue(true), secs * 1000);
    else void ear.play(`l${now.i}`, clip.lines[now.i], { me: now.me }).then((ok) => { if (on && (ok || !document.hidden)) next(); });
    foot.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
    return () => { on = false; clearTimeout(t); };
  }, [n, asking, held]); // eslint-disable-line react-hooks/exhaustive-deps
  const judge = (ok: boolean) => { ear.stop(); onAnswer({ ok, how: 'self', kind: mine ? 'talk' : 'hear', pace: ear.pace }); if (mine) onNext(); else setOpen(true); }, turn = !!now?.me && asking, model = () => setAsking(false), hushed = mine && quiet.on;
  useKeys({ Enter: turn && !due && model, 1: end && !open && !hushed && (() => judge(false)), 2: end && !open && !hushed && (() => judge(true)) });
  return (
    <>
      <Where x={x} scene />
      {all.slice(0, n + 1).map((a, k) => (k === n && turn ? <Fragment key={k}><Ring secs={secs} round={k} going grave={plain(clip.id)} quiet={quiet.on} onTap={model}><Zh>{l!.zh}</Zh></Ring><Hush quiet={quiet} /></Fragment>
        : <Bubble key={k} x={x} p={clip.lines[a.i]} k={`l${a.i}`} me={a.me} at={a.i} ear={ear} open={a.me || open || (end && mine)} onTap={end ? undefined : () => {}} />))}
      {end ? <>{open && clip.todo ? <p className="wk-why"><Zh>{clip.todo}</Zh></p> : null}{link}</> : null}
      <div ref={foot} />
      <Foot on={`${end}/${turn}/${open}`}>{!end ? <div className="pair rg-pair"><Btn onClick={() => { ear.stop(); onSkip(); }}>{words.skip}</Btn>{turn ? <Btn big kind={due ? 'primary' : 'secondary'} data-main={due || undefined} onClick={model}>{words.model}</Btn> : <Btn big onClick={() => { if (!held) ear.stop(); setHeld(!held); }}>{held ? <Play size={20} fill="currentColor" aria-hidden="true" /> : <Pause size={20} fill="currentColor" aria-hidden="true" />}{held ? common.play : common.pause}</Btn>}</div> : open || hushed ? <Next last={last} onNext={onNext} /> : <div className="pair"><Btn big onClick={() => judge(false)}>{mine ? names.unsaid : names.lost}<Kbd>1</Kbd></Btn><Btn big onClick={() => judge(true)}>{mine ? names.saidIt : names.got}<Kbd>2</Kbd></Btn></div>}</Foot>
    </>
  );
}

/** 点了去哪：那段对话；没有对话的，写那一页的名字 */
export const toName = (x: Shown): string => (typeof x.to !== 'string' ? words.toClip : x.to.startsWith('/say') ? words.toSay : thing(x.unit!).name);
export const ToClip = ({ x, onGo }: { x: Shown; onGo(): void }) => <button type="button" className="rg-link" onClick={onGo}>{toName(x)}<ChevronRight size={18} aria-hidden="true" /></button>;
export default function Card({ x, ...p }: Of<Shown>) {
  const can = useCanSay();
  // 没有录音、手机也念不出来的一句，听不了：看着中文说
  if (x.how === 'ear') return !x.said.recording && !can && x.said.zh ? <Speak x={{ ...x, how: 'say' }} {...p} /> : <Listen x={x} {...p} />;
  return x.how === 'pick' ? <Choose x={x} {...p} /> : x.how === 'say' ? <Speak x={x} {...p} /> : x.how === 'word' ? <Vocab x={x} {...p} /> : <Role x={x} {...p} />;
}
