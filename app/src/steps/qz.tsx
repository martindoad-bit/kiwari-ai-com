/** 答题共用的零件：放音、选项、外框。问法快答、自测、题库、自测页都用。 */
import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Check, Eye, Play, RotateCcw, TriangleAlert, Volume2, X } from 'lucide-react';
import { BLOCKED, playOne, stopAll, useLoading, whyFailed } from '../audio';
import type { Phrase } from '../types';
import { Btn, IconBtn, Ja, Task, Words, type Along } from '../ui';
import { Kbd, SpeedBtn } from './practice';
import './qz.css';

/* ---------- 小工具 ---------- */
export const hasKana = (s: string) => /[ぁ-んァ-ヶ]/.test(s);

/** 每次进来换一个，配合题目编号当 seed */
export const useSalt = () => useState(() => String(Math.random()))[0];
/** 离开座位再回来的时间不算数，最多记一分钟 */
export const clampMs = (ms: number) => Math.round(Math.min(60000, Math.max(0, ms)));
export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} 秒`;

/* ---------- 放音 ---------- */
export type VoiceState = 'idle' | 'playing' | 'done' | 'failed';
/** 放录音，并记住现在是哪一条、放完没有、有没有放失败。被下一条打断的不算失败。 */
export function useVoice(rate: number) {
  const [now, set] = useState<{ key: string; state: VoiceState; why?: string }>({ key: '', state: 'idle' });
  /** 放完过的，换去放别的以后仍然显示「再听一遍」 */
  const [heard, setHeard] = useState<string[]>([]);
  const token = useRef(0);
  const speed = useRef(rate); speed.current = rate;
  /** true 放完了；false 没放出来；null 被打断 */
  const play = useCallback(async (recording: string, key: string, /** 不是点出来的：浏览器不让放时，回到「点一下，放录音」，不算出错 */ auto = false): Promise<boolean | null> => {
    const mine = ++token.current;
    set({ key, state: 'playing' });
    const ok = await playOne(recording, { rate: speed.current, key });
    if (mine !== token.current) return null;
    let why = ok ? null : whyFailed();
    if (auto && why === BLOCKED) why = null;
    // 没放完又没有原因，是被别的声音停下的，回到可以再点的样子
    set({ key, state: ok ? 'done' : why ? 'failed' : 'idle', why: why ?? undefined });
    if (ok) setHeard((h) => (h.includes(key) ? h : [...h, key]));
    return ok ? true : why ? false : null;
  }, []);
  useEffect(() => () => { token.current++; stopAll(); }, []);
  const stateOf = (key: string): VoiceState => (now.key === key && now.state !== 'idle' ? now.state : heard.includes(key) ? 'done' : 'idle');
  return { play, stateOf, why: now.why };
}
export type Voice = ReturnType<typeof useVoice>;

/* ---------- 画面 ---------- */
/** 一句台词，下面可以再跟一行说明。kana 写 'line' 的是题库：整句假名放在上面 */
export const Said = ({ p, kana, zh, children }: { p: Pick<Phrase, 'ja' | 'zh' | 'ruby'> & { kana?: string }; kana?: boolean | 'line'; zh?: boolean; children?: ReactNode }) => (
  <span className="qz-said"><Words p={p} kana={kana} zh={zh} />{children}</span>
);
/** 选项的字：日文标读音，中文照写 */
export const Choice = ({ text, ruby, ja, kana }: { text: string; ruby?: string; ja?: boolean; kana?: boolean }) => (ja || hasKana(text) ? <Ja p={{ ja: text, ruby }} kana={kana} /> : <span>{text}</span>);
interface FrameProps {
  title: string; /** 顶栏右边的倍速按钮 */ speed: number; sub?: string; progress?: Along & { label?: string };
  /** 做完了几题、一共几题。单独练时没有 progress，细线就只算这几题 */
  count?: [number, number]; /** 现在这一题也答完了 */ answered?: boolean;
  free?: boolean; onClose: () => void; foot?: ReactNode; children: ReactNode;
}
export const Frame = ({ title, speed, sub, progress, count, answered, free, onClose, foot, children }: FrameProps) => {
  const part = count ? (count[0] + (answered ? 1 : 0)) / Math.max(1, count[1]) : 0;
  return (
    <Task title={title} sub={[progress?.label, sub].filter(Boolean).join('，')} along={progress ? { ...progress, part } : count ? { at: 1, of: 1, part } : undefined} onClose={onClose} closeIcon={free ? 'back' : 'x'} right={<SpeedBtn speed={speed} />} foot={foot}>
      {children}
    </Task>
  );
};

/** 场合：播放前就要看得到 */
export const Place = ({ children }: { children: ReactNode }) => <p className="qz-place">{children}</p>;

interface ListenProps {
  voice: Voice; /** 这条录音在 voice 里的名字 */ name: string; onPlay: () => void;
  /** 放不出来时「看原文作答」；不给就只有「再试一次」 */
  onPeek?: () => void;
  /** 答完（或看原文）以后显示的台词。没有就显示放音状态 */
  children?: ReactNode;
  btnRef?: Ref<HTMLButtonElement>;
}
const PLAY_TEXT: Record<VoiceState, string> = { idle: '点一下，放录音', playing: '正在放…', done: '放完了', failed: '没放出来' };
export const Listen = ({ voice, name, onPlay, onPeek, children, btnRef }: ListenProps) => {
  const state = voice.stateOf(name), loading = useLoading();
  const Icon = state === 'playing' ? Volume2 : state === 'done' ? RotateCcw : state === 'failed' ? TriangleAlert : Play;
  return (
    <div className="card qz-listen" data-state={state}>
      <div className="qz-listen-row">
        <button type="button" className="qz-playbtn" onClick={onPlay} ref={btnRef} aria-label={state === 'idle' ? '放录音' : state === 'playing' ? '正在放，点一下从头放' : state === 'failed' ? '再试一次' : '再听一遍'}><Icon size={28} /></button>
        <div className="qz-listen-tx">{children ?? <span className="qz-listen-state" aria-live="polite">{state === 'playing' && loading ? '录音加载中…' : PLAY_TEXT[state]}</span>}</div>
      </div>
      {state === 'failed' ? (
        <div className="qz-fail" role="alert">
          <p className="small">{voice.why ?? '录音没放出来'}</p>
          <div className="row">
            <Btn small onClick={onPlay}><RotateCcw size={18} />再试一次</Btn>
            {onPeek ? <Btn small kind="text" onClick={onPeek}><Eye size={18} />看原文答</Btn> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};

/** 小的放音按钮，用在示范、错句列表里。space：空格也是它，旁边写上 */
export const MiniPlay = ({ state, onPlay, label, space }: { state: VoiceState; onPlay: () => void; label: string; space?: boolean }) => (
  <>{space ? <Kbd>空格</Kbd> : null}<IconBtn className="qz-mini" label={state === 'playing' ? '正在放' : state === 'failed' ? '没放出来，再试一次' : label} data-state={state} onClick={onPlay}>
    {state === 'failed' ? <TriangleAlert size={20} /> : <Volume2 size={20} />}
  </IconBtn></>
);

export interface Opt { text: string; right: boolean; ruby?: string; /** 答完才显示的中文 */ zh?: string; ja?: boolean; recording?: string }
interface ChoicesProps {
  opts: Opt[]; picked: number | null; onPick: (i: number) => void;
  /** 还没放完：先占好位置，不给看 */
  covered?: boolean;
  /** 标读音。从一开始就标着，答完不会突然长高 */
  kana?: boolean;
  voice?: Voice;
}
export const Choices = ({ opts, picked, onPick, covered, kana, voice }: ChoicesProps) => (
  <ul className="qz-opts">
    {opts.map((o, i) => {
      const words = <Choice {...o} kana={kana} />;
      if (picked === null) return (
        <li key={i}><button type="button" className="qz-opt" data-covered={covered || undefined} disabled={covered} aria-hidden={covered || undefined} onClick={() => onPick(i)}>{words}<Kbd>{i + 1}</Kbd></button></li>
      );
      const st = o.right ? 'right' : i === picked ? 'wrong' : 'rest';
      return (
        <li key={i} className="qz-opt" data-state={st}>
          {st === 'right' ? <Check size={22} aria-hidden="true" /> : st === 'wrong' ? <X size={22} aria-hidden="true" /> : null}
          <span className="qz-opt-tx">{words}{o.zh && o.zh !== o.text ? <small>{o.zh}</small> : null}</span>
          {st !== 'rest' ? <em className={o.zh ? 'vh' : undefined}>{st === 'wrong' ? '你选的' : i === picked ? '选对了' : '正确答案'}</em> : null}
          {o.right && o.recording && voice ? <MiniPlay state={voice.stateOf('answer')} label="听正确答案" onPlay={() => void voice.play(o.recording!, 'answer')} /> : null}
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

/** 答完以后把焦点放到主按钮上，键盘按回车就能往下走。答错了，原来那句和正确答案都要看得到：屏幕放不下，先收起没选的那个选项，再滚到位 */
export function useAfter(answered: boolean) {
  const main = useRef<HTMLButtonElement>(null);
  const info = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!answered) return;
    main.current?.focus({ preventScroll: true });
    const box = info.current?.closest('.taskbody'); if (!box) return;
    const said = box.querySelector('.qz-listen'), right = box.querySelector('.qz-opt[data-state=wrong]') ? box.querySelector('.qz-opt[data-state=right]') : null;
    if (!said || !right) { info.current?.scrollIntoView({ block: 'nearest' }); return; }
    const b = box.getBoundingClientRect(), room = b.height - 20, span = () => right.getBoundingClientRect().bottom - said.getBoundingClientRect().top;
    if (span() > room) box.querySelector('.qz-opts')?.setAttribute('data-tight', '');
    const low = right.getBoundingClientRect().bottom - b.bottom + 10, top = said.getBoundingClientRect().top - b.top - 10;
    // 两头都放得下：滚到正确答案露出来就停；放不下，先保住正确答案
    if (low > 0) box.scrollBy(0, low); else if (top < 0) box.scrollBy(0, top);
  }, [answered]);
  return { main, info };
}
/** 换到下一题：回到最上面。不返回东西：新的 Chrome 里 scrollTo 会返回 Promise，被 useEffect 当成清理函数就白屏了 */
export const toTop = (el: HTMLElement | null) => { el?.closest('.taskbody')?.scrollTo(0, 0); };
/** 答题前底部放「再听一遍」：手边就能重放，答完换成主按钮时高度也不变 */
export const Replay = ({ voice, onClick }: { voice: Voice; onClick: () => void }) => { const st = voice.stateOf('q'); return <Btn wide onClick={onClick}>{st === 'idle' ? '放录音' : st === 'failed' ? '再试一次' : '再听一遍'}<Kbd>空格</Kbd></Btn>; };
/** Btn 不转发 ref，主按钮要拿焦点，所以单独写一个同样式的 */
export const MainBtn = ({ children, onClick, r, disabled }: { children: ReactNode; onClick: () => void; r?: Ref<HTMLButtonElement>; disabled?: boolean }) => (
  <button type="button" className="btn primary wide" onClick={onClick} ref={r} disabled={disabled} data-main>{children}</button>
);
