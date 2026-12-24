/**
 * 一问一答 /unit/编号/quick：听一句，自己答一句。一直有下一句；看字、看意思、怎么答、录音、选意思都在手边，都可以不碰。
 * ?ask=1.1-Q1 只问这一件事，?units=1.1,1.2 几件事一起问
 */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ListChecks, MessageCircleReply, SlidersHorizontal, X } from 'lucide-react';
import { preload } from '../audio';
import { UNITS } from '../content';
import { askName, common, phrases, practice } from '../copy';
import { answered } from '../engine';
import { back } from '../router';
import { ALL, answersTo, keyOf, mergeUnits, nextItem, poolFor, waysOf, type Pick } from '../steps/ask';
import { Compare } from '../steps/Compare';
import { Look } from '../steps/Look';
import { optionsFor } from '../steps/options';
import { SpeedBtn } from '../steps/practice';
import { Choices, clampMs, Ear, MiniPlay, Prompt, Said, Steer, toTop, useSalt, useVoice } from '../steps/qz';
import { ToolBtn } from '../steps/SayLine';
import { getLearn, update, useLearn } from '../store';
import { LEVEL_NAME, LEVELS, type Phrase, type QuickItem, type Unit } from '../types';
import { Btn, Failed, Loading, Sheet, Task } from '../ui';
import { useKeys } from '../ui/keys';
import { useUnits } from '../steps/useUnits';
import { cx, Empty, KeepIcon, Missing, phraseNote } from './ca-kit';
import { Answers, canAnswer, useHomes } from './Phrases';
import './QuickPage.css';

const words = practice.quick;
export default function QuickPage({ id }: { id: string }) {
  const { ids, units, failed, retry, q } = useUnits(id), ask = q.get('ask'), unit = useMemo(() => units && mergeUnits(units), [units]);
  if (!ids.length) return <Missing />;
  const close = () => back(`/unit/${id}`), sub = ids.length > 1 ? phrases.several(UNITS[ids[0]].name, ids.length) : UNITS[ids[0]].name;
  if (!unit) return <Task title={words.title} sub={sub} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
  if (!unit.asks.length) return <Task title={words.title} sub={sub} closeIcon="back" onClose={close}><Empty to={`/unit/${unit.id}`} label={common.back} onGo={close}>{words.empty}</Empty></Task>;
  return <Look><Run key={`${ids}/${ask}`} units={units!} unit={unit} name={ids.join()} sub={sub} ask={ask} close={close} /></Look>;
}

/** 开着就一直开着的几样，直到他关掉：换下一句、下次进来都一样 */
interface Stay { ja: boolean; zh: boolean; quiz: boolean; answer: boolean }
const SHUT: Stay = { ja: false, zh: false, quiz: false, answer: false };
/** 挑的哪几件、哪几个难度，开着哪几样，存在这台设备上 */
const KEY = 'kiwari.quick', STAY = 'kiwari.quick.stay';
const read = <T,>(key: string, or: T): T => { try { const x = JSON.parse(localStorage.getItem(key) ?? 'null') as T | null; return x && typeof x === 'object' ? x : or; } catch { return or; } };
const write = (key: string, x: unknown) => { try { localStorage.setItem(key, JSON.stringify(x)); } catch { /* 存不了，下次从全部开始 */ } };
/** name：哪几件事，「1.1」「1.1,1.2」 */
function firstPick(unit: Unit, name: string, ask: string | null): Pick {
  if (ask && unit.asks.some((a) => a.id === ask)) return { ...ALL, asks: [ask] };
  const p = read<Record<string, Pick>>(KEY, {})[name], q = p && { asks: Array.isArray(p.asks) ? p.asks.filter((x) => unit.asks.some((a) => a.id === x)) : [], levels: Array.isArray(p.levels) ? p.levels : [], missed: p.missed === true };
  return q && poolFor(getLearn(), unit, q).length ? q : ALL;
}
const phraseOf = (unit: Unit, x: QuickItem): Phrase => unit.asks.find((a) => a.id === x.ask)!.variants[x.variant];

