/** 日语怎么说：打中文，先给对话里现成的、有录音的，再让文桑写几种。放在「找」里 */
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { agreed, howToSay, whyOf, type AiError, type To } from '../ai';
import { howto, wrote } from '../ai/box';
import { Drill } from '../ai/Drill';
import { flat } from '../ai/ja';
import { mineLike } from '../ai/mine';
import { freeIdea } from '../ai/note';
import { Badge, Consent, Line, Oops, Signed, useGrow, useHush, Waiting } from '../ai/parts';
import { hush } from '../audio';
import { UNITS, unitOf, type SearchRow } from '../content';
import { ai } from '../copy';
import { playList } from '../play/open';
import { go } from '../router';
import { dayNo } from '../engine';
import { useLearn } from '../store';
import { Btn, IconBtn, Ja, Zh } from '../ui';
import { signOf } from '../world';
import { dayLabel } from './book-kit';
import { GoRow, HornBtn, KeepFound, KeepIcon, rowSound, useOne } from './ca-kit';
import { placeOf } from './ca-search';
import './HowToSay.css';

const words = ai.how, TOS: To[] = ['staff', 'close', 'boss'];
/** 换几种，最多攒这么多；最近问过的，列几句 */
const MANY = 8, RECENT = 5;
const keyOf = (zh: string, to: To | null, at: string) => `${at ? `${at}/` : ''}${to ?? ''}/${flat(zh)}`;

/** 框里还写着今天写的：从别处回来，直接打开给他看 */
export const wroteToday = (at = ''): boolean => { const x = wrote.get(at); return !!x?.v.zh && dayNo(x.at) === dayNo(Date.now()); };

/**
 * text：外面已经打好的中文；空着的话，接着上次写的，回答也在，点叉才清。
 * at：在哪个地方打开的，大场景的号（5）或者小地方的编号（5.3）。提示词里写上，记进手帐也归在那儿
 */
