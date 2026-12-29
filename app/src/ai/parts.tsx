/** 文桑的界面零件：头像、小牌、发出去之前说清、在等、没答上来、AI 写的一句日文；麦克风那一头（useEar） */
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { earOf, hush, playOne, rateNow, say, stopAll, useCanSay, useDictation, usePlaying, useSaying, whyFailed, type Dictation } from '../audio';
import { canHear, hear, useCloud, type Why } from '../cloud';
import { ai, common, voice } from '../copy';
import { sceneNoOf } from '../engine';
import { FLAGS } from '../flags';
import { useLearn } from '../store';
import { grave as sober } from '../world';
import { Btn, Ja, toast, Zh } from '../ui';
import { KeepTool } from '../pages/ca-kit';
import type { NewNote } from '../notes';
import type { Clip, Line as LineOf } from '../types';
import type { AiError } from './client';
import { agree } from './consent';
import { pieces, voiceOf, type Ja as JaText } from './ja';
import type { Fix } from './read';
import './parts.css';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/** 名字旁边的小牌：一眼看出是 AI */
export const Badge = () => <i className="wen-ai">{ai.badge}</i>;
/** 文桑的头像，角上挂着小牌。grave：出事、报警的场合，不放玩偶，写一个字 */
export const WenFace = ({ grave, big, bare }: { grave?: boolean; big?: boolean; /** 旁边写着名字和小牌，角上不用再挂 */ bare?: boolean }) => (
  <span className={cx('wen-face', big && 'big')} role="img" aria-label={ai.who}>{grave ? <b aria-hidden="true">{ai.mark}</b> : <img src="./art/wen-face.webp" alt="" />}{bare ? null : <Badge />}</span>
);
/** 看病、出事的地方：只说正事（不开玩笑、不下诊断、不说药量）。放不放玩偶另看 soberAt */
export const graveAt = (clip: string | undefined) => !!clip && [5, 8].includes(sceneNoOf(clip.split('~')[0]));
/** 出事、报警的地方：文桑也不放头像 */
export const soberAt = (clip: string | undefined) => !!clip && sober(clip.split('~')[0]);

/** 手机念这一句。没有日语声音的手机不出 */
export function Say({ j, className }: { j: Pick<JaText, 'ja' | 'read'>; className?: string }) {
  const can = useCanSay(), on = useSaying() === j.ja;
  if (!can) return null;
  return <button type="button" className={cx('wen-say', on && 'on', className)} aria-label={(on ? common.stopHear : common.hear)(j.ja)} onClick={() => (on ? hush() : say(voiceOf(j as JaText), j.ja))}><span>{on ? <Square size={14} fill="currentColor" /> : <Volume2 size={19} />}</span></button>;
}
/** 对话里原来的录音，照他拨的快慢 */
export function Rec({ line: { recording, ja, isMe }, clip }: { line: Pick<LineOf, 'recording' | 'ja' | 'isMe'>; clip: Pick<Clip, 'pace'> | null }) {
  const rate = rateNow(clip, isMe);
  const key = `wen:${recording}`, on = usePlaying() === key;
  const hear = () => { if (on) { stopAll(); return; } hush(); void playOne(recording, { key, rate }).then((ok) => { const why = whyFailed(); if (!ok && why) toast(why); }); };
  return <button type="button" className={cx('wen-say', on && 'on')} aria-label={(on ? common.stopHear : common.hear)(ja)} onClick={(e) => { e.stopPropagation(); hear(); }}><span>{on ? <Square size={14} fill="currentColor" /> : <Volume2 size={19} />}</span></button>;
}
/** 落款 */
export const Signed = () => <small className="wen-by">{ai.written}</small>;

