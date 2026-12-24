/**
 * 对方会怎么说、你要说的 /unit/编号/phrases：这里会被问哪些事，每件事有几种问法。
 * ?ask= 直接打开一件事（say 是你要说的），?at= 是搜索、手帐点进来的那一句，?units=1.1,1.2 几件事一起
 */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, ListVideo, MessageCircleQuestion } from 'lucide-react';
import { preload, useCanSay } from '../audio';
import { UNITS, unitOf } from '../content';
import { askName, common, phrases as words } from '../copy';
import { playList } from '../play/open';
import { back } from '../router';
import { answersTo, sayOf, sharedIn, spanOf, splits, usualReplies, waysOf, type Item, type Key } from '../steps/ask';
import { linesWith, useAskedIn, type At } from '../steps/heard';
import { homeOf, lineOf, type Home } from '../steps/home';
import { Look, useLook } from '../steps/Look';
import { SpeedBtn } from '../steps/practice';
import { SayLine } from '../steps/SayLine';
import { sayShow, ShowBar, StillOn, Text, useWide } from '../steps/show';
import { useUnits, withUnits } from '../steps/useUnits';
import { useLearn } from '../store';
import type { Ask, Line, Phrase, Unit, Variant } from '../types';
import { Btn, Failed, LevelTag, Link, Loading, Task, Words, Zh } from '../ui';
import { cx, Empty, GoRow, Missing, phraseNote, useKept } from './ca-kit';
import './Phrases.css';

/** 一件事、你要说的、几个词：左边（手机上是一行行）的一格 */
interface Part { key: string; unit: Unit; name: string; sub: string; ask?: Ask; kind: 'ask' | 'say' | 'words' }
const partsOf = (u: Unit): Part[] => [
  ...u.asks.map((a): Part => ({ key: a.id, unit: u, name: askName(a.intent), sub: words.ways(waysOf(a).length, a.intent), ask: a, kind: 'ask' })),
  ...(u.say.length ? [{ key: `${u.id}-say`, unit: u, name: words.mine, sub: words.mineCount(u.say.length), kind: 'say' } satisfies Part] : []),
  ...(u.keywords.length ? [{ key: `${u.id}-words`, unit: u, name: words.words, sub: words.wordsCount(u.keywords.length), kind: 'words' } satisfies Part] : []),
];

