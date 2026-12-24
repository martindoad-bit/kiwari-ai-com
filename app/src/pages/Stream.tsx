/** 泛听（/stream）：一段接一段放。走路、做饭时听的，所以进来就放，按钮大，看一眼就知道在放什么 */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Bookmark, Check, ChevronDown, FileText, Pause, Play, SkipBack, SkipForward, Timer } from 'lucide-react';
import { BLOCKED, rateOf, useStream, type StreamItem } from '../audio';
import { SCENES, UNITS, getClip, getHas, unitOf } from '../content';
import { book, common, listen, stream, study } from '../copy';
import { dayNo, fitWant, headOf, hear, toggleLater } from '../engine';
import { finish, openFrom, sceneNoOf } from '../queue';
import { back, replace, usePath } from '../router';
import { getLearn, keep, setPrefs, update, useLearn } from '../store';
import { Clauses, Kbd, SpeedBtn, Where, cx } from '../steps/practice';
import AskSheet from '../study/AskSheet';
import { afterBack } from '../study/SayGo';
import WordSheet, { type WordAsk } from '../study/WordSheet';
import type { Clip, Learn, Note, Range } from '../types';
import { Ja, Loading, Sheet, Task, Zh, who } from '../ui';
import { Tap, type Spot } from '../ui/Tap';
import { picking } from '../ui/pick';
import { useKeys } from '../ui/keys';
import { useKept } from '../notes';
import { FROMS, PARTS, countsOf, idsOf, noteLines, pickUp, type From, type Left, type Part } from './streamQueue';
import './Stream.css';

