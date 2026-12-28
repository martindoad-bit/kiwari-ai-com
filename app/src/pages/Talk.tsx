/**
 * 和文桑聊 /talk/1.1：文桑扮这件事里的对方，照着一段对话的场合，或者他自己写的一件事。/talk/1.1-03、/talk/1.L51 是照这一段的。
 * 今天聊的，回来接着；聊的只存在这台设备上。第一次开始之前，说清楚会发给谁。
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowUp, Languages, Lightbulb, Mic, PenLine, RotateCcw, Shuffle, Sparkles, Square, Volume2, VolumeX } from 'lucide-react';
import { agree, agreed, AiError, talkHint, talkNext, talkReview, whyOf, type Eg, type Said, type TalkSet, type TalkWay } from '../ai';
import { cutAt, talks, type Talk as Session } from '../ai/box';
import { voiceOf, type Ja as JaText } from '../ai/ja';
import { clipIdea, freeIdea } from '../ai/note';
import { Badge, Fixes, graveAt, soberAt, Line, Oops, Signed, useAboveKeys, useGrow, Waiting, WenFace } from '../ai/parts';
import { roleOf, spanOf, youFirst } from '../ai/role';
import { earOf, hush, readyToSay, say, stopAll, useCanSay, useDictation, useSaying } from '../audio';
import { ai, common, talk } from '../copy';
import { UNITS, unitOf } from '../content';
import { dayNo, sceneNoOf } from '../engine';
import { deck } from '../play/deck';
import { back } from '../router';
import { Clauses, cx } from '../steps/practice';
import { getLearn, useLearn } from '../store';
import type { Clip } from '../types';
import { Btn, Failed, IconBtn, Ja, Loading, Pix, Task, Zh } from '../ui';
import { useClip } from '../useContent';
import { ScenePic } from '../world';
import { homeOf as partOf } from '../world/cast';
import { KeepIcon, Missing } from './ca-kit';
import { clipFor, lookOf, outOf } from './TalkFrom';
import '../steps/trip.css';
import './Talk.css';

/** 念不念出来；说过一次「声音会传出去」就不再说 */
const MUTE = 'kiwari.wen.mute', TOLD = 'kiwari.wen.mic';
const has = (k: string) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const set = (k: string, on: boolean) => { try { if (on) localStorage.setItem(k, '1'); else localStorage.removeItem(k); } catch { /* 下次还是默认的 */ } };
const today = () => dayNo(Date.now());

