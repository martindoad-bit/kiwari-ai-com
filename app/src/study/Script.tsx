/** 展开的原文：点一句的空白处放这一句，点里面的词看意思。同一时间只展开一句 */
import { Fragment, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { BookmarkCheck, BookmarkPlus, ChevronRight, ChevronUp, Eye, Gauge, LoaderCircle, MessageCircleQuestion, Mic, Repeat1, Square, Volume2, type LucideIcon } from 'lucide-react';
import type { About } from '../ai';
import { playOne, rateOf, useLoading, usePlaying, useRecorder, whyFailed, type ClipPlayer } from '../audio';
import { common, retell, study } from '../copy';
import { lineNote, pickId, toggleNote, type NewNote } from '../notes';
import { getLearn, setPrefs, useLearn } from '../store';
import { cx } from '../steps/practice';
import type { Clip, Line, Pick1, Show } from '../types';
import { Link, toast, who, Words, Zh } from '../ui';
import { Keep } from '../ui/Keep';
import { picking } from '../ui/pick';
import { Tap, type Spot } from '../ui/Tap';
import AskSheet from './AskSheet';
import { cut, noteOf, picksOf } from './cut';
import { useSteady } from './steady';
import WordSheet, { readDict } from './WordSheet';
import './Script.css';

export interface ScriptProps { clip: Clip; player: ClipPlayer; /** 从搜索点进来的那一句：展开、滚到看得见 */ from?: number }

/** 放慢：比平时再慢三成。太慢声音会糊，到 0.65 为止；本来就慢的，也至少再慢一点 */
const slowOf = (clip: Clip, l: Line, speed: number) => { const base = rateOf(clip, l.isMe, speed); return Math.min(base * 0.85, Math.max(0.65, base * 0.7)); };

/* 走开再回来（点了别的对话、去复述），还是刚才的样子。留最近几段的 */
const PLACE = 'kiwari.script', TIP = 'kiwari.tip.word';
interface Place { id: string; open: number | null; seen: number[]; meant: number[] }
const places = (): Place[] => { try { const x = JSON.parse(sessionStorage.getItem(PLACE) ?? '[]') as unknown; return Array.isArray(x) ? (x as Place[]) : []; } catch { return []; } };
const recall = (id: string): Place => places().find((x) => x.id === id) ?? { id, open: null, seen: [], meant: [] };
const jot = (p: Place) => { try { sessionStorage.setItem(PLACE, JSON.stringify([...places().filter((x) => x.id !== p.id), p].slice(-12))); } catch { /* 存不了，回来时从头 */ } };
const learnt = () => { try { return !!localStorage.getItem(TIP); } catch { return true; } };

export default function Script(p: ScriptProps) { return <Body key={p.clip.id} {...p} />; }

function Body({ clip, player, from }: ScriptProps) {
  const { prefs, book } = useLearn(), { show, kana, speed } = prefs;
  const kept = useMemo(() => { const ids = new Set(book.map((n) => n.id)); return (id: string) => ids.has(id); }, [book]);
  const picks = useMemo(() => picksOf(clip), [clip]), [was] = useState(() => recall(clip.id));
  const [open, setOpen] = useState<number | null>(from ?? was.open);
  /** 藏着时打开看过的句子、点开过中文的句子 */
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set(from === undefined ? was.seen : [...was.seen, from]));
  const [meant, setMeant] = useState<ReadonlySet<number>>(() => new Set(was.meant));
  const [slow, setSlow] = useState(false), [follow, setFollow] = useState(false);
  const [card, setCard] = useState<{ line: number; spot: Spot } | null>(null), [ask, setAsk] = useState<{ about: About; note?: NewNote } | null>(null);
  /** 点过一次词就算知道了。这次先留着，不然收起来会把原文往上带 */
  const [tip] = useState(() => !learnt());
  const rec = useRecorder(), turn = useRef(0), playing = usePlaying(), waiting = useLoading();
  const at = useSteady(player, () => from ?? (player.touched && !player.ended ? player.line : was.open ?? 0));

  useEffect(() => { readDict().catch(() => {}); }, []);
  useEffect(() => jot({ id: clip.id, open, seen: [...seen], meant: [...meant] }), [clip.id, open, seen, meant]);

  /** 放第 i 句。只有展开着的那一句才带着放慢、循环 */
  const play = (i: number, o: { slow?: boolean; loop?: boolean } = {}) => player.playLine(i, { ...(o.slow ? { rate: slowOf(clip, clip.lines[i], speed) } : {}), ...(o.loop ? { loop: true } : {}) });
  const looping = player.looping && player.line === open;
  const endFollow = () => { turn.current++; rec.clear(); setFollow(false); };
  const tapLine = (i: number) => {
    at.mine(i);
    if (follow) endFollow();
    if (i === open) { play(i, { slow, loop: looping }); return; }
    setSlow(false); setOpen(i); play(i);
  };
  const tapWord = (i: number, spot: Spot) => {
    player.pause(); turn.current++; if (follow) rec.stop();
    if (tip) try { localStorage.setItem(TIP, '1'); } catch { /* 下次再说一遍 */ }
    setCard({ line: i, spot });
  };
  const toAsk = (about: About, note?: NewNote) => { player.pause(); if (follow) endFollow(); setAsk({ about, note }); };
  const add = (set: typeof setSeen, i: number) => { at.mine(i); set((s) => new Set(s).add(i)); };

  /** 跟着念：放原句，放完自己开始录。放不出来就停着，照样能录 */
  const lead = (i: number, thenRecord: boolean) => {
    const me = ++turn.current, l = clip.lines[i];
    if (thenRecord) rec.clear(); else rec.stop();
    void playOne(l.recording, { key: `fo:${i}`, rate: slow ? slowOf(clip, l, speed) : rateOf(clip, l.isMe, speed) }).then((ok) => { if (ok && thenRecord && me === turn.current) rec.start(); });
  };
  const change = (p: { show?: Show; kana?: boolean }) => { at.hold(open); setPrefs(p); if (p.show) { setSeen(new Set()); setMeant(new Set()); } };

  const line = (l: Line, i: number) => {
    const on = open === i, now = player.touched && !player.ended && player.line === i, loud = (now && player.playing) || playing === `fo:${i}`;
    const veiled = show === 'none' && !seen.has(i), zh = show === 'zh' || meant.has(i);
    const marks = picks.filter((p) => p.line === i && (p.g || !p.w)).map((p): [number, number, string] => [p.s, p.s + p.ja.length, pickId(p)]);
    return (
      <li key={i} ref={at.row(i)} data-line={i} className={cx('sc-line', l.isMe && 'me', now && 'now', on && 'open')} onClick={(e) => { if (!picking(e)) tapLine(i); }}>
        <button type="button" className={cx('sc-horn', loud && 'on')} aria-expanded={on} aria-label={veiled ? study.hidden.play(i + 1, who(l)) : common.hear(l.ja)} onClick={stop(() => tapLine(i))}>
          <span>{loud && (player.loading || waiting) ? <LoaderCircle size={18} className="sc-spin" /> : <Volume2 size={18} />}</span>
        </button>
        <div className="sc-tx">
          <span className="sc-who">{who(l)}</span>
          {veiled ? <Veil n={l.ja.length * 1.25} label={on ? study.hidden.open : null} onOpen={() => add(setSeen, i)} />
            : <Tap line={l} kana={kana} marks={marks} kept={kept} lit={on || now} keys={on} on={card?.line === i ? card.spot : null} onPick={(s) => tapWord(i, s)} />}
          {veiled ? null : zh ? <span className="sc-zh"><Zh>{l.zh}</Zh></span> : on ? <Veil n={l.zh.length} label={study.line.zh} onOpen={() => add(setMeant, i)} /> : null}
          {now && player.error ? <span className="sc-err" role="alert">{player.error}</span> : null}
        </div>
        {on ? follow ? (
          <Follow rec={rec} leading={playing === `fo:${i}`} original={() => lead(i, false)} onClose={() => { at.mine(i); endFollow(); }} skip={() => { turn.current++; rec.start(); }} />
        ) : (
          <div className="sc-tools">
            <Tool icon={Gauge} label={study.line.slow} on={slow} onClick={() => { at.mine(i); setSlow(!slow); play(i, { slow: !slow, loop: looping }); }} />
            <Tool icon={Repeat1} label={study.line.loop} on={looping} onClick={() => { at.mine(i); if (looping) player.pause(); else play(i, { slow, loop: true }); }} />
            <Tool icon={Mic} label={study.line.follow} onClick={() => { at.mine(i); setFollow(true); lead(i, true); }} />
            <Tool icon={MessageCircleQuestion} label={study.line.ask} onClick={() => toAsk({ clip, line: i })} />
            <KeepTool note={lineNote(clip.id, i, l)} kept={kept} />
          </div>
        ) : null}
      </li>
    );
  };
  const gaps = new Map(clip.parts?.filter((p) => p.gap && p.from).map((p) => [p.from, p.gap!]));
  const say = <Link to={`/play/${clip.id}/say`} className="btn text small sc-say">{common.names.retell}<ChevronRight size={16} aria-hidden="true" /></Link>;

  return (
    <div className="sc" ref={at.root}>
      <div className={cx('sc-bar', at.away && 'away')} ref={at.bar}>
        <div className="sc-show" role="group" aria-label={study.show.label}>
          {(['none', 'ja', 'zh'] as const).map((x) => <button key={x} type="button" aria-pressed={show === x} onClick={() => change({ show: x })}>{study.show[x]}</button>)}
        </div>
        {show === 'none' && !seen.size ? null : <button type="button" className="sc-kana" aria-pressed={kana} onClick={() => change({ kana: !kana })}>{common.kana}</button>}
        {say}
      </div>
      {tip && show !== 'none' ? <p className="sc-tip">{study.tip}</p> : null}
      <ol className="card sc-lines">
        {clip.lines.map((l, i) => <Fragment key={i}>{gaps.has(i) ? <li className="sc-gap"><Zh>{gaps.get(i)!}</Zh></li> : null}{line(l, i)}</Fragment>)}
      </ol>
      {show === 'none' ? null : (
        <>
          {clip.todo ? <section className="sc-todo"><h2>{study.todo}</h2><p><Zh>{clip.todo}</Zh></p></section> : null}
          {picks.length ? <Picks clip={clip} picks={picks} loud={player.playing ? player.line : null} onHear={(i) => { at.still(); play(i); }}>{say}</Picks> : null}
        </>
      )}
      {card ? <WordSheet clip={clip} line={card.line} spot={card.spot} onClose={() => setCard(null)} onAsk={(x) => toAsk(x.about, x.note)} /> : null}
      {ask ? <AskSheet about={ask.about} note={ask.note} onClose={() => setAsk(null)} /> : null}
    </div>
  );
}

