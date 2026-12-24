/** 一问一答、做题共用的零件：放音、听的那张卡、选项、底下三个按钮 */
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, Gauge, MessageCircleQuestion, RotateCcw, Square, TriangleAlert, Volume2, X } from 'lucide-react';
import { BLOCKED, playOne, stopAll, useLoading, whyFailed } from '../audio';
import { slower } from '../audio/timing';
import { common, lines, practice } from '../copy';
import type { NewNote } from '../notes';
import { KeepIcon } from '../pages/ca-kit';
import type { Phrase } from '../types';
import { IconBtn, Ja, Words, Zh } from '../ui';
import type { Home } from './home';
import { JaTap, useLook } from './Look';
import { cx, Kbd } from './practice';
import { ToolBtn } from './SayLine';
import { Cloth } from './show';
import './qz.css';

/* ---------- 小工具 ---------- */
export const hasKana = (s: string) => /[ぁ-んァ-ヶ]/.test(s);
/** 每次进来换一个，配合题目编号当 seed */
export const useSalt = () => useState(() => String(Math.random()))[0];
/** 离开座位再回来的时间不算数，最多记一分钟 */
export const clampMs = (ms: number) => Math.round(Math.min(60000, Math.max(0, ms)));

/* ---------- 放音 ---------- */
export type VoiceState = 'idle' | 'playing' | 'done' | 'failed';
/** 放录音，并记住现在是哪一条、放完没有、有没有放失败。被下一条打断的不算失败 */
export function useVoice(rate: number) {
  const [now, set] = useState<{ key: string; state: VoiceState; why?: string; slow?: boolean }>({ key: '', state: 'idle' });
  /** 放完过的 */
  const [heard, setHeard] = useState<string[]>([]);
  const token = useRef(0), speed = useRef(rate); speed.current = rate;
  /** true 放完了；false 没放出来；null 被打断。auto：不是点出来的，浏览器不让放时，回到能点的样子，不算出错 */
  const play = useCallback(async (recording: string, key: string, o: { auto?: boolean; slow?: boolean } = {}): Promise<boolean | null> => {
    const mine = ++token.current;
    set({ key, state: 'playing', slow: o.slow });
    const ok = await playOne(recording, { rate: o.slow ? slower(speed.current) : speed.current, key });
    if (mine !== token.current) return null;
    let why = ok ? null : whyFailed();
    if (o.auto && why === BLOCKED) why = null;
    set({ key, state: ok ? 'done' : why ? 'failed' : 'idle', why: why ?? undefined });
    if (ok) setHeard((h) => (h.includes(key) ? h : [...h, key]));
    return ok ? true : why ? false : null;
  }, []);
  const stop = useCallback(() => { token.current++; stopAll(); set((n) => (n.state === 'playing' ? { ...n, state: 'idle' } : n)); }, []);
  useEffect(() => () => { token.current++; stopAll(); }, []);
  const stateOf = (key: string): VoiceState => (now.key === key && now.state !== 'idle' ? now.state : heard.includes(key) ? 'done' : 'idle');
  return { play, stop, stateOf, slow: !!now.slow && now.state === 'playing' };
}
export type Voice = ReturnType<typeof useVoice>;

/* ---------- 一句话 ---------- */
/** 一句，下面可以再跟一行说明。给了 home 的，词能点。kana 写 'line' 的是题库：整句假名放在上面 */
export const Said = ({ p, kana, zh, home, children }: { p: Pick<Phrase, 'ja' | 'zh' | 'ruby'> & { kana?: string }; kana?: boolean | 'line'; zh?: boolean; home?: Home; children?: ReactNode }) => (
  <span className="qz-said">{home ? <><JaTap home={home} kana={kana ?? false} />{zh ? <span className="zh"><Zh>{p.zh}</Zh></span> : null}</> : <Words p={p} kana={kana} zh={zh} />}{children}</span>
);
/** 选项的字：日文标读音，中文照写 */
export const Choice = ({ text, ruby, ja, kana }: { text: string; ruby?: string; ja?: boolean; kana?: boolean }) => (ja || hasKana(text) ? <Ja p={{ ja: text, ruby }} kana={kana} /> : <Zh>{text}</Zh>);
/** 场合：放之前就看得到 */
export const Place = ({ children }: { children: ReactNode }) => <p className="qz-place">{children}</p>;