/** 一句日文，照用户的开关标读音，下面是中文 */
export function Line({ j, zh, children }: { j: JaText; zh?: string; children?: ReactNode }) {
  const { kana } = useLearn().prefs;
  return <div className="wen-line"><Say j={j} /><div><p><Ja p={{ ja: j.ja, ruby: j.ruby }} kana={kana} /></p>{zh ? <p className="zh"><Zh>{zh}</Zh></p> : null}{children}</div></div>;
}
/** 中文的回答，里面的日文点了能听 */
export function Prose({ text }: { text: string }) {
  const { kana } = useLearn().prefs, can = useCanSay(), on = useSaying();
  return (
    <div className="wen-prose">{text.split('\n').map((l, i) => {
      const dot = /^\s*・/.test(l);
      return <p key={i} className={dot ? 'dot' : undefined}>{pieces(dot ? l.replace(/^\s*・\s*/, '') : l).map((x, k) => {
        if ('zh' in x) return <Fragment key={k}>{x.zh}</Fragment>;
        const word = <Ja p={{ ja: x.ja.ja, ruby: x.ja.ruby }} kana={kana} />, body = x.quoted ? <>「{word}」</> : word;
        return can ? <button key={k} type="button" className={cx('wen-word', on === x.ja.ja && 'on')} aria-label={common.hear(x.ja.ja)} onClick={() => (on === x.ja.ja ? hush() : say(voiceOf(x.ja), x.ja.ja))}>{body}</button> : <span key={k}>{body}</span>;
      })}</p>;
    })}</div>
  );
}

/** 值得改的几处：他说的 → 更自然的，为什么，能收藏 */
export const Fixes = ({ fixes, mine, note }: { fixes: Fix[]; /** 「你说的」「你讲的」 */ mine: string; note: (f: Fix) => NewNote }) => (
  <ul className="card wen-fixes">{fixes.map((f, i) => (
    <li key={i}><p className="was"><small>{mine}</small><span lang="ja">{f.said}</span></p><Line j={f.better} zh={f.zh}><p className="why"><Zh>{f.why}</Zh></p><KeepTool note={note(f)} /></Line></li>
  ))}</ul>
);
/** 第一次发出去之前，一句话说清楚 */
export const Consent = ({ onOk, onNo }: { onOk(): void; onNo(): void; title?: false }) => (
  <section className="wen-ok">
    <p><Zh>{ai.consent.about}</Zh></p>
    <div className="pair"><Btn onClick={onNo}>{ai.consent.no}</Btn><Btn kind="primary" onClick={() => { agree(); onOk(); }}>{ai.consent.ok}</Btn></div>
  </section>
);
export const Waiting = ({ text = ai.waiting, onStop }: { text?: string; onStop(): void }) => <div className="wen-wait" role="status"><span aria-hidden="true"><i /><i /><i /></span><p>{text}</p><Btn kind="text" onClick={onStop}>{ai.stop}</Btn></div>;
/** 没答上来：只说怎么了，绝不给结论 */
export const Oops = ({ e, onRetry }: { e: AiError; onRetry(): void }) => <div className="wen-bad" role="alert"><p>{ai.errors[e.why]}</p><Btn small onClick={onRetry}>{ai.retry}</Btn></div>;