export default function Phrases({ id }: { id: string }) {
  const { ids, units, failed, retry, q } = useUnits(id), at = q.get('at'), ask = q.get('ask');
  if (!ids.length) return <Missing />;
  const close = () => back(`/unit/${id}`), sub = ids.length > 1 ? words.several(UNITS[ids[0]].name, ids.length) : UNITS[ids[0]].name;
  if (units) return <Look><Page key={`${ids}/${at}/${ask}`} units={units} sub={sub} at={at} ask={ask} close={close} /></Look>;
  return <Task title={words.title} sub={sub} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

function Page({ units, sub, at, ask, close }: { units: Unit[]; sub: string; at: string | null; ask: string | null; close: () => void }) {
  const { prefs } = useLearn(), ids = units.map((u) => u.id), sayFirst = units.some((u) => u.say.length) && (ask === 'say' || !!at?.includes('-say/'));
  const parts = useMemo(() => units.flatMap((u) => partsOf(u).filter((p) => (sayFirst ? p.kind === 'say' : p.kind !== 'say' || !!u.asks.length))), [units, sayFirst]);
  const wide = useWide() && parts.length > 1 && !sayFirst, many = units.length > 1, canSay = useCanSay();
  const from = parts.find((p) => p.key === (ask ?? at?.split('/')[0]))?.key;
  const [open, setOpen] = useKept<string[]>('phOpen', from ? [from] : parts.length === 1 ? [parts[0].key] : []);
  const box = useRef<HTMLDivElement>(null), asks = units.flatMap((u) => u.asks), title = sayFirst ? words.mine : asks.length || !units.some((u) => u.keywords.length) ? words.title : words.words;
  useEffect(() => {
    const el = at ? box.current?.querySelector(`[data-id="${CSS.escape(at)}"]`) : from && !wide ? box.current?.querySelector(`[data-part="${CSS.escape(from)}"]`) : null;
    el?.scrollIntoView({ block: at ? 'center' : 'start' });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const quiz = units.find((u) => u.bank.length + u.tests.length);
  if (!parts.length) return <Task title={title} sub={sub} closeIcon="back" onClose={close}><Empty to={quiz ? withUnits(`/unit/${quiz.id}/${quiz.bank.length ? 'bank' : 'test'}`, ids) : `/unit/${ids[0]}`} label={quiz ? words.toQuiz : common.back} onGo={quiz ? undefined : close}>{words.empty}</Empty></Task>;
  /** 底下的大按钮：眼前这些一起放。几件事就是几张，接着放 */
  const made = sayFirst ? units.filter((u) => u.say.length).map((u) => `say/${u.id}`) : units.filter((u) => u.asks.length).map((u) => `asks/${u.id}`);
  /** 没有录音、手机又念不了的，那边不放 */
  const n = sayFirst ? units.reduce((s, u) => s + u.say.filter((p) => p.recording || canSay).length, 0) : asks.reduce((s, a) => s + waysOf(a).length, 0);
  const now = parts.find((p) => p.key === open.at(-1)) ?? parts[0], one = sayFirst ? !many : asks.length === 1, inside = (p: Part) => <Inside part={p} ids={ids} at={at} bare={one && (sayFirst || p.kind === 'ask')} />;
  const row = (p: Part, on: boolean, tap: () => void, extra: object) => (
    <button type="button" className={cx('ph-row', on && 'on')} onClick={tap} {...extra}>
      <span><strong>{p.name}</strong><small>{p.sub}</small></span>{wide ? null : <ChevronDown size={20} aria-hidden="true" />}
    </button>
  );
  /** 几件事一起时，每件前面写上是哪件 */
  const groups = units.map((u) => ({ u, ps: parts.filter((p) => p.unit === u) })).filter((g) => g.ps.length), head = (u: Unit) => (many ? <h2 className="ph-unit"><Zh>{u.name}</Zh></h2> : null);
  return (
    <Task title={title} sub={sub} closeIcon="back" onClose={close} right={<SpeedBtn speed={prefs.speed} />}
      foot={n ? <><StillOn /><Btn kind="primary" wide onClick={() => playList({ by: 'ask' }, made, made[0])}><ListVideo size={20} aria-hidden="true" />{one ? words.play(n) : words.playAll(n)}</Btn></> : undefined}>
      <div className="ph ca-phrases" ref={box}>
        <div className="ph-bar"><ShowBar mine={sayFirst} /></div>
        {wide ? (
          <div className="ph-two">
            <nav aria-label={words.list}>{groups.map(({ u, ps }) => <Fragment key={u.id}>{head(u)}<div className="ph-nav">{ps.map((p) => <div key={p.key}>{row(p, p === now, () => setOpen([p.key]), { 'aria-current': p === now ? 'true' : undefined })}</div>)}</div></Fragment>)}</nav>
            <section aria-label={now.name} key={now.key}><h2 className="h2">{now.name}</h2>{inside(now)}</section>
          </div>
        ) : groups.map(({ u, ps }) => <Fragment key={u.id}>{head(u)}{sayFirst ? <div className="ph-list ph-mine">{inside(ps[0])}</div> : (
          <ul className="ph-list" aria-label={many ? u.name : words.list}>{ps.map((p) => {
            const on = open.includes(p.key);
            return <li key={p.key} data-part={p.key}>{row(p, on, () => setOpen(on ? open.filter((k) => k !== p.key) : [...open, p.key]), { 'aria-expanded': on })}{on ? inside(p) : null}</li>;
          })}</ul>
        )}</Fragment>)}
        {sayFirst ? <Link className="ph-else" to={`/find?say=1&at=${UNITS[ids[0]].scene}`}><span>{words.notHere.ask}<b>{words.notHere.go}</b></span><ChevronRight size={20} aria-hidden="true" /></Link> : null}
      </div>
    </Task>
  );
}

/** 这一句放进它自己那件事里：词卡、文桑、手帐都认得出是哪儿的。next 是配着的答法，给文桑看前后 */
export function useHomes(): (x: Item, u: Unit, o: { scene?: string; isMe: boolean; before?: Phrase; next?: Phrase; /** 垫了底色的那个词：切词时没切出来的（レジ袋 里的 袋），也让它点得开 */ key?: Key }) => Home {
  const { words: dict } = useLook();
  return (x, u, { scene, isMe, before, next, key }) => {
    const ls: Line[] = [], l = lineOf(x.p, isMe, dict), at = key && dict?.[key.word] ? spanOf(x.p, key) : null;
    ls[x.i] = at && !l.w?.some(([a, b]) => a < at.e && at.s < b) ? { ...l, w: [...l.w ?? [], [at.s, at.e, key!.word]] } : l; if (next) ls[x.i + 1] = lineOf(next, !isMe, dict); if (before && x.i) ls[x.i - 1] = lineOf(before, !isMe, dict);
    return homeOf(x.key, scene ? `${u.name}：${scene}` : u.name, ls, x.i);
  };
}
/** 答「はい」等于什么。否定的写成红的：答顺了嘴，东西就没了 */
export const Yes = ({ means }: { means: string }) => <span className={cx('sl-yes', words.isNo(means) && 'no')}>{words.yes(means)}</span>;

/** 点开一件事以后 */
function Inside({ part, ids, at, bare }: { part: Part; ids: string[]; at: string | null; /** 底下的大按钮放的就是这几句，里面不再写一个 */ bare: boolean }) {
  const { ask, kind, unit } = part, isSay = kind === 'say', ways: Item[] = useMemo(() => (ask ? waysOf(ask) : isSay ? sayOf(unit) : []), [ask, isSay, unit]), usual = useMemo(() => (ask ? usualReplies(ask) : []), [ask]);
  const [key] = useMemo(() => (ask ? sharedIn(ways.map((x) => x.p)) : []), [ask, ways]), home = useHomes(), canSay = useCanSay();
  const { prefs } = useLearn(), [active, setActive] = useState<string | null>(at), [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(at ? [at] : []));
  useEffect(() => { const t = setTimeout(() => preload(ways.slice(0, 6).flatMap((x) => x.p.recording ?? [])), 400); return () => clearTimeout(t); }, [ways]);
  if (kind === 'words') return <Keywords unit={unit} />;

  // 播放页里也是这个顺序；没有录音、手机又念不了的，那边不放
  const { kana } = prefs, show = isSay ? sayShow(prefs.list) : prefs.list, made = ask ? `ask/${ask.id}` : `say/${unit.id}`, heard = ways.filter((x) => x.p.recording || canSay), split = !!ask && splits(ask);
  const line = (x: Item, no: number, o: { isMe: boolean; from?: number; next?: Phrase; answer?: ReactNode; sub?: ReactNode; mark?: { s: number; e: number } | null; side?: ReactNode }) => (
    <SayLine key={x.id} id={x.id} p={x.p} home={home(x, unit, { scene: ask?.intent, isMe: o.isMe, next: o.next, key: o.mark ? key : undefined })} note={phraseNote(x.key, x.i, x.p)} show={show} kana={kana} mark={o.mark} no={no} here={x.id === at} sub={o.sub} side={o.side}
      active={active === x.id} onActive={() => setActive(x.id)} open={opened.has(x.id)} onOpen={(on) => { const s = new Set(opened); if (on) s.add(x.id); else s.delete(x.id); setOpened(s); }}
      from={o.from === undefined || o.from < 0 ? undefined : () => playList({ by: 'ask' }, [made], made, o.from)} answer={o.answer} />
  );
  let last: string | undefined;
  return (
    <div className="ph-in">
      {(bare || !heard.length) && !ask ? null : <div className="ph-do">
        {heard.length && !bare ? <Btn small onClick={() => playList({ by: 'ask' }, [made], made)}><ListVideo size={18} aria-hidden="true" />{words.play(heard.length)}</Btn> : null}
        {ask ? <Link className="btn soft small" to={withUnits(`/unit/${unit.id}/quick?ask=${ask.id}`, ids)}><MessageCircleQuestion size={18} aria-hidden="true" />{words.quick}</Link> : null}
      </div>}
      {ask?.kind ? <p className="ph-key">{words.kinds[ask.kind]}</p> : null}
      {key && (show === 'ja' || show === 'zh') ? <p className="ph-key">{words.shared(ways.length, key.n, key.say)}</p> : null}
      <div className="ph-lines">{ways.map((x, i) => {
        // 会答反的按「答はい等于什么」分堆，难度写在每句右边；别的按难度分
        const { lv, reply, yes } = x.p as Partial<Variant>, group = split ? yes ?? '' : lv && String(lv), head = !!group !== !!last || group !== last; last = group;
        return [
          head && ask ? split ? <h3 key={`h${group}`} className="ph-heap">{yes ? <Yes means={yes} /> : words.restWays}</h3> : lv ? <div key={`h${lv}`} className="ph-lv"><LevelTag lv={lv} /></div> : null : null,
          line(x, i + 1, {
            isMe: isSay, from: heard.indexOf(x), next: reply ?? undefined, mark: key && ask ? spanOf(x.p, key) : null,
            sub: !split && yes ? <Yes means={yes} /> : null, side: split && lv ? <LevelTag lv={lv} /> : null, answer: ask ? <Answers ask={ask} unit={unit} variant={x.i} kana={kana} yes={yes} /> : undefined,
          }),
        ];
      })}</div>
      {usual.length ? <><h3 className="ph-h">{words.replies}</h3><div className="ph-lines">{usual.map((x, i) => line(x, i + 1, { isMe: true }))}</div></> : null}
      {ask ? <Asked ask={ask} unit={unit} /> : null}
    </div>
  );
}

/** 这一句怎么答：先是答「はい」等于什么，配着它录的那句，再是这件事通用的几句 */
export function Answers({ ask, unit, variant, kana, yes }: { ask: Ask; unit: Unit; variant: number; kana: boolean; yes?: string }) {
  const { own, more } = useMemo(() => answersTo(ask, variant), [ask, variant]), [all, setAll] = useState(false), home = useHomes(), p = ask.variants[variant];
  const row = (x: Item, i: number) => <SayLine key={x.id} id={`${ask.id}/${variant}>${x.i}`} p={x.p} home={home(x, unit, { scene: ask.intent, isMe: true, before: p })} note={phraseNote(x.key, x.i, x.p)} show="zh" kana={kana} no={i + 1} active={false} open />;
  return (
    <div className="ph-answers">
      {yes ? <p className="sl-sub"><Yes means={yes} /></p> : null}
      {own ? row(own, 0) : null}
      {more.length && own && !all ? <button type="button" className="ph-more" onClick={() => setAll(true)}>{words.moreReplies(more.length)}<ChevronDown size={18} aria-hidden="true" /></button> : more.map((x, i) => row(x, i + 1))}
    </div>
  );
}
/** 有没有话可答 */
export const canAnswer = (ask: Ask, variant: number) => { const { own, more } = answersTo(ask, variant); return !!own || !!more.length; };

/** 先给几句，想看再要 */
const FEW = 3;
/** 对话里的几句，点了去那段，从这句放 */
function Talks({ at, here }: { at: At[]; here: string }) {
  const [all, setAll] = useState(at.length <= FEW + 1), { list: show, kana } = useLearn().prefs, ids = [...new Set(at.map((x) => x.clip))];
  return (
    <div className="ph-lines">
      {(all ? at : at.slice(0, FEW)).map((x, i) => (
        <GoRow key={`${x.clip}/${x.line}`} className="ph-talk" to={`/play/${x.clip}/${x.line}`} onGo={() => playList({ by: 'ask' }, ids, x.clip, x.line)}>
          <span><Text p={x.l} show={show} kana={kana} label={words.covered(i + 1)} />{unitOf(x.clip) === here || !UNITS[unitOf(x.clip)] ? null : <small>{UNITS[unitOf(x.clip)].name}</small>}</span><ChevronRight size={20} aria-hidden="true" />
        </GoRow>
      ))}
      {all ? null : <button type="button" className="ph-more" onClick={() => setAll(true)}>{words.more(at.length - FEW)}<ChevronDown size={18} aria-hidden="true" /></button>}
    </div>
  );
}
function Asked({ ask, unit }: { ask: Ask; unit: Unit }) {
  const at = useAskedIn(ask.id, unit);
  return at.length ? <><h3 className="ph-h">{words.heardIn}</h3><Talks key={at.length} at={at} here={unit.id} /></> : null;
}
/** 广播、机器里的几个词。词本身没有录音，放的是对话里说到它的那几句 */
function Keywords({ unit }: { unit: Unit }) {
  const [on, set] = useState<string | null>(null), { kana } = useLearn().prefs;
  const rows = useMemo(() => unit.keywords.map((p) => ({ p, at: linesWith(unit, p) })), [unit]);
  return <div className="ph-lines ph-words">{rows.map(({ p, at }) => (
    <div key={p.ja}>
      <button type="button" className="ph-word" aria-expanded={at.length ? on === p.ja : undefined} disabled={!at.length} onClick={() => set(on === p.ja ? null : p.ja)}><Words p={p} kana={kana} zh />{at.length ? <small>{words.mineCount(at.length)}<ChevronDown size={18} aria-hidden="true" /></small> : null}</button>
      {on === p.ja ? <Talks at={at} here={unit.id} /> : null}
    </div>
  ))}</div>;
}