/* ---------- 放哪些 ---------- */
const LEFT = 'kiwari.stream';
const lefts = (): Record<string, Left> => { try { const x = JSON.parse(localStorage.getItem(LEFT) ?? '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
const leave = (key: string, x: Left) => { try { localStorage.setItem(LEFT, JSON.stringify({ ...lefts(), [key]: x })); } catch { /* 存不下就从头放 */ } };
const placeOf = (r: Pick<Range, 'scene' | 'unit'>) => (r.unit ? UNITS[r.unit]?.name : SCENES.find((s) => s.no === r.scene)?.name) ?? '';
const levelOf = (r: Range) => common.levels[r.want].name;

/** 学习本里只放一部分的时候，写出是哪一部分 */
function partName(part: Part | null): string | null {
  if (!part) return null;
  if (part !== 'last') return stream.source.notesOf(book.tabs[part]);
  const [xs] = noteLines(getLearn(), 'last').values(), n = dayNo(Date.now()) - dayNo(xs[0].at);
  return stream.source.notesOn(n === 1 ? common.day.yesterday : common.day.ago(n));
}
/** 一批：进来的时候排好，放的过程中不再变 */
interface Queue { key: string; ids: string[]; at: number; notes: Map<string, Note[]> }
function useQueue(from: From, range: Range | null, part: Part | null): Queue | null {
  const [q, set] = useState<Queue | null>(null), key = from === 'here' && range ? `${range.scene}/${range.unit}/${range.want}` : part ? `${from}/${part}` : from;
  useEffect(() => {
    let on = true;
    const make = (has?: Parameters<typeof idsOf>[4]) => {
      if (!on) return; on = false;
      const l = getLearn(), now = Date.now();
      set({ key, notes: from === 'notes' ? noteLines(l, part, now) : new Map(), ...pickUp(from, idsOf(from, l, range, now, has, part), lefts()[key] ?? null, now) });
    };
    // 哪段里有记过的东西，要读一个表才知道。读得慢就不等了
    if (from === 'here') { const t = setTimeout(make, 800); getHas().then(make, () => make()); return () => { on = false; clearTimeout(t); }; }
    make();
    return () => { on = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return q?.key === key ? q : null;
}

export default function Stream() {
  const learn = useLearn(), path = usePath();
  const range = useMemo(() => (learn.range ? fitWant(learn.range) : null), [learn.range]);
  const counts = countsOf(learn, range), query = new URLSearchParams(path.split('?')[1]), want = query.get('from') as From | null, show = query.get('show') as Part | null;
  // 第一次定下来就不再动：放着放着「回头再听」取消光了，也不换来源
  const asked = want && FROMS.includes(want) ? want : 'here', held = useRef<From | null>(null);
  const from = held.current === asked || counts[asked] ? asked : FROMS.find((f) => counts[f]) ?? null;
  held.current = from;
  useEffect(() => { if (!from) replace('/'); }, [from]); // 什么都还没选过：去首页选
  if (!from) return null;
  const part = from === 'notes' && show && PARTS.includes(show) && noteLines(learn, show).size ? show : null;
  return <Playing from={from} part={part} range={range} learn={learn} counts={counts} />;
}

/** 现在放到的这一条，读好了才换上，免得一闪 */
interface Shown { id: string; clip: Clip | null; notes: Note[] }
function useShown(q: Queue | null, at: number): Shown | null {
  const [x, set] = useState<Shown | null>(null), id = q?.ids[at], notes = id ? q!.notes.get(id) ?? [] : [];
  useEffect(() => {
    if (!id) return;
    let on = true;
    getClip(notes[0]?.from.clip ?? id).catch(() => null).then((clip) => { if (on) set({ id, clip, notes }); });
    return () => { on = false; };
  }, [id, q]); // eslint-disable-line react-hooks/exhaustive-deps
  return x;
}

function Playing({ from, part, range, learn, counts }: { from: From; part: Part | null; range: Range | null; learn: Learn; counts: Record<From, number> }) {
  const q = useQueue(from, range, part), notes = from === 'notes', kana = learn.prefs.kana;
  const [until, setUntil] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'from' | 'timer' | null>(null);
  const [text, setText] = useState(false);
  const [word, setWord] = useState<{ clip: Clip; line: number; spot: Spot } | null>(null);
  const [ask, setAsk] = useState<WordAsk | null>(null);

  const get = async (i: number): Promise<StreamItem | null> => {
    const id = q?.ids[i]; if (!id) return null;
    const n = q.notes.get(id)?.[0].from;
    if (n) {
      const clip = await getClip(n.clip).catch(() => null), me = clip?.lines[n.line];
      return { key: id, recording: id, title: n.ja, by: n.zh, times: 2, rate: clip && me ? rateOf(clip, me.isMe, 1) : 1 };
    }
    const clip = await getClip(id); if (!clip) return null;
    return { key: id, recording: clip.track.path, title: clip.title, by: UNITS[unitOf(id)]?.name ?? placeOf({ scene: sceneNoOf(id), unit: null }), starts: clip.track.starts, rateAt: (l) => rateOf(clip, clip.lines[l]?.isMe ?? false, 1), secs: headOf(id)?.sec };
  };
  const s = useStream(q?.key ?? '', {
    count: q?.ids.length ?? 0, get, speed: learn.prefs.speed, first: q?.at, until,
    onHeard: (x, secs) => { if (notes) return; void getHas().catch(() => undefined).then((has) => { update((l) => hear(l, x.key, secs, Date.now(), has)); finish(x.key); keep(); }); },
  });
  const now = useShown(q, s.at), clip = now?.clip ?? null, id = q?.ids[s.at];

  // 点「泛听」进来就放，手机可以直接放进口袋。刷新、从外面直接打开的，浏览器不让自己放，等他点
  useEffect(() => { if (q && navigator.userActivation?.hasBeenActive !== false) s.to(q.at); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (q) leave(q.key, { ids: q.ids, at: s.at, t: Date.now() }); }, [q, s.at]);
  useEffect(() => { if (s.slept) setUntil(null); }, [s.slept]);

  // 点词看意思的时候先停，看完接着放
  const was = useRef(false);
  const hold = () => { was.current = s.playing; s.pause(); };
  const go_ = () => { if (was.current) s.toggle(); was.current = false; };
  const deeper = (line: number) => { if (clip) openFrom(notes ? [clip.id] : q!.ids, clip.id, line); };

  const label = (f: From) => (f === 'here' ? (range ? stream.source.here(placeOf(range), levelOf(range)) : '') : stream.source[f]);
  const name = useMemo(() => partName(part), [part]);
  const count = (f: From) => (counts[f] ? (f === 'notes' ? stream.source.lines : stream.source.clips)(counts[f]) : stream.source.none);
  const later = !!(id && learn.clips[id]?.later), said = s.waiting ? stream.waiting : s.slept ? stream.timer.done : !s.error || s.error === BLOCKED ? '' : s.error === common.sound.cut ? s.error : stream.failed;
  useKeys({ ' ': s.toggle, ArrowLeft: s.prev, ArrowRight: s.next, s: !notes && (() => setText(!text)) });

  return (
    <Task title={stream.title} onClose={() => back('/')} closeIcon="back" right={<SpeedBtn speed={learn.prefs.speed} />} foot={
      // 用鼠标点过的，焦点不留在上面：空格一直是放和停
      <div className="sm-dock" onClick={(e) => { if (e.detail) (document.activeElement as HTMLElement | null)?.blur(); }}>
        <p className={cx('sm-said', !said && 'vh')} role="status">{said || (s.playing && s.loading ? common.sound.loading : '')}</p>
        <div className="sm-keys">
          <button type="button" className="sm-key" onClick={s.prev} aria-label={notes ? stream.prevLine : stream.prev}><SkipBack size={28} fill="currentColor" /></button>
          <button type="button" className={cx('sm-big', s.playing && s.loading && 'slow')} data-main onClick={s.toggle} aria-label={s.playing ? common.pause : common.play}>{s.playing ? <Pause size={34} fill="currentColor" /> : <Play size={34} fill="currentColor" />}<Kbd>{common.spaceKey}</Kbd></button>
          <button type="button" className="sm-key" onClick={s.next} aria-label={notes ? stream.nextLine : stream.next}><SkipForward size={28} fill="currentColor" /></button>
        </div>
        <div className="sm-more">
          {notes
            ? <button type="button" onClick={() => deeper(now?.notes[0]?.from.line ?? 0)} disabled={!clip}><ArrowRight size={20} />{study.card.openClip}</button>
            : <><button type="button" aria-pressed={text} onClick={() => setText(!text)}><FileText size={20} />{text ? stream.hideText : stream.showText}</button>
              <button type="button" aria-pressed={later} disabled={!id} onClick={() => { update((l) => toggleLater(l, id!, Date.now())); keep(); }}><Bookmark size={20} fill={later ? 'currentColor' : 'none'} />{stream.later}</button></>}
          <button type="button" aria-pressed={!!until} aria-haspopup="dialog" onClick={() => setSheet('timer')}><Timer size={20} />{until ? <Left_ until={until} /> : stream.timer.label}</button>
        </div>
      </div>
    }>
      <button type="button" className="sm-from card" aria-haspopup="dialog" onClick={() => setSheet('from')}>
        <span><strong>{name ?? label(from)}</strong><small>{q ? (notes ? stream.placeLine : stream.place)(s.at + 1, q.ids.length) : ' '}</small></span><ChevronDown size={20} />
      </button>
      {!now ? <Loading /> : notes ? <Sentence now={now} kana={kana} /> : clip && text ? (
        <Script clip={clip} line={id === clip.id ? s.line : -1} learn={learn} onLine={s.from} onDeeper={() => deeper(id === clip.id ? s.line : 0)} onWord={(line, spot) => { hold(); setWord({ clip, line, spot }); }} />
      ) : clip ? <Stage clip={clip} line={id === clip.id ? s.line : 0} /> : null}

      {sheet === 'from' ? <Sheet title={stream.source.label} onClose={() => setSheet(null)}>
        <Picks items={FROMS.map((f) => ({ key: f, name: label(f) || common.names.scenes, about: f === 'notes' && counts.notes ? stream.source.notesAbout : undefined, side: count(f), off: !counts[f] }))} on={part ? null : from}
          onPick={(f) => { setSheet(null); /* 弹层自己会退一条 */ if (f !== from || part) afterBack(() => replace(`/stream?from=${f}`)); }} />
      </Sheet> : null}
      {sheet === 'timer' ? <Sheet title={stream.timer.label} onClose={() => setSheet(null)}>
        <Picks items={[0, 15, 30].map((m) => ({ key: m, name: m ? stream.timer.after(m) : stream.timer.off }))} on={until ? -1 : 0} onPick={(m) => { setUntil(m ? Date.now() + m * 60_000 : null); setSheet(null); }} />
      </Sheet> : null}
      {word ? <WordSheet {...word} onClose={() => { if (!ask) { setWord(null); go_(); } }} onAsk={setAsk} /> : null}
      {ask ? <AskSheet {...ask} onClose={() => setAsk(null)} /> : null}
    </Task>
  );
}

/** 还有几分钟停 */
function Left_({ until }: { until: number }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => { tick(Date.now()); const t = setInterval(() => tick(Date.now()), 10_000); return () => clearInterval(t); }, [until]);
  return <>{stream.timer.left(Math.max(0, Math.ceil((until - now) / 60_000)))}</>;
}

/** 弹层里几选一 */
const Picks = <K extends string | number>({ items, on, onPick }: { items: { key: K; name: string; about?: string; side?: string; off?: boolean }[]; on: K | null; onPick(k: K): void }) => (
  <div className="sm-picks">{items.map((x) => (
    <button key={x.key} type="button" aria-pressed={x.key === on} disabled={x.off} onClick={() => onPick(x.key)}>
      <span><strong>{x.name}</strong>{x.about ? <small>{x.about}</small> : null}</span>{x.side ? <em>{x.side}</em> : null}<Check size={20} aria-hidden="true" />
    </button>
  ))}</div>
);

/** 长对话换了地方，就写那句过场 */
const gapAt = (clip: Clip, line: number) => clip.parts?.filter((p) => p.gap && p.from <= line).at(-1)?.gap;
/** 只听的时候：标题大，瞄一眼就知道在放什么；场合在下面 */
const Stage = ({ clip, line }: { clip: Clip; line: number }) => {
  const gap = gapAt(clip, line);
  return <section className="sm-stage"><h1><Zh>{clip.title}</Zh></h1><p key={gap} className="in-view">{gap ? <Zh>{gap}</Zh> : <Clauses seg={clip.seg ?? clip.scene} />}</p></section>;
};
/** 学习本里的一句 */
const Sentence = ({ now, kana }: { now: Shown; kana: boolean }) => {
  const f = now.notes[0].from, inside = now.notes.filter((n) => n.kind !== 'line');
  return (
    <section className="sm-stage sm-one">
      <h1><Ja p={f} kana={kana} /></h1><p><Zh>{f.zh}</Zh></p>
      {inside.length ? <ul>{inside.map((n) => <li key={n.id}><b lang="ja">{n.ja}</b><Zh>{n.zh}</Zh></li>)}</ul> : null}
      {now.clip ? <Where small clip={now.clip} /> : null}
    </section>
  );
};

/** 跟着看：正在放的那句亮着、自己滚到看得见；点一句从那句放，点词看意思 */
function Script({ clip, line, learn, onLine, onWord, onDeeper }: { clip: Clip; line: number; learn: Learn; onLine(i: number): void; onWord(i: number, spot: Spot): void; onDeeper(): void }) {
  const { kana, show } = learn.prefs, zh = show === 'zh', kept = useKept();
  const list = useRef<HTMLOListElement>(null), touched = useRef(0);
  // 他自己在翻的时候不跟他抢
  useEffect(() => { if (Date.now() - touched.current > 4000) list.current?.querySelector('.now')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, [clip, line]);
  const touch = () => { touched.current = Date.now(); };
  const toggle = (on: boolean, name: string, f: () => void): ReactNode => <button type="button" aria-pressed={on} onClick={f}><i>{on ? <Check size={14} strokeWidth={3} /> : null}</i>{name}</button>;
  return (
    <section className="sm-text" onWheel={touch} onTouchMove={touch}>
      <h1 className="h2"><Zh>{clip.title}</Zh></h1>
      <Where small clip={clip} />
      <div className="card">
        <header><div className="pr-toggles" role="group" aria-label={common.textOptions}>{toggle(kana, common.kana, () => setPrefs({ kana: !kana }))}{toggle(zh, common.zh, () => setPrefs({ show: zh ? 'ja' : 'zh' }))}</div></header>
        <ol ref={list}>{clip.lines.map((l, i) => {
          const gap = clip.parts?.find((p) => p.from === i)?.gap;
          return (
            <Fragment key={i}>
              {gap ? <li className="gap"><Zh>{gap}</Zh></li> : null}
              <li className={cx(i === line && 'now', l.isMe && 'me')} aria-current={i === line ? 'true' : undefined} onClick={(e) => { if (!picking(e)) onLine(i); }}>
                <button type="button" className="who" aria-label={listen.aria.from(i + 1, who(l))} onClick={(e) => { e.stopPropagation(); onLine(i); }}>{who(l)}</button>
                <Tap line={l} kana={kana} kept={kept} onPick={(spot) => onWord(i, spot)} />
                {zh ? <span className="zh"><Zh>{l.zh}</Zh></span> : null}
              </li>
            </Fragment>
          );
        })}</ol>
      </div>
      <button type="button" className="btn text" onClick={onDeeper}>{stream.slowly}<ArrowRight size={18} /></button>
    </section>
  );
}
