/**
 * 跟文桑聊（/talk/编号?lv=3,4）：文桑扮这段对话里的对方。说自己的一件事，接着往下说，或者从头再来。聊的存在这台设备上，回来还在。
 * lv 是在地方页挑的难度；没有时，没听过的那段照 learn.filter.levels，听过的照它自己的
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUp, Eye, EyeOff, Languages, Lightbulb, MessageCircleQuestion, Mic, PenLine, RotateCcw, Shuffle, Sparkles, Square, Volume2, VolumeX } from 'lucide-react';
import { agreed, AiError, talkHint, talkNext, talkReview, whyOf, type Eg, type Said, type TalkSet, type TalkWay } from '../ai';
import { cutAt, talks, type Talk as Session } from '../ai/box';
import { flat, voiceOf, type Ja as JaText } from '../ai/ja';
import { clipIdea, freeIdea } from '../ai/note';
import { Badge, Consent, Fixes, graveAt, Line, Oops, Rec, Say, Signed, useAboveKeys, useGrow, Waiting, WenFace } from '../ai/parts';
import { levelFor, levelsIn, roleOf, youFirst } from '../ai/role';
import { hush, rateOf, readyToSay, say, stopAll, useCanSay, useDictation } from '../audio';
import { ai, common, talk } from '../copy';
import { unitOf } from '../content';
import { dayNo, isLong, poolOf, sceneNoOf } from '../engine';
import { deck } from '../play/deck';
import { back, replace, usePath } from '../router';
import { Clauses, cx } from '../steps/practice';
import { Cloth } from '../steps/show';
import { getLearn, useLearn } from '../store';
import AskSheet from '../study/AskSheet';
import { sceneAt } from '../study/SayKeys';
import type { Clip, Level, Line as Spoken, Show, Want } from '../types';
import { Btn, Failed, IconBtn, Ja, LevelTag, Loading, Sheet, Task, who, Zh } from '../ui';
import { Keep } from '../ui/Keep';
import { useClip } from '../useContent';
import { dayLabel } from './book-kit';
import { Empty } from './ca-kit';
import './Talk.css';

/** 念不念出来；说过一次「声音会传出去」就不再说；字给到哪 */
const MUTE = 'kiwari.wen.mute', TOLD = 'kiwari.wen.mic', SHOW = 'kiwari.wen.show';
type Lay = Exclude<Show, 'cn'>;
const LAYS: Lay[] = ['none', 'ja', 'zh'];
/** 这一页自己的「字」。没拨过就跟着播放页 */
const layOf = (): Lay => { try { const x = localStorage.getItem(SHOW); if (LAYS.includes(x as Lay)) return x as Lay; } catch { /* 读不到就跟着播放页 */ } const { show } = getLearn().prefs; return show === 'cn' ? 'zh' : show; };
const has = (k: string) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const set = (k: string, on: boolean) => { try { if (on) localStorage.setItem(k, '1'); else localStorage.removeItem(k); } catch { /* 下次还是默认的 */ } };

