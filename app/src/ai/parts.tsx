/** 文桑的界面零件：头像、小牌、发出去之前说清、在等、没答上来、AI 写的一句日文 */
import { Fragment, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { hush, playOne, say, stopAll, useCanSay, usePlaying, useSaying, whyFailed } from '../audio';
import { ai, common } from '../copy';
import { sceneNoOf } from '../engine';
import { useLearn } from '../store';
import { Btn, Ja, toast, Zh } from '../ui';
import { Keep } from '../ui/Keep';
import type { NewNote } from '../notes';
import type { AiError } from './client';
import { agree } from './consent';
import { pieces, voiceOf, type Ja as JaText } from './ja';
import type { Fix } from './read';
import './parts.css';

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/** 名字旁边的小牌：一眼看出是 AI */
export const Badge = () => <i className="wen-ai">{ai.badge}</i>;
/** 文桑的头像，角上挂着小牌。grave：看病、出事的场合，不放玩偶，写一个字 */
export const WenFace = ({ grave, big, bare }: { grave?: boolean; big?: boolean; /** 旁边写着名字和小牌，角上不用再挂 */ bare?: boolean }) => (
  <span className={cx('wen-face', big && 'big')} role="img" aria-label={ai.who}>{grave ? <b aria-hidden="true">{ai.mark}</b> : <img src="./art/wen-face.webp" alt="" />}{bare ? null : <Badge />}</span>
);
/** 看病、出事的地方：只说正事，不放玩偶 */
export const graveAt = (clip: string | undefined) => !!clip && [5, 8].includes(sceneNoOf(clip.split('~')[0]));

/** 手机念这一句。没有日语声音的手机不出 */
export function Say({ j, className }: { j: Pick<JaText, 'ja' | 'read'>; className?: string }) {
  const can = useCanSay(), on = useSaying() === j.ja;
  if (!can) return null;
  return <button type="button" className={cx('wen-say', on && 'on', className)} aria-label={(on ? common.stopHear : common.hear)(j.ja)} onClick={() => (on ? hush() : say(voiceOf(j as JaText), j.ja))}><span>{on ? <Square size={14} fill="currentColor" /> : <Volume2 size={19} />}</span></button>;
}
/** 对话里原来的录音 */
export function Rec({ recording, ja, rate = 1 }: { recording: string; ja: string; rate?: number }) {
  const key = `wen:${recording}`, on = usePlaying() === key;
  const hear = () => { if (on) { stopAll(); return; } hush(); void playOne(recording, { key, rate }).then((ok) => { const why = whyFailed(); if (!ok && why) toast(why); }); };
  return <button type="button" className={cx('wen-say', on && 'on')} aria-label={(on ? common.stopHear : common.hear)(ja)} onClick={(e) => { e.stopPropagation(); hear(); }}><span>{on ? <Square size={14} fill="currentColor" /> : <Volume2 size={19} />}</span></button>;
}
/** 落款：谁写的，谁念的 */
export const Signed = () => <small className="wen-by">{useCanSay() ? ai.spoken : ai.written}</small>;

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

/** 值得改的几处：他说的 → 更自然的，为什么，能记 */
export const Fixes = ({ fixes, mine, note }: { fixes: Fix[]; /** 「你说的」「你讲的」 */ mine: string; note: (f: Fix) => NewNote }) => (
  <ul className="card wen-fixes">{fixes.map((f, i) => (
    <li key={i}><p className="was"><small>{mine}</small><span lang="ja">{f.said}</span></p><Line j={f.better} zh={f.zh}><p className="why"><Zh>{f.why}</Zh></p><Keep kind="text" note={note(f)} /></Line></li>
  ))}</ul>
);
/** 第一次发出去之前：会发什么，不发什么 */
export const Consent = ({ onOk, onNo, title = true }: { onOk(): void; onNo(): void; /** 外面已经有标题了 */ title?: boolean }) => (
  <section className="wen-ok">
    {title ? <h3 className="h3">{ai.consent.title}</h3> : null}
    <p><Zh>{ai.consent.who}</Zh><Zh>{ai.consent.sent}</Zh></p><p><Zh>{ai.consent.notSent}</Zh></p>
    <div className="pair"><Btn onClick={onNo}>{ai.consent.no}</Btn><Btn kind="primary" onClick={() => { agree(); onOk(); }}>{ai.consent.ok}</Btn></div>
  </section>
);
export const Waiting = ({ text = ai.waiting, onStop }: { text?: string; onStop(): void }) => <div className="wen-wait" role="status"><span aria-hidden="true"><i /><i /><i /></span><p>{text}</p><Btn kind="text" onClick={onStop}>{ai.stop}</Btn></div>;
/** 没答上来：只说怎么了，绝不给结论 */
export const Oops = ({ e, onRetry }: { e: AiError; onRetry(): void }) => <div className="wen-bad" role="alert"><p>{e.why === 'slow' && e.secs ? ai.slow(e.secs) : ai.errors[e.why]}</p><Btn small onClick={onRetry}>{ai.retry}</Btn></div>;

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
  useEffect(() => { const b = box.current; if (b) { b.style.height = 'auto'; b.style.height = `${b.scrollHeight + 2}px`; } }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** 离开页面、关掉弹层：别念了 */
export const useHush = () => useEffect(() => () => hush(), []);