export default function HowToSay({ text, at = '' }: { text: string; at?: string }) {
  const [old] = useState(() => { const x = wrote.get(at); return x?.v.zh && (!text || x.v.zh === text) ? x : null; });
  /** from：看的是在哪儿问过的那一句。自己一改字，就是在这儿问的了 */
  const [{ zh, to, from }, set] = useState(() => old?.v ?? { zh: text, to: null as To | null, from: at }), [touched, setTouched] = useState(!!text);
  const [now, setNow] = useState<{ key: string; e?: AiError } | null>(null), [want, setWant] = useState(false), [, bump] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null), ctl = useRef<AbortController | null>(null), wen = useRef<HTMLElement>(null), top = useRef<HTMLDivElement>(null), said = zh.trim(), key = keyOf(said, to, from), scene = from ? UNITS[from]?.scene ?? Number(from) : undefined;
  const got = said ? howto.get(key)?.v ?? null : null, busy = !!now && !now.e && now.key === key;
  /** 拨了、写了就存下，去别处看一眼回来还在 */
  const put = (x: Partial<{ zh: string; to: To | null; from: string }>) => { const v = { zh, to, from: at, ...x }; setTouched(true); set(v); if (v.zh.trim()) wrote.put(at, v); else wrote.drop(at); };
  // 外面换了字，跟着换，问了才算这里写的；外面清空了，这里写着的不动
  const outer = useRef(text);
  useEffect(() => { if (text === outer.current) return; outer.current = text; if (text) { setTouched(true); set((x) => ({ zh: text, to: x.to, from: at })); } }, [text, at]);
  // 改了字、换了对象，刚才问的就不等了
  useEffect(() => { ctl.current?.abort(); setNow(null); setWant(false); }, [key]);
  // 现成的几句在前面，文桑的在它们后面：点了以后带他过去
  useEffect(() => { if (now || want) wen.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, [now, want]);
  useHush(); useGrow(box, zh);

  const run = () => {
    const c = new AbortController(), had = howto.get(key)?.v.ways ?? []; ctl.current?.abort(); ctl.current = c;
    setWant(false); setNow({ key });
    howToSay(said, to, had.map((w) => w.ja), from, c.signal).then(
      (x) => { if (c.signal.aborted) return; if (text) wrote.put(at, { zh, to, from }); howto.put(key, { zh: said, to, at: from, ways: [...had, ...x.ways.filter((w) => !had.some((h) => flat(h.ja) === flat(w.ja)))].slice(0, MANY), note: x.note || (had.length ? howto.get(key)?.v.note ?? '' : '') }); setNow(null); bump((n) => n + 1); },
      (e: unknown) => { if (!c.signal.aborted) setNow({ key, e: whyOf(e) }); });
  };
  const send = () => { if (!said || busy) return; if (matchMedia('(pointer:coarse)').matches) box.current?.blur(); if (agreed()) run(); else setWant(true); };
  const today = dayNo(Date.now()), recent = howto.all().filter((x) => x.id !== key).slice(0, RECENT);
  /** 点开问过的一句：直接看回答，不再发 */
  const open = (x: { zh: string; to: To | null; at: string }) => { hush(); put({ zh: x.zh, to: x.to, from: x.at }); top.current?.scrollIntoView({ block: 'start' }); };
  return (
    <div className="how" ref={top}>
      <h2 className="how-head h2">{words.title}<Badge /></h2>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label htmlFor="how-box">{words.label}{old && !touched ? <b>{dayNo(old.at) === today ? words.justNow : words.last(dayLabel(dayNo(old.at), today))}</b> : null}</label>
        <div className="how-box"><textarea id="how-box" ref={box} rows={1} maxLength={120} enterKeyHint="send" value={zh} onChange={(e) => put({ zh: e.target.value.replace(/\n/g, '') })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
          {zh ? <IconBtn label={words.clear} onClick={() => { put({ zh: '' }); box.current?.focus(); }}><X size={20} /></IconBtn> : null}</div>
        <div className="how-to" role="group" aria-label={words.whom}><span aria-hidden="true">{words.whom}</span>{TOS.map((t) => <button key={t} type="button" aria-pressed={to === t} onClick={() => put({ to: to === t ? null : t })}>{words.to[t]}</button>)}</div>
        {got || want || now ? null : <Btn type="submit" kind="primary" wide disabled={!said}>{words.go}<Badge /></Btn>}
      </form>
      <Found zh={said} scene={scene} />
      <section className="how-wen" aria-live="polite" ref={wen}>
        {got ? <>
          <h3>{words.byWen}<Badge /></h3>
          {got.note ? <p className="how-note"><Zh>{got.note}</Zh></p> : null}
          {got.ways.length ? <ul className="card">{got.ways.map((w) => {
            const note = freeIdea({ j: w, zh: said, why: w.when, place: scene });
            return <li key={w.ja}><Line j={w}>{w.to || w.when ? <p className="how-when">{w.to ? <b>{words.fits[w.to]}</b> : null}<Zh>{w.when}</Zh></p> : null}</Line><KeepIcon note={note} /><Drill j={w} note={note} /></li>;
          })}</ul> : null}
        </> : null}
        {want ? <Consent onOk={run} onNo={() => setWant(false)} /> : busy ? <Waiting text={words.waiting} onStop={() => { ctl.current?.abort(); setNow(null); }} /> : now?.e ? <Oops e={now.e} onRetry={run} />
          : got ? <div className="how-foot">{got.ways.length && got.ways.length < MANY ? <Btn kind="soft" small onClick={send}>{words.more}</Btn> : <span />}{got.ways.length ? <Signed /> : null}</div>
          : null}
      </section>
      {recent.length ? <section className="how-old">
        <h3>{words.recent}</h3>
        <ul className="card">{recent.map(({ id, v, at: t }) => <li key={id}><button type="button" onClick={() => open(v)}><span><Zh>{v.zh}</Zh><small>{[v.to && words.fits[v.to], v.at && signOf(UNITS[v.at]?.scene ?? Number(v.at)), dayLabel(dayNo(t), today)].filter(Boolean).join(' · ')}</small></span><ChevronRight size={18} aria-hidden="true" /></button></li>)}</ul>
      </section> : null}
    </div>
  );
}

/** 对话里现成的。停下来不打字了再找；一句像的都没有就不出 */
function Found({ zh, scene }: { zh: string; scene?: number }) {
  const [st, set] = useState<{ zh: string; rows: SearchRow[] }>({ zh: '', rows: [] }), one = useOne(), { speed, kana } = useLearn().prefs;
  useEffect(() => {
    if (!zh) { set({ zh, rows: [] }); return; }
    let on = true; const t = setTimeout(() => { mineLike(zh, scene).then((rows) => { if (on) set({ zh, rows }); }, () => { if (on) set({ zh, rows: [] }); }); }, 350);
    return () => { on = false; clearTimeout(t); };
  }, [zh, scene]);
  if (!st.rows.length) return null;
  const clips = st.rows.filter((r) => placeOf(r).kind === 'clip').map((r) => r[0]);
  return (
    <section className="how-app">
      <h3>{words.inApp}</h3>
      <ul className="card">{st.rows.map((r) => {
        const [id, i, ja, mean, read] = r, k = `how:${id}:${i}`, { kind, to } = placeOf(r), unit = UNITS[unitOf(id)], place = `${signOf(unit.scene)} · ${unit.name}`;
        return (
          <li key={k}>
            <HornBtn one={one} k={k} ja={ja} onClick={() => { hush(); void one.tap(k, () => rowSound(id, i, speed)); }} />
            <GoRow className="ca-grow" to={to} onGo={() => { if (kind === 'clip') playList({ by: 'search' }, clips, id, i); else go(to); }}><p><Ja p={{ ja, ruby: read.includes('{') ? read : undefined }} kana={kana} /></p><p className="zh"><Zh>{mean}</Zh></p><small><Zh>{place}</Zh></small></GoRow>
            <KeepFound id={id} i={i} ja={ja} />
          </li>
        );
      })}</ul>
    </section>
  );
}