export default function Talk({ id }: { id: string }) {
  const { clip, failed, missing, retry } = useClip(id), out = () => back(`/play/${id}`);
  useEffect(() => { deck.pause(); return () => { hush(); stopAll(); }; }, []);
  if (clip?.lines.length) return <Ready clip={clip} out={out} />;
  return <Task title={talk.title} onClose={out} closeIcon="back">{missing || clip ? <Empty to="/find" label={common.toScenes} onGo={() => replace('/find')}>{common.noClip}</Empty> : failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

const setOf = (clip: Clip, way: TalkWay, lv: Level, what?: string): TalkSet => ({ clip, way, what, lv, role: roleOf(clip, way, talk.stand), grave: graveAt(clip.id) });
/** 「换一段」去哪：同一件事里、挑好的难度的下一段。只有这一段时，别的难度也算；还是没有就不出 */
function nextOf(id: string, levels: Want[]): string | null {
  const places = [isLong(id) ? String(sceneNoOf(id)) : unitOf(id)], pool = (ls: Want[]) => poolOf(getLearn(), { places, levels: ls, fresh: false }).map((c) => c.id).filter((x) => isLong(x) === isLong(id) || levels.includes('long')), fit = pool(levels), ids = fit.some((x) => x !== id) ? fit : pool([]);
  return ids.length && (ids.length > 1 || ids[0] !== id) ? ids[(ids.indexOf(id) + 1) % ids.length] : null;
}

function Ready({ clip, out }: { clip: Clip; out(): void }) {
  const { speed } = useLearn().prefs, can = useCanSay(), [mute, setMute] = useState(() => has(MUTE)), aloud = can && !mute, [show, setShow] = useState(layOf), query = usePath().split('?')[1] ?? '';
  // 从播放页过来的，这一段正放到一半，也算听过
  const [heard] = useState(() => !!getLearn().clips[clip.id]?.heard || (deck.view.clip?.id === clip.id && deck.view.touched)), picked = levelsIn(query), levels = picked ?? (heard ? [] : getLearn().filter.levels), lv = levelFor(clip.lv, levels), other = nextOf(clip.id, levels);
  const [old] = useState(() => { const x = talks.get(clip.id); return x?.v.log.length ? x : null; }), today = dayNo(Date.now()), was = old ? dayNo(old.at) : today;
  // 今天聊的，回来接着；隔了天的，先让他挑，那次的还在
  const [t, setT] = useState<Session | null>(old?.v ?? null), [picking, setPicking] = useState(!t || was < today);
  /** 正在等对方那一句；没答上来是 AiError */
  const [wait, setWait] = useState<'wait' | AiError | null>(null), [seeing, setSeeing] = useState<'wait' | AiError | null>(null), [want, setWant] = useState<(() => void) | null>(null);
  const [text, setText] = useState(''), [hint, setHint] = useState<{ eg?: Eg; e?: AiError; ja?: boolean } | null>(null), [ask, setAsk] = useState<number | null>(null);
  /** 点开了哪一句；哪几句掀开了、要看中文 */
  const [on, setOn] = useState<number | null>(null), [open, setOpen] = useState<Record<string, boolean>>({});
  const dict = useDictation(), hearing = useRef(false), base = useRef(''), ctl = useRef<AbortController | null>(null), side = useRef<AbortController | null>(null);
  const box = useRef<HTMLTextAreaElement>(null), foot = useRef<HTMLDivElement>(null), end = useRef<HTMLDivElement>(null), voice = useRef(aloud); voice.current = aloud;
  const now = setOf(clip, t?.way ?? 'own', t?.lv ?? lv, t?.what), log = t?.log ?? [], grave = now.grave, busy = wait === 'wait', mine = log.filter((x) => x.by === 'me').length;

  useEffect(() => () => { ctl.current?.abort(); side.current?.abort(); }, []);
  // 说的话接在已经写好的后面。发出去以后才到的字不要了
  useEffect(() => { if (hearing.current && dict.text) setText(base.current + dict.text); }, [dict.text]);
  useGrow(box, text);
  const toEnd = (smooth?: boolean) => end.current?.scrollIntoView({ block: 'end', behavior: smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'auto' });
  useLayoutEffect(() => { if (!picking) toEnd(true); }, [log.length, wait, seeing, picking, t?.seen, hint]);
  useAboveKeys(foot, '.task', () => toEnd());

  const keepIt = (x: Session) => { setT(x); talks.put(clip.id, x); };
  /** 第一次发出去之前，先说清会发什么 */
  const gate = (f: () => void) => { readyToSay(); if (agreed()) f(); else setWant(() => f); };
  const next = (x: Session) => {
    const c = new AbortController(); ctl.current?.abort(); side.current?.abort(); ctl.current = c;
    setWait('wait'); setHint(null); setSeeing((s) => (s === 'wait' ? null : s));
    talkNext(setOf(clip, x.way, x.lv ?? lv, x.what), x.log, c.signal).then((r) => {
      if (c.signal.aborted) return;
      const { end: over, ...line } = r; keepIt({ ...x, log: [...x.log, { by: 'wen', ...line, ...(over ? { end: true as const } : {}) }] });
      setWait(null); setOn(null); if (voice.current) say(voiceOf(r), r.ja);
    }, (e: unknown) => { if (!c.signal.aborted) setWait(whyOf(e)); });
  };
  /** 手上正在等的、正在念的，都放下 */
  const quiet = () => { ctl.current?.abort(); side.current?.abort(); hush(); setWait(null); setSeeing(null); setHint(null); setOn(null); };
  const begin = (way: TalkWay, what?: string) => {
    const x: Session = { way, ...(what ? { what } : {}), lv, log: [] };
    gate(() => { quiet(); setText(''); setOpen({}); setPicking(false); setT(x); if (!youFirst(clip, way, roleOf(clip, way, talk.stand))) next(x); });
  };
  const stopMic = () => { if (dict.on) dict.stop(); };
  const speak = () => { hush(); set(TOLD, true); base.current = text && !/[\s。！？]$/.test(text) ? `${text} ` : text; dict.clear(); hearing.current = true; dict.start(); };
  const send = () => {
    const ja = text.trim(); if (!ja || busy || !t) return;
    gate(() => { hearing.current = false; stopMic(); dict.clear(); hush(); setText(''); if (matchMedia('(pointer:coarse)').matches) box.current?.blur(); const x: Session = { ...t, log: [...t.log, { by: 'me', ja }] }; keepIt(x); next(x); });
  };
  /** 重说这一句：它和后面的都收回，字放回框里 */
  const redo = (i: number) => { quiet(); setText(log[i].ja); keepIt(cutAt(t!, i)); box.current?.focus(); };
  /** 要一个提示。正看着哪几句能更自然的，先不等了 */
  const tip = () => gate(() => {
    const c = new AbortController(), put = (x: typeof hint) => { if (!c.signal.aborted) setHint(x); }; side.current?.abort(); side.current = c;
    setSeeing((s) => (s === 'wait' ? null : s)); setHint({}); talkHint(now, log, text, c.signal).then((eg) => put({ eg }), (e: unknown) => put({ e: whyOf(e) }));
  });
  const noTip = () => { side.current?.abort(); setHint(null); };
  const look = () => gate(() => {
    const c = new AbortController(); side.current?.abort(); side.current = c; setHint(null); setSeeing('wait');
    talkReview(now, log, c.signal).then((fixes) => { if (!c.signal.aborted) { keepIt({ ...t!, seen: { at: log.length, fixes } }); setSeeing(null); } }, (e: unknown) => { if (!c.signal.aborted) setSeeing(whyOf(e)); });
  });

  const last = log.at(-1), lit = on ?? log.map((x) => x.by).lastIndexOf('wen');
  const about = ask === null ? null : (() => {
    // 聊天里的一句，也带着前后几句去问
    const lines = log.map((x): Spoken => ({ speaker: x.by === 'me' ? common.you : now.role.name, isMe: x.by === 'me', ja: x.ja, zh: x.zh ?? '', kana: x.read ?? '', recording: '', ...(x.ruby ? { ruby: x.ruby } : {}) }));
    return { clip: { ...clip, id: `${clip.id}~${flat(log[ask].ja)}`, lines, track: null, picks: undefined, parts: undefined }, line: ask };
  })();
  const consent = want ? <Sheet title={ai.consent.title} onClose={() => setWant(null)}><Consent title={false} onNo={() => setWant(null)} onOk={() => { const f = want; setWant(null); f(); }} /></Sheet> : null;
  /** 没听过那段、说自己的事：没有「接着」 */
  const fresh = !heard || t?.way === 'own', name = roleOf(clip, picking ? 'own' : now.way, talk.stand).name;
  const frame = { title: picking ? (heard ? talk.title : talk.as(name)) : fresh ? talk.as(name) : talk.title, onClose: out, closeIcon: 'back' as const, right: can ? <IconBtn label={talk.voice} aria-pressed={!mute} onClick={() => { if (!mute) hush(); set(MUTE, !mute); setMute(!mute); }}>{mute ? <VolumeX size={22} /> : <Volume2 size={22} />}</IconBtn> : null };

  if (picking || !t) return (
    <Task {...frame}>
      <Start clip={clip} lv={lv} heard={heard} grave={grave} back={t ? { label: was < today && t === old?.v ? talk.backTo(dayLabel(was, today)) : talk.back, go: () => setPicking(false) } : undefined} onBegin={begin} onOther={other ? () => replace(`/talk/${other}${picked ? `?lv=${picked.join()}` : ''}`) : undefined} />
      {consent}
    </Task>
  );
  return (
    <Task {...frame} sub={fresh ? undefined : talk.as(name)} foot={
      <div className="tk-foot" ref={foot}>
        {hint ? <Hint x={hint} onJa={() => setHint({ ...hint, ja: true })} onUse={(ja) => { setText(ja); setHint(null); box.current?.focus(); }} onStop={noTip} onRetry={tip} /> : null}
        <form onSubmit={(e) => { e.preventDefault(); send(); }}>
          <label htmlFor="tk-box">{dict.on ? talk.listening : dict.error ? (dict.error === 'denied' ? talk.micDenied : talk.micFailed) : dict.can ? talk.label : talk.labelType}</label>
          <div className={cx('tk-in', dict.on && 'on')}>
            {dict.can ? <IconBtn label={dict.on ? talk.micOff : talk.mic} aria-pressed={dict.on} className={dict.on ? 'hot' : undefined} onClick={() => (dict.on ? dict.stop() : speak())}>{dict.on ? <Square size={18} fill="currentColor" /> : <Mic size={22} />}</IconBtn> : null}
            <textarea id="tk-box" ref={box} lang="ja" rows={1} maxLength={200} enterKeyHint="send" value={text} readOnly={dict.on} onChange={(e) => setText(e.target.value.replace(/\n/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); send(); } }} />
            <IconBtn type="submit" label={talk.send} className="go" disabled={!text.trim() || busy}><ArrowUp size={22} /></IconBtn>
          </div>
          {dict.can && !has(TOLD) ? <p className="tk-note"><Zh>{talk.micNote}</Zh></p> : null}
        </form>
        <div className="tk-tools">
          <button type="button" aria-pressed={!!hint} disabled={busy} onClick={hint ? noTip : tip}><Lightbulb size={18} aria-hidden="true" />{talk.hint}</button>
          <button type="button" disabled={!mine || busy || seeing === 'wait' || t.seen?.at === log.length} onClick={look}><Sparkles size={18} aria-hidden="true" />{talk.see}</button>
          <button type="button" onClick={() => { hush(); stopMic(); setPicking(true); }}><RotateCcw size={18} aria-hidden="true" />{talk.restart}</button>
        </div>
      </div>
    }>
      <div className="tk-show" role="group" aria-label={talk.show.label}>{LAYS.map((x) => <button key={x} type="button" aria-pressed={show === x} onClick={() => { setShow(x); setOpen({}); try { localStorage.setItem(SHOW, x); } catch { /* 下次跟着播放页 */ } }}>{talk.show[x]}</button>)}</div>
      <section className="tk-where">{t.way === 'own' ? null : <p><Clauses seg={(t.way === 'on' ? sceneAt(clip, clip.lines.length - 1) : clip).seg ?? (t.way === 'on' ? sceneAt(clip, clip.lines.length - 1) : clip).scene} /></p>}{t.what ? <p className="tk-twist">{talk.changed(t.what)}</p> : null}</section>
      {t.way === 'on' ? <section className="tk-before"><h3>{talk.before}</h3>{clip.lines.slice(-2).map((l, i) => <Before key={i} l={l} show={show} rate={clip.track ? rateOf(clip, l.isMe, speed) : speed} />)}</section> : null}
      <div className="tk-log" aria-live="polite">
        {log.map((x, i) => {
          const o = { show, aloud, lit: i === lit, open: open[`o${i}`], zh: open[`z${i}`] };
          return (
            <div key={i} className="tk-one">
              {x.by === 'wen'
                ? <Theirs x={x} role={now.role.name} grave={grave} {...o} onLit={() => setOn(i)} flip={(k) => setOpen((s) => ({ ...s, [`${k}${i}`]: !s[`${k}${i}`] }))} onAsk={() => setAsk(i)} />
                : <Mine x={x} lit={on === i} onLit={() => setOn(on === i ? null : i)}><button type="button" onClick={() => redo(i)}><PenLine size={16} aria-hidden="true" />{talk.redo}</button><button type="button" onClick={() => setAsk(i)}><MessageCircleQuestion size={16} aria-hidden="true" />{talk.ask}</button></Mine>}
              {x.end && i === log.length - 1 ? <p className="tk-over">{talk.over}</p> : null}
              {t.seen?.at === i + 1 ? <Seen fixes={t.seen.fixes} clip={clip} /> : null}
            </div>
          );
        })}
        {!log.length && !wait ? <p className="tk-over">{talk.first}</p> : null}
        {busy ? <div className="tk-them"><WenFace grave={grave} /><Waiting text={talk.waiting} onStop={() => { ctl.current?.abort(); setWait(null); }} /></div>
          : wait instanceof AiError ? <Oops e={wait} onRetry={() => next(t)} /> : (last?.by === 'me' || (!last && !youFirst(clip, t.way, now.role))) ? <Oops e={new AiError('broken')} onRetry={() => next(t)} /> : null}
        {seeing === 'wait' ? <Waiting text={talk.seeing} onStop={() => { side.current?.abort(); setSeeing(null); }} /> : seeing ? <Oops e={seeing} onRetry={look} /> : null}
      </div>
      <div ref={end} className="tk-end" />
      {consent}
      {about ? <AskSheet about={about} note={freeIdea({ j: jaOf(log[ask!]), zh: log[ask!].zh ?? '' })} onClose={() => setAsk(null)} /> : null}
    </Task>
  );
}

/** 开始之前：最上面写自己的事，写了就开始；下面是照着这段对话的场合聊 */
function Start({ clip, lv, heard, grave, back: was, onBegin, onOther }: { clip: Clip; lv: Level; heard: boolean; grave: boolean; back?: { label: string; go(): void }; onBegin(way: TalkWay, what?: string): void; onOther?: () => void }) {
  const [more, setMore] = useState(false), [own, setOwn] = useState(''), no = sceneNoOf(clip.id), chips = talk.twists[no] ?? talk.twists[0];
  const way = heard ? 'on' : 'scene', role = roleOf(clip, way, talk.stand), change = heard ? talk.twist : { name: talk.change.name, about: talk.change.about(chips[0], chips[1]) };
  const about = heard ? (role.extra ? talk.on.extra : talk.on.about)(role.name) : youFirst(clip, way, role) ? talk.scene.first : talk.scene.about(role.name);
  return (
    <div className="tk-start">
      <div className="tk-hello">{grave ? <WenFace grave big bare /> : <img src="./art/wen-speak.webp" alt="" />}<h1 className="h2">{talk.sub(roleOf(clip, 'own', talk.stand).name)}<Badge /></h1></div>
      <form className="tk-own" onSubmit={(e) => { e.preventDefault(); if (own.trim()) onBegin('own', own.trim()); }}>
        <label htmlFor="tk-own"><Zh>{talk.own(talk.wants[no] ?? talk.wants[0])}</Zh></label>
        <div><input id="tk-own" value={own} maxLength={80} autoComplete="off" enterKeyHint="go" onChange={(e) => setOwn(e.target.value)} /><Btn type="submit" small kind="primary" disabled={!own.trim()}>{talk.ownGo}</Btn></div>
      </form>
      {was ? <Btn wide onClick={was.go}>{was.label}</Btn> : null}
      <section className="tk-scene"><p><Clauses seg={clip.seg ?? clip.scene} /></p><div><LevelTag lv={lv} />{onOther ? <Btn kind="text" onClick={onOther}><Shuffle size={17} aria-hidden="true" />{talk.other}</Btn> : null}</div></section>
      <button type="button" className="card tk-way" onClick={() => onBegin(way)}><strong>{(heard ? talk.on : talk.scene).name}</strong><span><Zh>{about}</Zh></span></button>
      {role.extra ? null : <section className={cx('card tk-way', more && 'open')}>
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)}><strong>{change.name}</strong><span><Zh>{change.about}</Zh></span></button>
        {more ? <div className="tk-chips" role="group" aria-label={talk.twistLabel}>{chips.map((x) => <button key={x} type="button" onClick={() => onBegin('twist', x)}>{x}</button>)}</div> : null}
      </section>}
    </div>
  );
}