/** 这一句上他做了什么。ja、zh 是选完意思以后自己露出来的，或者他又盖上了 */
interface Seen { ja?: boolean; zh?: boolean; picked: number | null; ok: boolean | null }
const NEW: Seen = { picked: null, ok: null };

function Run({ units, unit, name, sub, ask, close }: { units: Unit[]; /** 合在一起的 */ unit: Unit; name: string; sub: string; ask: string | null; close: () => void }) {
  const learn = useLearn(), { speed, kana } = learn.prefs, salt = useSalt(), home = useHomes(), unitAt = (id: string) => units.find((u) => u.asks.some((a) => a.id === id))!;
  const [pick, setPick] = useState(() => firstPick(unit, name, ask)), [sheet, setSheet] = useState(false), [stay, setStay] = useState<Stay>(() => ({ ...SHUT, ...read<Partial<Stay>>(STAY, {}) }));
  const [past, setPast] = useState<QuickItem[]>(() => [nextItem(poolFor(getLearn(), unit, firstPick(unit, name, ask)), [], Math.random())!]);
  const [at, setAt] = useState(0), [seen, setSeen] = useState<Record<number, Seen>>({}), [dry, setDry] = useState(false);
  const voice = useVoice(speed), top = useRef<HTMLDivElement>(null), heardAt = useRef<number | null>(null), /** 这一下要不要往上挪 */ lift = useRef(false);
  const pool = useMemo(() => poolFor(learn, unit, pick), [learn, unit, pick]), q = past[at], now = seen[at] ?? NEW, p = phraseOf(unit, q), theAsk = unit.asks.find((a) => a.id === q.ask)!, yes = theAsk.variants[q.variant].yes;
  const ja = now.ja ?? stay.ja, zh = now.zh ?? stay.zh;
  const model = useMemo(() => { const { own, more } = answersTo(theAsk, q.variant); return (own ?? more[0])?.p.recording; }, [theAsk, q]);
  const opts = useMemo(() => optionsFor(unit, q.ask, q.variant, `${salt}${at}`), [unit, q, salt, at]);
  const keep = (x: Partial<Stay>) => { const n = { ...stay, ...x }; setStay(n); write(STAY, n); };
  const set = (x: Partial<Seen>) => setSeen((s) => ({ ...s, [at]: { ...(s[at] ?? NEW), ...x } }));

  const listen = (r = p.recording!, o: { auto?: boolean; slow?: boolean } = {}) => void voice.play(r, 'q', o).then((ok) => { if (ok) heardAt.current ??= performance.now(); });
  // 第一句自己放；后面的都在「下一句」那一下里放，手机才让出声
  useEffect(() => { listen(p.recording, { auto: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** 再后面一句先想好、先读好，点了当场出声 */
  const after = useRef<QuickItem | null>(null);
  useEffect(() => { const x = after.current = nextItem(pool, past, Math.random()); preload([x && phraseOf(unit, x).recording, model].filter((r): r is string => !!r)); }, [pool, past, unit, model]);

  const show = (i: number, list = past) => { heardAt.current = null; setDry(false); setAt(i); toTop(top.current); listen(phraseOf(unit, list[i]).recording!); };
  const fresh = (from: QuickItem[]) => {
    const x = after.current && from.some((y) => keyOf(y) === keyOf(after.current!)) ? after.current : nextItem(from, past, Math.random());
    if (!x) { voice.stop(); setDry(true); return; }
    const list = [...past, x]; setPast(list); show(list.length - 1, list);
  };
  const next = () => { if (at < past.length - 1) show(at + 1); else fresh(pool); };
  const change = (x: Pick) => { setPick(x); if (!ask) write(KEY, { ...read(KEY, {}), [name]: x }); };
  /** 挑完了：手上这句不在里面，就换一句 */
  const picked = () => { setSheet(false); if (pool.length && !pool.some((x) => keyOf(x) === keyOf(q))) fresh(pool); };
  const choose = (i: number) => {
    if (now.picked !== null || !opts[i]) return;
    // 看过再选的不记
    const ok = ja || zh ? null : opts[i].right;
    lift.current = true;
    set({ picked: i, ok, ja: true, zh: true });
    if (ok !== null) update((l) => answered(l, { kind: 'quick', answers: [{ ask: q.ask, variant: q.variant, lv: q.lv, ok, ms: heardAt.current === null ? 0 : clampMs(performance.now() - heardAt.current) }] }, Date.now()));
  };
  // 选完、点开「怎么答」，上面都会变高，答的那块被挤到底下的按钮后面：往上挪到整块看得见，只挪要用的那么多。
  // 放不下时先顾它，问的那句可以挪走，对错那行得留着。换一句不走这里，照旧从顶上开始
  const you = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!lift.current) return;
    lift.current = false;
    const raf = requestAnimationFrame(() => {
      const el = you.current, box = el?.closest<HTMLElement>('.taskbody'), what = el?.querySelector('.qa-answers') ?? el?.querySelector('.cmp-row');
      if (!el || !box || !what) return;
      const { top, bottom } = box.getBoundingClientRect(), stop = (box.querySelector('.qz-prompt') ?? el).getBoundingClientRect().top - top - 8;
      const by = Math.min(what.getBoundingClientRect().bottom - bottom + 8, stop);
      if (by > 1) box.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
    return () => cancelAnimationFrame(raf);
  }, [now.picked, stay.answer]);
  const open = stay.quiz && now.picked === null;
  useKeys({ ' ': () => listen(), ArrowRight: next, ArrowLeft: at > 0 && (() => show(at - 1)), 1: open && (() => choose(0)), 2: open && (() => choose(1)), 3: open && (() => choose(2)) });

  const only = (pick.asks.length || unit.asks.length) === 1 && unit.asks.find((a) => !pick.asks.length || a.id === pick.asks[0]);
  const done = past.map((x, i) => ({ x, i })).filter(({ i }) => i !== at).reverse();
  const mine = home({ id: '', key: q.ask, i: q.variant, p }, unitAt(q.ask), { scene: theAsk.intent, isMe: false, next: theAsk.variants[q.variant].reply ?? undefined });
  return (
    <Task title={words.title} sub={sub} closeIcon="back" onClose={close} right={<SpeedBtn speed={speed} />}
      foot={dry ? undefined : <Steer prev={at > 0 ? () => show(at - 1) : undefined} prevLabel={practice.prev} again={() => listen()} next={next} nextLabel={practice.next} />}>
      <div className="qz-col qa" ref={top}>
        <button type="button" className="qa-pick" aria-haspopup="dialog" onClick={() => setSheet(true)}><SlidersHorizontal size={18} aria-hidden="true" /><span>{only ? askName(only.intent) : words.asksNow(pick.asks.length || unit.asks.length)}</span><small>{words.linesNow(pool.length, pick.missed)}</small><ChevronDown size={18} aria-hidden="true" /></button>
        {dry ? <div className="qa-dry"><p>{pick.missed ? words.noMissed : words.none}</p><Btn kind="primary" onClick={() => { change(ALL); fresh(poolFor(getLearn(), unit, ALL)); }}>{words.everything}</Btn></div> : <>
          <Ear voice={voice} name="q" p={p} kana={kana} home={mine} ja={ja} zh={zh} onJa={(on) => { set({ ja: undefined }); keep({ ja: on }); }} onZh={(on) => { set({ zh: undefined }); keep({ zh: on }); }} onAsk={() => { voice.stop(); set({ ja: true }); }}
            onPlay={(slow) => listen(p.recording, { slow })} note={phraseNote(q.ask, q.variant, p)}>
            {opts.length === 3 ? <ToolBtn icon={ListChecks} on={stay.quiz} onClick={() => keep({ quiz: !stay.quiz })}>{words.choose}</ToolBtn> : null}
          </Ear>
          {stay.quiz && opts.length === 3 ? <>
            {now.picked === null ? null : <Prompt ok={opts[now.picked].right} note={now.ok === null ? words.notCounted : null}>{opts[now.picked].right ? words.right : words.wrong}</Prompt>}
            <Choices opts={opts} picked={now.picked} onPick={choose} />
          </> : null}
          <section className={cx('card qa-you', stay.answer && 'open')} aria-label={common.you} ref={you}>
            <p>{words.yourTurn}</p>
            <Compare key={at} model={model} rate={speed} label={practice.compare.model}>
              {canAnswer(theAsk, q.variant) || yes ? <ToolBtn icon={MessageCircleReply} on={stay.answer} onClick={() => { lift.current = !stay.answer; keep({ answer: !stay.answer }); }}>{words.answer}</ToolBtn> : null}
            </Compare>
            {stay.answer && (canAnswer(theAsk, q.variant) || yes) ? <div className="qa-answers"><Answers key={at} ask={theAsk} unit={unitAt(q.ask)} variant={q.variant} kana={kana} yes={yes} /></div> : null}
          </section>
          {done.length ? <>
            <h2 className="qz-h">{words.asked(done.length)}</h2>
            <ul className="qz-list">{done.map(({ x, i }) => { const y = phraseOf(unit, x), ok = seen[i]?.ok ?? null; return (
              <li key={i} className="qz-item">
                <MiniPlay state={voice.stateOf(`p${i}`)} label={common.hear(y.ja)} onPlay={() => void voice.play(y.recording!, `p${i}`)} />
                <button type="button" className="qz-tx" aria-label={words.jump(y.ja)} onClick={() => show(i)}><Said p={y} kana={kana} zh />{ok === null ? null : <span className="qa-mark" data-ok={ok}>{ok ? <Check size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />}{ok ? words.right : words.wrong}</span>}</button>
                <KeepIcon note={phraseNote(x.ask, x.variant, y)} />
              </li>
            ); })}</ul>
          </> : null}
        </>}
      </div>
      {sheet ? <PickSheet units={units} unit={unit} pick={pick} onPick={change} n={pool.length} onClose={picked} /> : null}
    </Task>
  );
}

/** 挑哪几件事、哪几个难度。什么都没挑 = 全部 */
function PickSheet({ units, unit, pick, onPick, n, onClose }: { units: Unit[]; unit: Unit; pick: Pick; onPick(p: Pick): void; n: number; onClose(): void }) {
  const learn = useLearn(), flip = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const missed = poolFor(learn, unit, { ...pick, missed: true }).length;
  const all = (on: boolean, clear: () => void) => <button type="button" className="qz-chip" aria-pressed={on} onClick={clear}>{words.all}</button>;
  return (
    <Sheet title={words.pick} onClose={onClose}>
      <div className="qa-sheet">
        <section><h3>{words.asks}</h3><div className="qz-chips" role="group" aria-label={words.asks}>
          {all(!pick.asks.length, () => onPick({ ...pick, asks: [] }))}
          {units.map((u) => <Fragment key={u.id}>{units.length > 1 && u.asks.length ? <h4>{u.name}</h4> : null}{u.asks.map((a) => <button key={a.id} type="button" className="qz-chip" aria-pressed={pick.asks.includes(a.id)} onClick={() => onPick({ ...pick, asks: flip(pick.asks, a.id) })}>{askName(a.intent)}<small>{waysOf(a).length}</small></button>)}</Fragment>)}
        </div></section>
        <section><h3>{words.levels}</h3><div className="qz-chips" role="group" aria-label={words.levels}>
          {all(!pick.levels.length, () => onPick({ ...pick, levels: [] }))}
          {LEVELS.map((l) => { const k = poolFor(learn, unit, { ...pick, levels: [l] }).length, on = pick.levels.includes(l); return <button key={l} type="button" className="qz-chip" aria-pressed={on} disabled={!k && !on} onClick={() => onPick({ ...pick, levels: flip(pick.levels, l) })}>{LEVEL_NAME[l]}<small>{k}</small></button>; })}
        </div></section>
        <button type="button" className="qz-chip wide" aria-pressed={pick.missed} disabled={!missed && !pick.missed} onClick={() => onPick({ ...pick, missed: !pick.missed })}>{pick.missed ? <Check size={16} aria-hidden="true" /> : null}{words.missed}<small>{missed}</small></button>
        {n ? <Btn kind="primary" wide onClick={onClose}>{words.go(n)}</Btn> : <><p className="qa-none">{words.none}</p><Btn wide onClick={() => onPick(ALL)}>{words.everything}</Btn></>}
      </div>
    </Sheet>
  );
}