export default function Talk({ id }: { id: string }) {
  const unit = Object.hasOwn(UNITS, id) ? id : null, [first] = useState(() => (unit ? clipFor(unit, getLearn(), talks.all().map((x) => ({ id: x.id, day: dayNo(x.at) })), today()) : id)), [at, setAt] = useState(first), { clip, failed, missing, retry } = useClip(at ?? null), out = () => back(outOf(id));
  useEffect(() => { deck.pause(); return () => { hush(); stopAll(); }; }, []);
  // 换一个场合：短的轮着来。进来时照的是长对话，转一圈也回得到它
  const ids = unit ? [...new Set([...UNITS[unit].clips.map((c) => c.id), ...(first ? [first] : [])])] : [];
  if (clip?.lines.length) return <Chat key={clip.id} clip={clip} out={out} onOther={ids.length > 1 ? () => setAt(ids[(ids.indexOf(clip.id) + 1) % ids.length]) : undefined} />;
  return !at || missing || clip ? <Missing /> : <Task title={common.names.talkWen} onClose={out} closeIcon="back">{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

/** 长对话跨着几个地方的，看文桑扮的这个人在哪一截：公司的事里去看病，扮医生就照看病的来 */
function setOf(clip: Clip, way: TalkWay, what?: string): TalkSet { const role = roleOf(clip, way, talk.stand); return { clip, way, what, lv: clip.lv, role, grave: graveAt(clip.id) || graveAt(partOf(clip, clip.lines[spanOf(clip, way, role)[0]])) }; }

/** 在哪儿、什么事。长对话没有对得上的画，放它自己的小图，跟播放页、复习页一样 */
function Where({ clip, children }: { clip: Clip; children: ReactNode }) {
  const look = lookOf(clip.id);
  return look && 'pix' in look ? <div className="tk-spot"><Pix name={look.pix} size={46} />{children}</div> : <div className="wk-where told"><ScenePic scene={sceneNoOf(clip.id)} unit={unitOf(clip.id)} clip={look?.clip} />{children}</div>;
}

function Chat({ clip, out, onOther }: { clip: Clip; out(): void; onOther?: () => void }) {
  const can = useCanSay(), [mute, setMute] = useState(() => has(MUTE)), aloud = can && !mute;
  const [t, setT] = useState<Session | null>(() => { const x = talks.get(clip.id); return x?.v.log.length && dayNo(x.at) === today() ? x.v : null; });
  /** 正在等对方那一句；没答上来是 AiError */
  const [wait, setWait] = useState<'wait' | AiError | null>(null), [seeing, setSeeing] = useState<'wait' | AiError | null>(null);
  const [text, setText] = useState(''), [hint, setHint] = useState<{ eg?: Eg; e?: AiError; ja?: boolean } | null>(null), [on, setOn] = useState<number | null>(null), [zh, setZh] = useState<ReadonlySet<number>>(new Set());
  const dict = useDictation(), hearing = useRef(false), base = useRef(''), ctl = useRef<AbortController | null>(null), side = useRef<AbortController | null>(null);
  const box = useRef<HTMLTextAreaElement>(null), foot = useRef<HTMLDivElement>(null), end = useRef<HTMLDivElement>(null), voice = useRef(aloud); voice.current = aloud;
  const usual: TalkWay = useMemo(() => (roleOf(clip, 'scene', talk.stand).extra ? 'on' : 'scene'), [clip]), now = setOf(clip, t?.way ?? usual, t?.what), log = t?.log ?? [], busy = wait === 'wait', mine = log.filter((x) => x.by === 'me').length, over = !!log.at(-1)?.end;

  useEffect(() => () => { ctl.current?.abort(); side.current?.abort(); }, []);
  // 说的话接在已经写好的后面。发出去以后才到的字不要了
  useEffect(() => { if (hearing.current && dict.text) setText(base.current + dict.text); }, [dict.text]);
  useGrow(box, text);
  const toEnd = (smooth?: boolean) => end.current?.scrollIntoView({ block: 'end', behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'auto' });
  useLayoutEffect(() => { if (t) toEnd(true); }, [log.length, wait, seeing, t?.seen, hint]); // eslint-disable-line react-hooks/exhaustive-deps
  useAboveKeys(foot, '.task', () => toEnd());

  const keepIt = (x: Session) => { setT(x); talks.put(clip.id, x); };
  const next = (x: Session) => {
    const c = new AbortController(); ctl.current?.abort(); side.current?.abort(); ctl.current = c;
    setWait('wait'); setHint(null); setSeeing((s) => (s === 'wait' ? null : s));
    talkNext(setOf(clip, x.way, x.what), x.log, c.signal).then((r) => {
      if (c.signal.aborted) return;
      const { end: done, ...line } = r; keepIt({ ...x, log: [...x.log, { by: 'wen', ...line, ...(done ? { end: true as const } : {}) }] });
      setWait(null); setOn(null); if (voice.current) say(voiceOf(r), r.ja);
    }, (e: unknown) => { if (!c.signal.aborted) setWait(whyOf(e)); });
  };
  /** 手上正在等的、正在念的，都放下 */
  const quiet = () => { ctl.current?.abort(); side.current?.abort(); hush(); setWait(null); setSeeing(null); setHint(null); setOn(null); setZh(new Set()); };
  const begin = (what?: string) => {
    agree(); readyToSay(); quiet(); setText('');
    const x: Session = { way: what ? 'own' : usual, ...(what ? { what } : {}), lv: clip.lv, log: [] }; setT(x);
    if (!youFirst(clip, x.way, roleOf(clip, x.way, talk.stand))) next(x);
  };
  const speak = () => { hush(); set(TOLD, true); base.current = text && !/[\s。！？]$/.test(text) ? `${text} ` : text; dict.clear(); hearing.current = true; dict.start(); };
  const send = () => {
    const ja = text.trim(); if (!ja || busy || !t) return;
    readyToSay(); hearing.current = false; if (dict.on) dict.stop(); dict.clear(); hush(); setText(''); if (matchMedia('(pointer:coarse)').matches) box.current?.blur();
    const x: Session = { ...t, log: [...t.log, { by: 'me', ja }] }; keepIt(x); next(x);
  };
  /** 重说这一句：它和后面的都收回，字放回框里 */
  const redo = (i: number) => { quiet(); setText(log[i].ja); keepIt(cutAt(t!, i)); box.current?.focus(); };
  const tip = () => {
    const c = new AbortController(), put = (x: typeof hint) => { if (!c.signal.aborted) setHint(x); }; side.current?.abort(); side.current = c;
    setSeeing((s) => (s === 'wait' ? null : s)); setHint({}); talkHint(now, log, text, c.signal).then((eg) => put({ eg }), (e: unknown) => put({ e: whyOf(e) }));
  };
  const noTip = () => { side.current?.abort(); setHint(null); };
  const look = () => {
    const c = new AbortController(); side.current?.abort(); side.current = c; setHint(null); setSeeing('wait');
    talkReview(now, log, c.signal).then((fixes) => { if (!c.signal.aborted) { keepIt({ ...t!, seen: { at: log.length, fixes } }); setSeeing(null); } }, (e: unknown) => { if (!c.signal.aborted) setSeeing(whyOf(e)); });
  };

  const name = now.role.name, title = <span className="tk-title">{talk.as(name)}<Badge /></span>, right = can ? <IconBtn up label={talk.voice} aria-pressed={!mute} onClick={() => { if (!mute) hush(); set(MUTE, !mute); setMute(!mute); }}>{mute ? <VolumeX size={22} /> : <Volume2 size={22} />}</IconBtn> : null;
  if (!t) return <Start clip={clip} grave={soberAt(clip.id)} title={title} out={out} onOther={onOther} onBegin={begin} />;
  const last = log.at(-1), lit = on ?? log.map((x) => x.by).lastIndexOf('wen');
  return (
    <Task title={talk.as(name)} sub={ai.badge} onClose={out} closeIcon="back" right={right} foot={
      <div className="tk-foot" ref={foot}>
        {over ? <div className={mine > 1 && !t.seen ? 'pair' : undefined}>{mine > 1 && !t.seen ? <Btn onClick={look} disabled={seeing === 'wait'}>{talk.see}</Btn> : null}<Btn wide kind="primary" onClick={() => begin(t.what)}>{talk.again}</Btn></div> : <>
          {hint ? <Hint x={hint} onJa={() => setHint({ ...hint, ja: true })} onUse={(ja) => { setText(ja); setHint(null); box.current?.focus(); }} onStop={noTip} onRetry={tip} /> : null}
          {dict.error ? <p className="tk-note" role="alert">{dict.error === 'denied' ? talk.micDenied : talk.micFailed}</p> : dict.can && !has(TOLD) ? <p className="tk-note"><Zh>{talk.micNote(earOf())}</Zh></p> : null}
          <form onSubmit={(e) => { e.preventDefault(); send(); }}>
            <IconBtn up label={talk.hint} aria-pressed={!!hint} disabled={busy} onClick={hint ? noTip : tip}><Lightbulb size={22} /></IconBtn>
            <div className={cx('tk-in', dict.on && 'on')}>
              <textarea aria-label={talk.label} ref={box} lang="ja" rows={1} maxLength={200} enterKeyHint="send" value={text} readOnly={dict.on} onChange={(e) => setText(e.target.value.replace(/\n/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); send(); } }} />
              {dict.can ? <IconBtn label={dict.on ? talk.micOff : talk.mic} aria-pressed={dict.on} className={dict.on ? 'hot' : undefined} onClick={() => (dict.on ? dict.stop() : speak())}>{dict.on ? <Square size={18} fill="currentColor" /> : <Mic size={22} />}</IconBtn> : null}
            </div>
            <button type="submit" className="btn primary tk-send" aria-label={talk.send} disabled={!text.trim() || busy}><ArrowUp size={24} aria-hidden="true" /></button>
          </form>
        </>}
      </div>
    }>
      <Where clip={clip}><p>{t.what ? <Zh>{t.what}</Zh> : <Clauses seg={clip.seg ?? clip.scene} />}</p></Where>
      <div className="tk-log" aria-live="polite">
        {log.map((x, i) => (
          <div key={i} className="tk-one">
            {x.by === 'wen' ? <Theirs x={x} grave={soberAt(clip.id)} lit={i === lit} zh={zh.has(i)} onLit={() => setOn(i)} onZh={() => setZh((s) => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n; })} />
              : <div className="tk-me"><button type="button" className="tk-bubble" lang="ja" aria-expanded={on === i} onClick={() => setOn(on === i ? null : i)}>{x.ja}</button>{on === i ? <div className="tk-acts"><button type="button" onClick={() => redo(i)}><PenLine size={17} aria-hidden="true" />{talk.redo}</button></div> : null}</div>}
            {t.seen?.at === i + 1 ? <Seen fixes={t.seen.fixes} clip={clip} /> : null}
          </div>
        ))}
        {!log.length && !wait ? <p className="tk-over">{talk.first}</p> : over && !t.seen ? <p className="tk-over">{talk.over}</p> : null}
        {busy ? <div className="tk-them"><WenFace grave={soberAt(clip.id)} /><Waiting text={talk.waiting} onStop={() => { ctl.current?.abort(); setWait(null); }} /></div>
          : wait instanceof AiError ? <Oops e={wait} onRetry={() => next(t)} /> : (last?.by === 'me' || (!last && !youFirst(clip, t.way, now.role))) ? <Oops e={new AiError('broken')} onRetry={() => next(t)} /> : null}
        {seeing === 'wait' ? <Waiting text={talk.seeing} onStop={() => { side.current?.abort(); setSeeing(null); }} /> : seeing ? <Oops e={seeing} onRetry={look} /> : null}
        {!over && log.length > 2 && !busy ? <div className="tk-tools">{mine > 1 && t.seen?.at !== log.length ? <button type="button" disabled={seeing === 'wait'} onClick={look}><Sparkles size={17} aria-hidden="true" />{talk.see}</button> : null}<button type="button" onClick={() => begin(t.what)}><RotateCcw size={17} aria-hidden="true" />{talk.again}</button></div> : null}
      </div>
      <div ref={end} className="tk-end" />
    </Task>
  );
}