/** iPhone 的键盘盖在页面上面，底下的框会被挡住：整个框只占键盘上面那一截。after：高度变了以后再做什么 */
export function useAboveKeys(ref: RefObject<HTMLElement | null>, outer: string, after?: () => void) {
  const last = useRef(after); last.current = after;
  useEffect(() => {
    const v = window.visualViewport, el = ref.current?.closest<HTMLElement>(outer); if (!v || !el) return;
    const fit = () => { const kb = v.scale < 1.05 && innerHeight - v.height > 120; el.classList.toggle('kb', kb); el.style.top = kb ? `${v.offsetTop}px` : ''; el.style.height = kb ? `${v.height}px` : ''; last.current?.(); };
    v.addEventListener('resize', fit); v.addEventListener('scroll', fit);
    return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
/** 框跟着字长高，不用在小框里翻 */
export function useGrow(box: RefObject<HTMLTextAreaElement | null>, text: string) {
  // 量之前先缩一下，整页会跟着往上跳：滚到哪，量完放回哪
  useEffect(() => { const b = box.current; if (!b) return; const page = b.closest('.taskbody'), y = page?.scrollTop ?? 0; b.style.height = 'auto'; b.style.height = `${b.scrollHeight + 2}px`; if (page && page.scrollTop !== y) page.scrollTop = y; }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
}

/* ---------- 说话变成字：和文桑聊、复述共用 ---------- */

/** 说过一次「声音会交给谁」就不再说。换了一家在听，再说一次 */
const TOLD = { phone: 'kiwari.wen.mic', cloud: 'kiwari.wen.mic.cloud' };
const has = (k: string) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const onNet = (f: () => void) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; };
/** 开麦开了这么久（毫秒）还没好，多半是他在看「允许用麦克风」。平常半秒就好，不闪这一句 */
const ASK = 700;
/** 这次打开网页以后，麦克风开成过没有：开成过就不是在等他点允许 */
let heardOnce = false;
const allowed = async () => { try { return heardOnce || (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state === 'granted'; } catch { return heardOnce; } };

export interface Ear extends Dictation {
  /** 按钮现在是哪个意思：idle 点了开始说 ／ on 点了说完 ／ wait 在认。给 Settle 用 */
  phase: 'idle' | 'on' | 'wait';
  /** 写给他看的一句：在听、在认、没听到……没什么要说的是 null */
  line: string | null;
  /** 那一句是没弄成 */
  bad: boolean;
  /** 声音交给谁：Apple、Google、Microsoft，走云的是 Cloudflare */
  by: string;
  /** 交给这一家，以前写给他看过 */
  told: boolean;
}
/** 写给他看的那一句。why：录音传上去没成，云说的原因；asking：八成在等他点允许。没连上网和没听到是两回事，份用完了、那边没弄好也不能说成没网 */
export function lineOf({ state, error, via }: Pick<Dictation, 'state' | 'error' | 'via'>, why: Why | null, asking: boolean, words: { denied: string; failed: string }): string | null {
  if (error === 'denied') return words.denied;
  if (error) return state !== 'unheard' || (why && why !== 'net') ? words.failed : why ? voice.net : voice.none;
  return state === 'listening' ? (via === 'cloud' ? voice.onCloud : voice.on) : state === 'thinking' ? voice.wait : state === 'opening' && asking ? common.mic.asking : null;
}
/** 登录了走云，不然走手机自带的。words 两页各有各的 */
export function useEar(words: { denied: string; failed: string }, longest?: number): Ear {
  useCloud();
  const net = useSyncExternalStore(onNet, () => navigator.onLine !== false), why = useRef<Why | null>(null), [asking, setAsking] = useState(false);
  const dict = useDictation({ longest, hear: FLAGS.cloud && canHear() ? async (blob, signal) => { const g = await hear(blob, signal); why.current = g.ok ? null : g.why; return g; } : undefined });
  const { state, error, via } = dict;
  if (state === 'listening') heardOnce = true;
  // 没听到的那一刻有没有网，记住：网后来通了，刚才那句还是因为没网
  if (state === 'unheard' && !net) why.current ??= 'net';
  useEffect(() => {
    if (state !== 'opening') return;
    let gone = false; const t = setTimeout(() => void allowed().then((ok) => { if (!gone && !ok) setAsking(true); }), ASK);
    return () => { gone = true; clearTimeout(t); setAsking(false); };
  }, [state]);
  return {
    ...dict, bad: !!error, by: via === 'cloud' ? 'Cloudflare' : earOf(), told: has(TOLD[via]),
    phase: !dict.on ? 'idle' : state === 'thinking' ? 'wait' : 'on',
    line: lineOf(dict, why.current, asking, words),
    start: () => { why.current = null; try { localStorage.setItem(TOLD[via], '1'); } catch { /* 下次再写一遍 */ } dict.start(); },
  };
}

/** 按钮原地换了意思，0.4 秒内不接点按（裁决 40）。两页的麦克风键都要，从这里拿 */
export { Settle } from '../ui/settle';

/** 离开页面、关掉弹层：别念了 */
export const useHush = () => useEffect(() => () => hush(), []);