const stop = (f: () => void) => (e: MouseEvent) => { e.stopPropagation(); f(); };
/** 藏着的字：一条灰块，长短照着字数。写着字的，点一下就打开 */
function Veil({ n, label, onOpen }: { n: number; label: string | null; onOpen(): void }) {
  const bar = <span style={{ width: `min(100%, max(${label ? 7.5 : 3}em, ${n}em))` }}>{label ? <><Eye size={16} />{label}</> : null}</span>;
  return label ? <button type="button" className="sc-veil" onClick={stop(onOpen)}>{bar}</button> : <span className="sc-veil" aria-hidden="true">{bar}</span>;
}
const Tool = ({ icon: Icon, label, on, onClick, ...p }: { icon: LucideIcon; label: string; on?: boolean; disabled?: boolean; className?: string; 'aria-label'?: string; onClick(): void }) => (
  <button type="button" {...p} aria-pressed={on} onClick={stop(onClick)}><Icon size={20} fill={Icon === Square ? 'currentColor' : 'none'} aria-hidden="true" /><span>{label}</span></button>
);
function KeepTool({ note, kept }: { note: NewNote; kept(id: string): boolean }) {
  const on = kept(note.id);
  return <Tool icon={on ? BookmarkCheck : BookmarkPlus} label={on ? study.line.kept : study.line.keep} on={on} onClick={() => { const first = !getLearn().book.length; if (toggleNote(note) && first) toast(common.keptFirst); }} />;
}

