// 【系统：页·单词】四页共用的：读词库、出声、记一回、一个词的样子。先读 docs/系统.md。
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { BLOCKED, canSay, hush, rateNow, readyToSay, say, stopOthers, useCanSay, whyFailed } from '../audio';
import { common, quiz, vocab as words } from '../copy';
import { dayNo } from '../engine/day';
import { gap, next } from '../memory';
import { spoken, useEar } from '../steps/ear';
import { getMem, updateMem, useLearn, type Grade } from '../store';
import { Failed, Ja, Loading, toast, Zh } from '../ui';
import { picking } from '../ui/pick';
import { useOnline } from '../world/saved';
import { getVocab, type BookRow, type Saying, type State, type Vocab, type Word } from '.';
import './vocab.css';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const today = () => dayNo(Date.now());

/* ---------- 读词库 ---------- */
/** 没读到的：说清楚，能再试；没网的时候网回来了自己再读一次 */
export function useVocab(): { all: Vocab | null; wait: ReactNode } {
  const [all, set] = useState<Vocab | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0), online = useOnline();
  useEffect(() => { let on = true; setBad(false); getVocab().then((x) => { if (on) set(x); }, () => { if (on) setBad(true); }); return () => { on = false; }; }, [n]);
  useEffect(() => { if (online && bad) setN(n + 1); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  return { all, wait: all ? null : bad ? <Failed retry={() => setN(n + 1)} text={online ? undefined : words.off} /> : <Loading /> };
}
/** 今天是第几天。开着跨过换天的时候（早上 4 点），切走了再回来，都看一眼 */
export function useDay(): number {
  const [day, set] = useState(today);
  useEffect(() => {
    const look = () => set(today()), t = setInterval(look, 30_000); document.addEventListener('visibilitychange', look); addEventListener('pageshow', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); removeEventListener('pageshow', look); };
  }, []);
  return day;
}

/* ---------- 记 ---------- */
/** 记一回。key 带着 w:。同一天只认头一回，那是【记忆曲线】管的 */
export const mark = (key: string, g: Grade, k: string): void => updateMem((b) => { const was = b.items[key], now = next(was, g, today(), k); return now === was ? b : { ...b, items: { ...b.items, [key]: now } }; });
/** 这么答，几天后再来 */
export const daysOf = (key: string, g: Grade): number => gap(getMem().items[key], g, today());

/* ---------- 出声 ---------- */
/** 不方便出声：这回打开 App 期间都算，关了就忘。不自己放声音，也不出听音的题 */
let quiet = false;
export const isQuiet = () => quiet;
export function useQuiet(): [boolean, () => void] { const [on, set] = useState(quiet); return [on, () => { quiet = !on; set(quiet); if (quiet) { hush(); stopOthers(); } }]; }

type Said = Pick<Saying, 'ja' | 'kana' | 'recording'>;
export interface Sound {
  /** 放得了：有录音，或者手机念得出日语。null 是还在问手机 */
  can(p: Said): boolean | null;
  /** 没有录音，是手机在念 */
  phone(p: Said): boolean;
  on(k: string): boolean;
  /** 放一句。auto：自己放的，浏览器没让放就算了，等他点。放不出来的给 false */
  play(k: string, p: Said, auto?: boolean): Promise<boolean>;
  /** 一句接一句，中间停一口气；被打断了就不往下放 */
  run(xs: [k: string, p: Said][]): Promise<void>;
  stop(): void;
}
/** 两句中间停一口气（毫秒） */
const GAP = 450;
/** 离开这一页就停。底下小播放条在放的对话不归这里管 */
export function useSound(): Sound {
  const ear = useEar(), now = useCanSay(), [asked, setAsked] = useState(now), alive = useRef(true), turn = useRef(0), phone = now || (asked ? false : null);
  // 有的手机过一会儿才把声音列出来，等它一下
  useEffect(() => { let on = true; void canSay().then(() => { if (on) setAsked(true); }); return () => { on = false; }; }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; turn.current++; hush(); stopOthers(); }; }, []);
  /** 放完了 done，被打断 cut，放不出来 failed */
  const one = async (k: string, p: Said, auto?: boolean): Promise<'done' | 'cut' | 'failed'> => {
    if (!p.recording && !phone) return 'failed';
    if (await ear.play(k, p, { quiet: true })) return 'done';
    const why = p.recording ? whyFailed() : null; if (!alive.current || !why) return 'cut';
    if (why === BLOCKED) { if (!auto) toast(why); return 'cut'; }
    // 录音没读到的，手机念得出就让手机念
    if (phone) return await say(spoken(p), k, 0.9 * rateNow()) ? 'done' : 'cut';
    if (!auto) toast(why); return 'failed';
  };
  return {
    can: (p) => !!p.recording || phone, phone: (p) => !p.recording && !!phone, on: ear.on,
    play: async (k, p, auto) => { turn.current++; return await one(k, p, auto) !== 'failed'; },
    run: async (xs) => { const me = ++turn.current; for (const [i, [k, p]] of xs.entries()) { if (i) await new Promise((r) => setTimeout(r, GAP)); if (turn.current !== me || !alive.current || await one(k, p, true) !== 'done') return; } },
    stop: () => { turn.current++; ear.stop(); },
  };
}
/** iPhone 只让点过一次的页面自己开口念：要靠手机念的，在点按里先叫醒它 */
export const wake = (xs: Said[]) => { if (xs.some((x) => !x.recording)) readyToSay(); };
export const Mute = ({ children }: { children: string }) => <p className="vc-mute" role="status"><VolumeX size={20} aria-hidden="true" /><span><Zh>{children}</Zh></span></p>;