/** 开始之前：在哪儿、什么事，一个绿的「开始」。没用过文桑的，按下去之前说清楚 */
function Start({ clip, grave, title, out, onOther, onBegin }: { clip: Clip; grave: boolean; title: ReactNode; out(): void; onOther?: () => void; onBegin(what?: string): void }) {
  const [own, setOwn] = useState<string | null>(null), what = own?.trim();
  return (
    <Task title={common.names.talkWen} onClose={() => (own === null ? out() : setOwn(null))} closeIcon="back" foot={<>
      {agreed() ? null : <p className="tk-told"><Zh>{ai.consent.about}</Zh></p>}
      <Btn wide big kind="primary" data-main disabled={own !== null && !what} onClick={() => onBegin(what)}>{talk.start}</Btn>
    </>}>
      <div className="tk-hello">{grave ? <WenFace grave big bare /> : <img src="./art/wen-speak.webp" alt="" />}<h1>{title}</h1></div>
      {own === null ? <>
        <Where clip={clip}><p><Clauses seg={clip.seg ?? clip.scene} /></p>{onOther ? <IconBtn up label={talk.other} className="tk-other" onClick={onOther}><Shuffle size={20} /></IconBtn> : null}</Where>
        <Btn className="tk-own" small onClick={() => setOwn('')}><PenLine size={18} aria-hidden="true" />{talk.own}</Btn>
      </> : <form className="tk-mine" onSubmit={(e) => { e.preventDefault(); if (what) onBegin(what); }}><label htmlFor="tk-own">{talk.ownLabel}</label><input id="tk-own" autoFocus value={own} maxLength={80} autoComplete="off" enterKeyHint="go" onChange={(e) => setOwn(e.target.value)} /></form>}
    </Task>
  );
}

