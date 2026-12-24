/** 讲一遍（/tell/编号）：不看原文，用自己的日语把这件事讲一遍。说、打字、录下来都行；想看才点「让文桑看看」。上次讲的留着，能对着看 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Eye, EyeOff, Headphones, MessageSquareText, Mic, Play, RotateCcw, Square, type LucideIcon } from 'lucide-react';
import { agreed, AiError, tellCheck, whyOf, type Feedback, type Fix } from '../ai';
import { again, tells, type Told } from '../ai/box';
import { clipIdea } from '../ai/note';
import { Badge, Consent, Fixes, graveAt, Line, Oops, Signed, useGrow, Waiting, WenFace } from '../ai/parts';
import { hush, playOne, stopAll, useDictation, usePlaying, useRecorder, whyFailed } from '../audio';
import { ai, common, tell } from '../copy';
import { dayNo, said } from '../engine';
import { deck } from '../play/deck';
import { back, replace } from '../router';
import { Clauses, cx } from '../steps/practice';
import { update, useLearn } from '../store';
import AskSheet from '../study/AskSheet';
import { keysOf, type Key } from '../study/SayKeys';
import WordSheet, { type WordAsk } from '../study/WordSheet';
import type { Clip } from '../types';
import { Btn, Failed, Loading, Sheet, Task, toast, Zh } from '../ui';
import { Keep } from '../ui/Keep';
import { useClip, useRefs, useWords } from '../useContent';
import { dayLabel } from './book-kit';
import { Empty } from './ca-kit';
import './Tell.css';

/** 讲一整段比念一句长 */
const LONGEST = 180;
/** 少于这么多字，看不出什么 */
const ENOUGH = 10;
/** 那几个词盖着还是掀开，记住上次的 */
const SHUT = 'kiwari.wen.words';

