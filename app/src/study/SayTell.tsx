/** 不看原文讲一遍：只剩场合和几个词。说成文字，改一改，让 AI 看看对方听不听得懂 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, MessageSquareText, Mic, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { agree, agreed, AiError, retell as sendTell, type AiWhy, type Feedback } from '../ai';
import { say, stopAll, useCanSay, useClipPlayer, useDictation } from '../audio';
import { ai, common, retell } from '../copy';
import { ideaNote } from '../notes';
import { cx, Main } from '../steps/practice';
import type { Clip } from '../types';
import { Btn, IconBtn, Sheet, Task, Zh, toast } from '../ui';
import { Keep } from '../ui/Keep';
import { useKeys } from '../ui/keys';
import { useRefs, useWords } from '../useContent';
import AskSheet from './AskSheet';
import { keysOf, nearLine, type Key } from './SayKeys';
import { DoneFoot, micLabel, MicNote, Tool, useTake, type WayProps } from './SayParts';
import type { Frame } from '../pages/Say';
import WordSheet, { type WordAsk } from './WordSheet';

const t = retell.tell;
/** 讲一整段比念一句长 */
const LONGEST = 180;
/** 少于这么多字，AI 看不出什么 */
const ENOUGH = 10;
/** 写了一半的留着：去看原文、手机切走再回来，字还在 */
const DRAFT = 'kiwari.say.text';
const draft = (id: string) => { try { const x = JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null') as { id: string; text: string } | null; return x?.id === id ? x.text : ''; } catch { return ''; } };
const saveDraft = (id: string, text: string) => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ id, text })); } catch { /* 存不了就算了 */ } };

type Sent = { of: string } & ({ is: 'wait' } | { is: 'bad'; why: AiWhy } | { is: 'ok'; fb: Feedback });