const words = practice.sound;
interface EarProps {
  voice: Voice; /** 这条录音在 voice 里的名字 */ name: string;
  p: Pick<Phrase, 'ja' | 'zh' | 'ruby'> & { kana?: string }; kana: boolean | 'line'; home: Home;
  /** 掀开了没有：日文、中文分开 */
  ja: boolean; zh: boolean; onJa(on: boolean): void; onZh?(on: boolean): void;
  /** 去问文桑之前：上面会写着这一句，等于掀开了 */
  onAsk(): void;
  onPlay(slow?: boolean): void;
  note?: NewNote; children?: ReactNode; btnRef?: Ref<HTMLButtonElement>;
}
/** 听的那张卡：点一下放，字盖着；底下是放慢、掀开、看意思，都可以不碰 */
export function Ear({ voice, name, p, kana, home, ja, zh, onJa, onZh, onAsk, onPlay, note, children, btnRef }: EarProps) {
  const look = useLook(), state = voice.stateOf(name), loading = useLoading(), on = state === 'playing';
  return (
    <div className="card qz-ear" data-state={state}>
      <div className="qz-ear-row">
        <button type="button" className="qz-play" ref={btnRef} aria-label={on ? words.playing : state === 'done' ? practice.again : state === 'failed' ? common.retry : words.play} onClick={() => (on ? voice.stop() : onPlay())}>
          {on ? <Square size={22} fill="currentColor" /> : state === 'failed' ? <TriangleAlert size={26} /> : <Volume2 size={28} />}
        </button>
        <div className="qz-ear-tx">
          {ja ? <Said p={p} kana={kana} zh={zh} home={home} /> : <><Cloth p={p} label={words.covered} />{zh ? <span className="qz-zh"><Zh>{p.zh}</Zh></span> : null}</>}
          <span className="vh" aria-live="polite">{on ? words.playing : ''}</span>
        </div>
        {note ? <KeepIcon note={note} /> : null}
      </div>
      {state === 'failed' ? <p className="qz-fail" role="alert">{words.failed}</p> : on && loading ? <p className="qz-fail">{common.sound.loading}</p> : null}
      <div className="cmp-row">
        <ToolBtn icon={Gauge} on={on && voice.slow} onClick={() => onPlay(true)}>{words.slow}</ToolBtn>
        <ToolBtn icon={ja ? EyeOff : Eye} onClick={() => onJa(!ja)}>{ja ? words.shut : words.open}</ToolBtn>
        {onZh ? <button type="button" className="cmp-btn" aria-pressed={zh} onClick={() => onZh(!zh)}><b className="qz-cn" aria-hidden="true">{common.zh[0]}</b><span>{words.meaning}</span></button> : null}
        {children}
        <ToolBtn icon={MessageCircleQuestion} badge="AI" onClick={() => { onAsk(); look.ask(home); }}>{lines.tools.ask}</ToolBtn>
      </div>
    </div>
  );
}

/** 小的放音按钮，用在示范、一列句子里 */
export const MiniPlay = ({ state, onPlay, label }: { state: VoiceState; onPlay: () => void; label: string }) => (
  <IconBtn className="qz-mini" label={state === 'playing' ? words.playing : state === 'failed' ? `${words.failed} · ${label}` : label} data-state={state} onClick={onPlay}>
    {state === 'failed' ? <TriangleAlert size={20} /> : <Volume2 size={20} />}
  </IconBtn>
);

/* ---------- 选项 ---------- */
export interface Opt { text: string; right: boolean; ruby?: string; /** 选完才给的中文 */ zh?: string; ja?: boolean; recording?: string }
interface ChoicesProps { opts: Opt[]; picked: number | null; onPick: (i: number) => void; /** 选完以后，日文的选项也能点词 */ homeOf?: (o: Opt) => Home | undefined; /** 标读音。从一开始就标着，选完不会突然长高 */ kana?: boolean; voice?: Voice }
const quiz = practice.quiz;
export const Choices = ({ opts, picked, onPick, homeOf, kana, voice }: ChoicesProps) => (
  <ul className="qz-opts">
    {opts.map((o, i) => {
      const h = picked === null ? undefined : homeOf?.(o), text = h ? <JaTap home={h} kana={!!kana} /> : <Choice {...o} kana={kana} />;
      if (picked === null) return <li key={i}><button type="button" className="qz-opt" onClick={() => onPick(i)}>{text}<Kbd>{i + 1}</Kbd></button></li>;
      const st = o.right ? 'right' : i === picked ? 'wrong' : 'rest';
      return (
        <li key={i} className="qz-opt" data-state={st}>
          {st === 'right' ? <Check size={22} aria-hidden="true" /> : st === 'wrong' ? <X size={22} aria-hidden="true" /> : null}
          <span className="qz-opt-tx">{text}{o.zh && o.zh !== o.text ? <small><Zh>{o.zh}</Zh></small> : null}</span>
          {st !== 'rest' ? <em className={o.zh ? 'vh' : undefined}>{st === 'wrong' ? quiz.yours : i === picked ? quiz.picked : quiz.answer}</em> : null}
          {o.right && o.recording && voice ? <MiniPlay state={voice.stateOf('answer')} label={quiz.hearAnswer} onPlay={() => void voice.play(o.recording!, 'answer')} /> : null}
        </li>
      );
    })}
  </ul>
);
/** 问题那一行，答完在原地变成对错，下面的选项不会跳 */
export const Prompt = ({ children, ok, note }: { children: ReactNode; ok?: boolean | null; note?: ReactNode }) => (
  <p className="qz-prompt" data-ok={ok ?? undefined} role="status">
    {ok === true ? <Check size={20} aria-hidden="true" /> : ok === false ? <X size={20} aria-hidden="true" /> : null}
    <span>{children}</span>{note ? <small>{note}</small> : null}
  </p>
);

/* ---------- 底下三个按钮 ---------- */
/** 往回、再听、往下。一直在，什么时候都能点。strong：往下那个是绿的 */
export const Steer = ({ prev, prevLabel, again, againLabel = practice.again, next, nextLabel, strong = true }: { prev?: () => void; prevLabel: string; again?: () => void; againLabel?: string; next: () => void; nextLabel: string; strong?: boolean }) => (
  <div className={cx('qz-steer', !again && 'two')}>
    <button type="button" className="btn secondary" aria-label={prevLabel} title={prevLabel} disabled={!prev} onClick={prev}><ChevronLeft size={22} aria-hidden="true" /></button>
    {again ? <button type="button" className="btn secondary" onClick={again}><RotateCcw size={18} aria-hidden="true" />{againLabel}</button> : null}
    <button type="button" className={cx('btn', strong ? 'primary' : 'secondary')} onClick={next}>{nextLabel}<ChevronRight size={20} aria-hidden="true" /></button>
  </div>
);
/** 换到下一题：回到最上面。不返回东西：新的 Chrome 里 scrollTo 会返回 Promise，被 useEffect 当成清理函数就白屏了 */
export const toTop = (el: HTMLElement | null) => { el?.closest('.taskbody')?.scrollTo(0, 0); };