export default function Tell({ id }: { id: string }) {
  const { clip, failed, missing, retry } = useClip(id), out = () => back(`/play/${id}`);
  useEffect(() => { deck.pause(); return () => { hush(); stopAll(); }; }, []);
  if (clip?.lines.length) return <Ready clip={clip} out={out} />;
  return <Task title={tell.title} onClose={out} closeIcon="back">{missing || clip ? <Empty to="/find" label={common.toScenes} onGo={() => replace('/find')}>{common.noClip}</Empty> : failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

const Tool = ({ icon: Icon, label, on, onClick }: { icon: LucideIcon; label: string; on?: boolean; onClick(): void }) => (
  <button type="button" aria-pressed={on} onClick={onClick}><Icon size={20} aria-hidden="true" /><span>{label}</span></button>
);
const long = (s: string) => s.replace(/[\s、。]/g, '').length >= ENOUGH;

function Ready({ clip, out }: { clip: Clip; out(): void }) {
  // 隔了一天再来，写过的是「上次讲的」，框里空着重新讲；当天离开一会儿回来，字还在
  const { speed } = useLearn().prefs, [box0] = useState(() => { const x = tells.get(clip.id)?.v ?? {}; return x.now && dayNo(x.now.at) < dayNo(Date.now()) && long(x.now.text) ? again(x) : x; }), [now, setNow] = useState<Told | undefined>(box0.now), [last, setLast] = useState<Told | undefined>(box0.last);
  const text = now?.text ?? '', [wait, setWait] = useState<'wait' | AiError | null>(null), [want, setWant] = useState(false), [seenText, setSeenText] = useState(now?.fb ? text : '');
  const rec = useRecorder(LONGEST), dict = useDictation(), hearing = useRef(false), base = useRef(''), ctl = useRef<AbortController | null>(null), box = useRef<HTMLTextAreaElement>(null), result = useRef<HTMLElement>(null);
  const grave = graveAt(clip.id), whole = `tell:${clip.id}`, playing = usePlaying() === whole;

  const put = (n: Told | undefined, l = last) => { setNow(n); setLast(l); if (n || l) tells.put(clip.id, { ...(n ? { now: n } : {}), ...(l ? { last: l } : {}) }); else tells.drop(clip.id); };
  const setText = (s: string) => put(s || now?.fb ? { text: s, at: Date.now(), ...(now?.fb ? { fb: now.fb } : {}) } : undefined);
  const write = useRef(setText); write.current = setText;
  const count = () => update((l) => said(l, clip.id, Date.now()));
  useEffect(() => () => ctl.current?.abort(), []);
  // 说的话接在已经写好的后面
  useEffect(() => { if (hearing.current && dict.text) write.current(base.current + dict.text); }, [dict.text]);
  useGrow(box, text);
  // 真的讲了（说完了、录好了），听过的那里写一笔
  const was = useRef({ on: false, rec: rec.state });
  useEffect(() => { const w = was.current; was.current = { on: dict.on, rec: rec.state }; if ((w.on && !dict.on && long(text)) || (w.rec === 'recording' && rec.state === 'ready')) count(); }, [dict.on, rec.state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (wait || now?.fb) result.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, [wait, now?.fb]); // eslint-disable-line react-hooks/exhaustive-deps

  const going = rec.state === 'recording' || rec.state === 'asking', got = rec.state === 'ready' || rec.state === 'playing', has = !!text.trim();
  const quiet = () => { hush(); stopAll(); if (going) rec.stop(); if (dict.on) dict.stop(); };
  const speak = () => { quiet(); base.current = text && !/[\s。！？]$/.test(text) ? `${text} ` : text; dict.clear(); hearing.current = true; dict.start(); box.current?.scrollIntoView({ block: 'center' }); };
  const record = () => { if (dict.on) dict.stop(); hush(); if (going) rec.stop(); else rec.start(); };
  const hear = () => { if (playing) { stopAll(); return; } quiet(); void playOne(clip.track!.path, { key: whole, rate: speed }).then((ok) => { const why = whyFailed(); if (!ok && why) toast(why); }); };
  const run = () => {
    const of = text.trim(), c = new AbortController(); ctl.current?.abort(); ctl.current = c;
    quiet(); hearing.current = false; setWant(false); setWait('wait'); count();
    tellCheck(clip, of, c.signal).then((fb) => { if (c.signal.aborted) return; setWait(null); setSeenText(text); put({ text, at: Date.now(), fb }); }, (e: unknown) => { if (!c.signal.aborted) setWait(whyOf(e)); });
  };
  const check = () => { if (!long(text)) { toast(tell.short); box.current?.focus(); return; } box.current?.blur(); if (agreed()) run(); else { quiet(); setWant(true); } };
  /** 重新讲：这次的变成「上次讲的」，能对着看 */
  const restart = () => { ctl.current?.abort(); quiet(); hearing.current = false; dict.clear(); rec.clear(); setWait(null); setSeenText(''); const x = again({ now, last }); put(undefined, x.last); box.current?.closest('.taskbody')?.scrollTo({ top: 0 }); };

  const fb = now?.fb, fresh = !!fb && seenText.trim() === text.trim(), state = dict.on ? tell.listening : dict.error ? (dict.error === 'denied' ? tell.denied : tell.failed) : rec.error ?? (rec.state === 'asking' ? common.mic.asking : going || got ? tell.recordNote : dict.can ? tell.micNote : null);
  /** 底下只有一个按钮：说 → 说完了 → 让文桑看看。看过了、没再改，就是重新讲 */
  const main = dict.on ? <Btn kind="primary" wide onClick={dict.stop}><Square size={18} fill="currentColor" />{tell.dictateStop}</Btn>
    : going ? <Btn kind="primary" wide onClick={record}><Square size={18} fill="currentColor" />{rec.state === 'asking' ? common.mic.asking : tell.recordStop(Math.floor(rec.seconds))}</Btn>
    : fresh ? <Btn wide onClick={restart}><RotateCcw size={18} />{tell.restart}</Btn>
    : has || (!dict.can && !rec.supported) ? <Btn kind="primary" wide disabled={wait === 'wait' || !has} onClick={check}>{tell.check}<Badge /></Btn>
    : dict.can ? <Btn kind="primary" wide onClick={speak}><MessageSquareText size={20} />{tell.dictate}</Btn>
    : <Btn kind="primary" wide onClick={record}><Mic size={20} />{got ? tell.recordAgain : tell.record}</Btn>;
  return (
    <Task title={tell.title} onClose={out} closeIcon="back" foot={main}>
      <p className="tl-about">{tell.about}</p>
      <Words clip={clip} onOpen={quiet}>{clip.track ? <Btn kind="text" aria-pressed={playing} onClick={hear}>{playing ? <Square size={15} fill="currentColor" /> : <Headphones size={18} />}{playing ? tell.hearStop : tell.hear}</Btn> : null}</Words>
      <section className="tl-write">
        <label htmlFor="tl-box">{dict.can ? tell.label : tell.labelType}</label>
        <textarea id="tl-box" ref={box} lang="ja" rows={4} maxLength={1200} value={text} readOnly={dict.on} className={dict.on ? 'on' : undefined} onChange={(e) => setText(e.target.value)} />
        {state ? <p className={cx('tl-note', !!(rec.error || dict.error) && !dict.on && 'bad')} role="status"><Zh>{state}</Zh></p> : null}
        {dict.on || going ? null : <div className="tl-tools">
          {has && dict.can ? <Tool icon={MessageSquareText} label={tell.dictateMore} onClick={speak} /> : null}
          {rec.supported && (dict.can || has) ? <Tool icon={Mic} label={got ? tell.recordAgain : tell.record} onClick={record} /> : null}
          {got ? <Tool icon={rec.state === 'playing' ? Square : Play} label={tell.mine} on={rec.state === 'playing'} onClick={() => { hush(); if (rec.state === 'playing') rec.stop(); else rec.play(); }} /> : null}
          {has && !fresh ? <Tool icon={RotateCcw} label={tell.restart} onClick={restart} /> : null}
        </div>}
      </section>
      {wait || fb ? (
        <section ref={result} className="tl-ai in-view" aria-live="polite">
          {wait === 'wait' ? <Waiting text={tell.seeing} onStop={() => { ctl.current?.abort(); setWait(null); }} /> : wait ? <Oops e={wait} onRetry={run} /> : null}
          {fb && wait !== 'wait' ? <>{fresh ? null : <p className="tl-older">{tell.older}</p>}<Result clip={clip} fb={fb} grave={grave} /></> : null}
        </section>
      ) : null}
      {last ? <Last told={last} /> : null}
      {want ? <Sheet title={ai.consent.title} onClose={() => setWant(false)}><Consent title={false} onOk={run} onNo={() => setWant(false)} /></Sheet> : null}
    </Task>
  );
}

/** 场合，和几个能用上的词。长对话跟着换地方分开写：一件事好几步，光有几个词想不起先后 */
function Words({ clip, onOpen, children }: { clip: Clip; onOpen(): void; children: ReactNode }) {
  const refs = useRefs(), words = useWords(true), { kana } = useLearn().prefs, keys = useMemo(() => keysOf(clip, (w) => refs?.[`w:${w}`]?.length ?? 1), [clip, refs]);
  const [shut, setShut] = useState(() => { try { return localStorage.getItem(SHUT) === '0'; } catch { return false; } }), [card, setCard] = useState<Key | null>(null), [ask, setAsk] = useState<WordAsk | null>(null);
  const flip = () => { setShut(!shut); try { localStorage.setItem(SHUT, shut ? '1' : '0'); } catch { /* 下次还是掀开的 */ } };
  const parts = clip.parts?.length ? clip.parts : [{ id: clip.id, from: 0 }], till = (i: number) => parts[i + 1]?.from ?? clip.lines.length;
  // 弹层放在卡片外面，不沾卡片的样式
  return (
    <>
    <section className="card tl-words">
      {parts.map((x, i) => (
        <div key={i}>
          <p>{i && 'gap' in x && x.gap ? <Zh>{x.gap}</Zh> : <Clauses seg={clip.seg ?? clip.scene} />}</p>
          {shut ? null : <ul aria-label={tell.words}>{keys.filter((k) => k.line >= x.from && k.line < till(i)).map((k) => (
            <li key={`${k.line}/${k.spot.s}/${k.ja}`}><button type="button" lang="ja" onClick={() => { onOpen(); setCard(k); }}>{words?.[k.ja] && /[\u4e00-\u9fff々]/.test(k.ja) && kana ? <ruby>{k.ja}<rt aria-hidden="true">{words[k.ja].read}</rt></ruby> : k.ja}</button></li>
          ))}</ul>}
        </div>
      ))}
      <div className="tl-row">{keys.length ? <Btn kind="text" aria-pressed={!shut} onClick={flip}>{shut ? <Eye size={18} /> : <EyeOff size={18} />}{shut ? tell.open : tell.shut}</Btn> : null}{children}</div>
    </section>
      {card ? <WordSheet clip={clip} line={card.line} spot={card.spot} onClose={() => { if (!ask) setCard(null); }} onAsk={setAsk} /> : null}
      {ask ? <AskSheet {...ask} onClose={() => setAsk(null)} /> : null}
    </>
  );
}

/** 文桑看过以后：听的人听成了什么；会听不懂的；能更自然的；整段怎么讲 */
function Result({ clip, fb, grave }: { clip: Clip; fb: Feedback; grave: boolean }) {
  const hard = fb.fixes.filter((f) => f.hard), soft = fb.fixes.filter((f) => !f.hard), note = (f: Fix) => clipIdea(clip, { j: f.better, zh: f.zh, why: ai.was(f.why, f.said) });
  return (
    <>
      <div className="tl-head"><WenFace grave={grave} /><div><h2 className="h2"><Zh>{tell.reached[fb.reached]}</Zh></h2><p><small>{tell.got}</small><Zh>{fb.got}</Zh></p></div></div>
      {hard.length ? <><h3>{tell.hard}</h3><Fixes fixes={hard} mine={tell.said} note={note} /></> : null}
      {soft.length ? <><h3>{tell.soft}</h3><Fixes fixes={soft} mine={tell.said} note={note} /></> : null}
      {fb.fixes.length ? null : <h3>{tell.none}</h3>}
      {fb.better ? <><h3>{tell.whole}</h3><div className="card tl-whole"><Line j={fb.better} zh={fb.better.zh}><Keep kind="text" note={clipIdea(clip, { j: fb.better, zh: fb.better.zh })} /></Line></div></> : null}
      <Signed />
    </>
  );
}

/** 上次讲的：先收着，点开对着看 */
function Last({ told }: { told: Told }) {
  const [open, set] = useState(false);
  return (
    <section className="tl-last">
      <button type="button" aria-expanded={open} onClick={() => set(!open)}>{tell.last(dayLabel(dayNo(told.at), dayNo(Date.now())))}<ChevronDown size={18} aria-hidden="true" /></button>
      {open ? <div className="card"><p lang="ja">{told.text}</p>{told.fb?.better ? <><h3>{tell.lastBetter}</h3><Line j={told.fb.better} zh={told.fb.better.zh} /><Signed /></> : null}</div> : null}
    </section>
  );
}