/* ---------- 一个词 ---------- */
/** 学到哪了的小签。没学过的不写：一排都是，就看不见学过的了 */
export const StateTag = ({ state }: { state: State }) => (state === 'new' ? null : <em className="vc-tag" data-state={state}>{state === 'mastered' ? common.names.known : common.names.learning}</em>);
/** 一本的小签：新词从这本里出 ／ 一个没学的都不剩了 */
export const BookTag = ({ r }: { r: Pick<BookRow, 'on' | 'done'> }) => (r.on || r.done ? <em className="vc-tag book" data-state={r.done ? 'mastered' : 'learning'}>{r.done ? words.books.done : words.books.on}</em> : null);
/** 一条：深的是掌握了的，浅的是学过的 */
export const Bar = ({ seen, mastered, all }: { seen: number; mastered: number; all: number }) => <span className="vc-bar" aria-hidden="true"><i style={{ width: `${(seen / all) * 100}%` }} /><b style={{ width: `${(mastered / all) * 100}%` }} /></span>;

/** 揭开以后，一张卡：写法、读音、意思，一两句说明，最下面是它在的那一句（点哪儿都是放；放不出来的没有喇叭，也点不动）。跟【答题】揭晓的那张一个样子。children 接在例句下面 */
export function WordFace({ w, sound, children }: { w: Word; sound: Sound; children?: ReactNode }) {
  const { kana } = useLearn().prefs, { ex } = w, can = !!sound.can(ex), on = sound.on('ex'), tap = () => { if (on) sound.stop(); else void sound.play('ex', ex); };
  return (
    <div className="box vc-face">
      <div className="vc-word">
        <p className="ja"><Ja p={w} /></p>
        {w.kana !== w.ja && /[一-鿿々0-9]/.test(w.ja) ? <p className="read" lang="ja">{w.kana}</p> : null}
        <p className="mean"><Zh>{w.zh}</Zh></p>
        {sound.phone(w) ? <small>{common.sound.phone}</small> : null}
        {sound.can(w) ? <button type="button" className={cx('vc-horn', sound.on('w') && 'on')} aria-label={common.hear(w.ja)} onClick={() => void sound.play('w', w)}><Volume2 size={24} aria-hidden="true" /></button> : null}
      </div>
      {w.note ? <p className="vc-note"><Zh>{w.note}</Zh></p> : null}
      {/* 用 div 不用 button：字要能选中复制 */}
      <div role={can ? 'button' : undefined} tabIndex={can ? 0 : undefined} className={cx('vc-row', on && 'on')} onClick={(e) => { if (can && !picking(e)) tap(); }} onKeyDown={(e) => { if (can && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) tap(); } }}>
        {can ? <span className="vc-horn" aria-hidden="true"><Volume2 size={21} /></span> : null}
        <span className="vc-tx"><Ja p={ex} kana={kana} /><span className="zh"><Zh>{ex.zh}</Zh></span>{sound.phone(ex) ? <small>{common.sound.phone}</small> : null}</span>
      </div>
      {children}
    </div>
  );
}
/** 「下次复习：3 天后」 */
export const backOf = (days: number): string => quiz.back(Math.max(0, days));