/** 跟着念：录、停、重录都在同一个位置，一根手指不用挪。停了马上放自己的，再点「听原句」对着听 */
function Follow({ rec, leading, original, skip, onClose }: { rec: ReturnType<typeof useRecorder>; /** 正在放原句 */ leading: boolean; original(): void; /** 不等原句放完就录 */ skip(): void; onClose(): void }) {
  const { state } = rec, before = useRef(state), has = state === 'ready' || state === 'playing', going = state === 'recording';
  useEffect(() => { const b = before.current; before.current = state; if (b === 'recording' && state === 'ready') rec.play(); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const failed = !leading && state === 'idle' ? whyFailed() : null;
  return (
    <div className="sc-follow" onClick={(e) => e.stopPropagation()}>
      <div className="sc-tools">
        <Tool icon={Volume2} label={retell.follow.original} on={leading} onClick={original} />
        <Tool icon={Volume2} label={retell.follow.mine} on={state === 'playing'} disabled={!has} onClick={rec.play} />
        <Tool icon={going ? Square : Mic} className={cx('sc-rec', going && 'going')} label={going ? retell.tell.stop : has ? retell.follow.again : retell.follow.record} disabled={state === 'asking'} aria-label={going ? retell.follow.stop(rec.seconds) : undefined} onClick={going ? rec.stop : skip} />
        <Tool icon={ChevronUp} label={common.fold} onClick={onClose} />
      </div>
      <p className="sc-note" role="status">{rec.error ?? failed ?? (state === 'asking' ? retell.follow.recordNote : null)}</p>
    </div>
  );
}

/** 这段可以记的：编辑挑好的几条。点一下放那一句 */
function Picks({ clip, picks, loud, onHear, children }: { clip: Clip; picks: Pick1[]; loud: number | null; onHear(line: number): void; children: ReactNode }) {
  return (
    <section className="sc-picks">
      <header><h2 className="h2">{study.picks.title}</h2>{children}</header>
      <ul className="card">
        {picks.map((p, i) => {
          const l = clip.lines[p.line], x = cut(l, p.s, p.s + p.ja.length);
          return (
            <li key={i} onClick={(e) => { if (!picking(e)) onHear(p.line); }}>
              <button type="button" className={cx('sc-horn', loud === p.line && 'on')} aria-label={common.hear(l.ja)} onClick={stop(() => onHear(p.line))}><span><Volume2 size={18} /></span></button>
              <div className="sc-tx"><Words p={{ ...x, zh: p.zh }} kana zh /></div>
              <span onClick={(e) => e.stopPropagation()}><Keep note={noteOf(clip, p)} /></span>
              <p className="sc-why">{p.base !== p.ja ? <b lang="ja">{p.base}</b> : null}<Zh>{p.why}</Zh></p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