const jaOf = (x: Said): JaText => ({ ja: x.ja, ruby: x.ruby ?? '', ...(x.read ? { read: x.read } : {}) });
/** 对方的一句：点一下再念一遍 */
function Theirs({ x, grave, lit, zh, onLit, onZh }: { x: Said; grave: boolean; lit: boolean; zh: boolean; onLit(): void; onZh(): void }) {
  const { kana } = useLearn().prefs, can = useCanSay(), on = useSaying() === x.ja, j = jaOf(x);
  return (
    <div className="tk-them">
      <WenFace grave={grave} />
      <div>
        <button type="button" className={cx('tk-bubble', on && 'on')} onClick={() => { onLit(); if (on) hush(); else if (can) void say(voiceOf(j), x.ja); }}>{can ? <span className="wk-horn" aria-hidden="true"><Volume2 size={21} /></span> : null}<span><Ja p={{ ja: j.ja, ruby: j.ruby }} kana={kana} />{zh && x.zh ? <span className="zh"><Zh>{x.zh}</Zh></span> : null}</span></button>
        {lit ? <div className="tk-acts">{x.zh ? <button type="button" aria-pressed={zh} onClick={onZh}><Languages size={17} aria-hidden="true" />{talk.zh}</button> : null}<KeepIcon note={freeIdea({ j, zh: x.zh ?? '' })} /></div> : null}
      </div>
    </div>
  );
}

/** 可以说什么：先给中文意思，再点才给日文 */
function Hint({ x, onJa, onUse, onStop, onRetry }: { x: { eg?: Eg; e?: AiError; ja?: boolean }; onJa(): void; onUse(ja: string): void; onStop(): void; onRetry(): void }) {
  if (x.e) return <Oops e={x.e} onRetry={onRetry} />;
  if (!x.eg) return <Waiting onStop={onStop} />;
  const { eg } = x;
  return <div className="tk-hint" role="status"><p><Zh>{eg.zh}</Zh></p>{x.ja ? <><Line j={eg} /><Btn small onClick={() => onUse(eg.ja)}>{talk.hintUse}</Btn></> : <Btn small onClick={onJa}>{talk.hintJa}</Btn>}</div>;
}

/** 看过以后：最值得改的几句 */
const Seen = ({ fixes, clip }: { fixes: NonNullable<Session['seen']>['fixes']; clip: Clip }) => (
  <section className="tk-seen">
    <h3>{fixes.length ? talk.seen : talk.seenNone}</h3>
    {fixes.length ? <><Fixes fixes={fixes} mine={talk.said} note={(f) => clipIdea(clip, { j: f.better, zh: f.zh, why: ai.was(f.why, f.said) })} /><Signed /></> : null}
  </section>
);