/** 原来的对话最后两句，点了能听 */
function Before({ l, show, rate }: { l: Spoken; show: Lay; rate: number }) {
  const { kana } = useLearn().prefs;
  return <div className="tk-was"><Rec recording={l.recording} ja={l.ja} rate={rate} /><div><small>{who(l)}</small>{show === 'none' ? <Cloth p={l} label={talk.hidden(who(l))} /> : <Ja p={l} kana={kana} />}{show === 'zh' ? <p className="zh"><Zh>{l.zh}</Zh></p> : null}</div></div>;
}

const jaOf = (x: Said): JaText => ({ ja: x.ja, ruby: x.ruby ?? '', ...(x.read ? { read: x.read } : {}) });
/** 对方的一句。不念出来的时候不盖，不然什么都没有 */
function Theirs({ x, role, grave, show, aloud, lit, open, zh, onLit, flip, onAsk }: { x: Said; role: string; grave: boolean; show: Lay; aloud: boolean; lit: boolean; open?: boolean; zh?: boolean; onLit(): void; flip(k: 'o' | 'z'): void; onAsk(): void }) {
  const { kana } = useLearn().prefs, j = jaOf(x), plain = show !== 'none' || !aloud, ja = plain || !!open, cn = show === 'zh' || !!zh;
  return (
    <div className="tk-them">
      <WenFace grave={grave} />
      <div>
        <div className="tk-bubble" onClick={onLit}><Say j={j} /><div>{ja ? <Ja p={{ ja: j.ja, ruby: j.ruby }} kana={kana} /> : <Cloth p={j} label={talk.hidden(role)} />}{cn && x.zh ? <p className="zh"><Zh>{x.zh}</Zh></p> : null}</div></div>
        {lit ? (
          <div className="tk-acts">
            {plain ? null : <button type="button" onClick={() => flip('o')}>{ja ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}{ja ? talk.shut : talk.open}</button>}
            {show === 'zh' ? null : <button type="button" aria-pressed={cn} onClick={() => flip('z')}><Languages size={16} aria-hidden="true" />{talk.zh}</button>}
            {ja ? <><button type="button" onClick={onAsk}><MessageCircleQuestion size={16} aria-hidden="true" />{talk.ask}</button><Keep kind="text" note={freeIdea({ j, zh: x.zh ?? '' })} /></> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
/** 你说过的一句。点开能重说、能拿去问 */
const Mine = ({ x, lit, onLit, children }: { x: Said; lit: boolean; onLit(): void; children: ReactNode }) => (
  <div className="tk-me"><button type="button" className="tk-bubble" lang="ja" aria-expanded={lit} onClick={onLit}>{x.ja}</button>{lit ? <div className="tk-acts">{children}</div> : null}</div>
);

/** 可以说什么：先给中文意思，再点才给日文 */
function Hint({ x, onJa, onUse, onStop, onRetry }: { x: { eg?: Eg; e?: AiError; ja?: boolean }; onJa(): void; onUse(ja: string): void; onStop(): void; onRetry(): void }) {
  if (x.e) return <Oops e={x.e} onRetry={onRetry} />;
  if (!x.eg) return <Waiting onStop={onStop} />;
  const { eg } = x;
  return (
    <div className="tk-hint" role="status">
      <p><small>{talk.hintTitle}</small><Zh>{eg.zh}</Zh></p>
      {x.ja ? <><Line j={eg} /><div className="tk-acts"><button type="button" onClick={() => onUse(eg.ja)}><PenLine size={16} aria-hidden="true" />{talk.hintUse}</button><Keep kind="text" note={freeIdea({ j: eg, zh: eg.zh })} /></div></> : <Btn kind="soft" small onClick={onJa}>{talk.hintJa}</Btn>}
    </div>
  );
}

/** 看过以后：最值得改的几句 */
const Seen = ({ fixes, clip }: { fixes: NonNullable<Session['seen']>['fixes']; clip: Clip }) => (
  <section className="tk-seen">
    <h3>{fixes.length ? talk.seen : talk.seenNone}<Badge /></h3>
    {fixes.length ? <Fixes fixes={fixes} mine={talk.said} note={(f) => clipIdea(clip, { j: f.better, zh: f.zh, why: ai.was(f.why, f.said) })} /> : null}
    {fixes.length ? <Signed /> : <small className="wen-by">{ai.written}</small>}
  </section>
);