export default function SayTell({ clip, prefs, out, frame }: WayProps & { frame: Frame }) {
  const refs = useRefs(), words = useWords();
  const keys = useMemo(() => keysOf(clip, (w) => refs?.[`w:${w}`]?.length ?? 1), [clip, refs]);
  const [text, setText] = useState(() => draft(clip.id)), [sent, setSent] = useState<Sent | null>(null), [want, setWant] = useState(false);
  const [card, setCard] = useState<Key | null>(null), [ask, setAsk] = useState<WordAsk | null>(null);
  const take = useTake(undefined, LONGEST), dict = useDictation(), p = useClipPlayer(clip, { speed: prefs.speed, noise: false });
  const base = useRef(''), ctl = useRef<AbortController | null>(null), box = useRef<HTMLTextAreaElement>(null), result = useRef<HTMLElement>(null);

  useEffect(() => () => { ctl.current?.abort(); }, []);
  useEffect(() => saveDraft(clip.id, text), [clip.id, text]);
  // 说的话接在已经写好的后面
  useEffect(() => { if (dict.text) setText(base.current + dict.text); }, [dict.text]);
  // 框跟着字长高，不用在小框里翻
  useEffect(() => { const b = box.current; if (b) { b.style.height = 'auto'; b.style.height = `${b.scrollHeight + 2}px`; } }, [text]);
  useEffect(() => { if (sent) result.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, [sent?.is]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 长对话的提示很长，框在下面 */
  const toBox = () => box.current?.closest('.sy-write')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  const quiet = () => { p.pause(); stopAll(); if (take.going) take.rec.stop(); if (dict.on) dict.stop(); };
  const speak = () => { quiet(); base.current = text && !/[\s。！？]$/.test(text) ? `${text} ` : text; dict.clear(); dict.start(); toBox(); };
  const press = () => { p.pause(); if (dict.on) dict.stop(); take.press(); };
  const wipe = () => { quiet(); ctl.current?.abort(); dict.clear(); setText(''); setSent(null); take.drop(); };
  const run = () => {
    const of = text.trim(), c = new AbortController(); ctl.current?.abort(); ctl.current = c;
    quiet(); setWant(false); setSent({ of, is: 'wait' });
    sendTell(clip, of, c.signal).then((fb) => { if (!c.signal.aborted) setSent({ of, is: 'ok', fb }); }, (e: unknown) => { if (!c.signal.aborted) setSent({ of, is: 'bad', why: e instanceof AiError ? e.why : 'broken' }); });
  };
  const check = () => {
    if (text.replace(/[\s、。]/g, '').length < ENOUGH) { toast(t.short); box.current?.focus(); return; } box.current?.blur();
    // 第一次发出去之前，先说清会发什么
    if (agreed()) run(); else { quiet(); setWant(true); }
  };
  const has = !!text.trim(), fresh = sent?.of === text.trim(), busy = sent?.is === 'wait', done = fresh && sent?.is === 'ok';
  useKeys({ ' ': () => (p.playing ? p.pause() : p.touched && !p.ended ? p.toggle() : p.restart()), r: press });

  /** 底下只有一个按钮，写着接下来做什么：开口 → 说完了 → 让 AI 看看 */
  const foot = done ? <DoneFoot again={() => { wipe(); box.current?.closest('.taskbody')?.scrollTo({ top: 0 }); }} out={out} label={ai.feedback.again} />
    : dict.on ? <Main at="on" className="wide" onClick={dict.stop}><Square size={18} fill="currentColor" />{t.stop}</Main>
    : has || (!dict.can && !take.rec.supported) ? <Main at="check" className="wide" disabled={busy} onClick={check}>{t.check}</Main>
    : take.going || !dict.can ? <Main at="rec" className="wide" disabled={!take.rec.supported || take.rec.state === 'asking'} onClick={press}>{take.going ? <Square size={18} fill="currentColor" /> : <Mic size={20} />}{micLabel(take)}</Main>
    : <Main at="speak" className="wide" onClick={speak}><MessageSquareText size={20} />{t.dictate}</Main>;

  // 长对话跟着换地方分开写：一件事好几步，光有几个词想不起先后
  const parts = clip.parts?.length ? clip.parts : [{ id: clip.id, from: 0 }], till = (i: number) => parts[i + 1]?.from ?? clip.lines.length;
  return (
    <Task {...frame} foot={foot}>
      {frame.tabs}
      <section className="card sy-hints">
        {parts.map((x, i) => (
          <div key={i}>
            <p>{'gap' in x && x.gap ? <Zh>{x.gap}</Zh> : <Zh>{clip.scene}</Zh>}</p>
            {i ? null : <small>{t.words}</small>}
            <ul aria-label={t.words}>{keys.filter((k) => k.line >= x.from && k.line < till(i)).map((k) => <li key={`${k.line}/${k.spot.s}`}><button type="button" lang="ja" onClick={() => { quiet(); setCard(k); }}>{words?.[k.ja] && /[\u4e00-\u9fff々]/.test(k.ja) && prefs.kana ? <ruby>{k.ja}<rt aria-hidden="true">{words[k.ja].read}</rt></ruby> : k.ja}</button></li>)}</ul>
          </div>
        ))}
        <Btn kind="text" aria-pressed={p.playing} onClick={() => { if (p.playing) { p.pause(); return; } if (dict.on) dict.stop(); if (p.touched && !p.ended) p.toggle(); else p.restart(); }}>{p.playing ? <Pause size={18} /> : <Headphones size={18} />}{t.hear}</Btn>
        {p.error ? <p className="sy-note" role="alert">{p.error}</p> : null}
      </section>
      <section className="sy-write">
        <label htmlFor="sy-box">{t.boxLabel}</label>
        {dict.can ? null : <p className="sy-tip">{t.noDictate}</p>}
        <textarea id="sy-box" ref={box} lang="ja" rows={3} value={text} readOnly={dict.on} placeholder={dict.on ? t.listening : t.box} onChange={(e) => { setText(e.target.value); }} />
        <p className="sy-note" role="status">{dict.on ? (text ? t.listening : '') : dict.error ? (dict.error === 'denied' ? t.dictateDenied : t.dictateFailed) : ''}</p>
        {take.rec.supported ? <MicNote t={take} /> : null}
        <div className="sy-tools">
          {has && dict.can && !dict.on ? <Tool icon={MessageSquareText} label={t.more} onClick={speak} /> : null}
          {take.rec.supported && (has || dict.can || take.has) && !dict.on ? <Tool icon={take.going ? Square : Mic} label={micLabel(take)} hot={take.going} disabled={take.rec.state === 'asking'} onClick={press} /> : null}
          {take.has ? <Tool icon={Play} label={t.mine} on={take.rec.state === 'playing'} onClick={() => { p.pause(); take.rec.play(); }} /> : null}
          {has && !dict.on ? <Tool icon={RotateCcw} label={t.clear} onClick={wipe} /> : null}
        </div>
      </section>
      <div aria-live="polite">
        {sent && fresh ? <section ref={result} className="sy-ai in-view">
          {sent.is === 'wait' ? <div className="sy-wait"><p>{ai.feedback.waiting}</p><Btn kind="text" onClick={() => { ctl.current?.abort(); setSent(null); }}>{ai.stop}</Btn></div>
            : sent.is === 'bad' ? <div className="pr-broken"><p>{ai.errors[sent.why]}</p><div className="row"><Btn small onClick={run}>{ai.retry}</Btn></div></div>
            : <Seen clip={clip} fb={sent.fb} />}
        </section> : null}
      </div>
      {want ? (
        <Sheet title={ai.consent.title} onClose={() => setWant(false)}>
          <div className="sy-ok"><p><Zh>{ai.consent.sent}</Zh></p><p><Zh>{ai.consent.notSent}</Zh></p><div className="pair"><Btn onClick={() => setWant(false)}>{ai.consent.no}</Btn><Btn kind="primary" onClick={() => { agree(); run(); }}>{ai.consent.ok}</Btn></div></div>
        </Sheet>
      ) : null}
      {card ? <WordSheet clip={clip} line={card.line} spot={card.spot} onClose={() => { if (!ask) setCard(null); }} onAsk={setAsk} /> : null}
      {ask ? <AskSheet {...ask} onClose={() => setAsk(null)} /> : null}
    </Task>
  );
}

/** AI 看过以后。三段：对方听成了什么，哪几处可以改，整段怎么讲 */
function Seen({ clip, fb }: { clip: Clip; fb: Feedback }) {
  const can = useCanSay(), f = ai.feedback;
  /** AI 写的没有录音，用手机自带的声音念；没有就不出喇叭 */
  const Hear = ({ ja }: { ja: string }) => (can ? <IconBtn className="sy-horn" label={common.hear(ja)} onClick={() => say(ja)}><Volume2 size={20} /></IconBtn> : null);
  return (
    <>
      <h2 className="h2">{f.reached[fb.reached]}</h2>
      {fb.got ? <p className="sy-got"><small>{f.got}</small><Zh>{fb.got}</Zh></p> : null}
      <h3>{fb.fixes.length ? f.fixes : f.noFixes}</h3>
      {fb.fixes.length ? <ol className="card">{fb.fixes.map((x, i) => (
        <li key={i}>
          <p className="said"><small>{f.mine}</small><span lang="ja">{x.said}</span></p>
          <div className={cx('to', can && 'can')}><p className="ja" lang="ja">{x.better}</p><Hear ja={x.better} /></div>
          {x.zh ? <p className="zh"><Zh>{x.zh}</Zh></p> : null}{x.why ? <p><Zh>{x.why}</Zh></p> : null}
          <Keep note={ideaNote(clip, nearLine(clip, x.better), x.better, x.zh, x.why)} />
        </li>
      ))}</ol> : null}
      {fb.better ? <><h3>{f.whole}</h3><div className="card whole"><div className={cx('to', can && 'can')}><p className="ja" lang="ja">{fb.better.ja}</p><Hear ja={fb.better.ja} /></div>{fb.better.zh ? <p className="zh"><Zh>{fb.better.zh}</Zh></p> : null}<Keep note={ideaNote(clip, nearLine(clip, fb.better.ja), fb.better.ja, fb.better.zh, '')} /></div></> : null}
      <small className="sy-tip">{ai.caution}</small>
    </>
  );
}
