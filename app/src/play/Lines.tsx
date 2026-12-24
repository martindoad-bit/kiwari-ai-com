/**
 * 播放页中间那一块：对话像聊天一样排，对方在左，你在右。
 * 点一句放这一句，下面出来这一句的工具；点里面的词看意思。不点，什么都不冒出来。
 */
import { Fragment, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ArrowDownToLine, BookmarkCheck, BookmarkPlus, Captions, ChevronRight, Copy, Ellipsis, Eye, EyeOff, Gauge, Keyboard, LoaderCircle, MessageCircleQuestion, MessagesSquare, Mic, Repeat1, Scissors, Spline, TextSelect, Volume2, X } from 'lucide-react';
import type { About } from '../ai';
import { playPart, stopAll, usePlaying } from '../audio';
import { idle } from '../audio/engine';
import { rateOf, slower } from '../audio/timing';
import { UNITS, unitOf } from '../content';
import { common, lines as copy } from '../copy';
import { lineNote, pickId, type NewNote } from '../notes';
import { later } from '../quiet';
import { cx } from '../steps/practice';
import { getLearn, setPrefs, useLearn } from '../store';
import { picksOf, wordsIn } from '../study/cut';
import WordSheet, { readDict } from '../study/WordSheet';
import type { Clip, Line, Way } from '../types';
import { IconBtn, toast, who, Zh } from '../ui';
import { useKeep } from '../ui/Keep';
import { work } from '../pages/packs';
import { lazySheet } from '../ui/lazy';
import { picking } from '../ui/pick';
import { Tap, type Spot } from '../ui/Tap';
import { useWords } from '../useContent';
import { Face } from '../world/Face';
import { deck, useDeck } from './deck';
import { CutBar, CutText, partOf, useTiming } from './line/Cut';
import { useFollow } from './line/follow';
import { useHome } from './line/home';
import { bitsOf, spanOf } from './line/slice';
import Tail from './line/Tail';
import { Tool } from './line/Tool';
import { playList } from './open';
import { isMade } from './virtual';
import './Lines.css';

// 点了工具才出来的几块，带着比对读音、AI 这些脚本：打开 App 时不等它们，第一段录音出了声就读好，点的时候已经在了
const Record = lazySheet(work, 'Record'), Dictate = lazySheet(work, 'Dictate'), Others = lazySheet(work, 'Others'), AskSheet = lazySheet(work, 'AskSheet');
type Panel = 'record' | 'dictate' | 'others';
/** 只练一截：哪一句，从第几小块到第几小块。b 还没点的，在等他点当尾的那个 */
interface Cutting { line: number; a: number | null; b: number | null }
/** 一截放完，隔多久再来一遍（毫秒） */
const AGAIN = 700;

/* 走开再回来（去讲一遍、换了一段），掀开过的还掀开着。留最近几段的 */
const PLACE = 'kiwari.lines';
interface Seen { id: string; seen: number[]; meant: number[] }
const all = (): Seen[] => { try { const x = JSON.parse(sessionStorage.getItem(PLACE) ?? '[]') as unknown; return Array.isArray(x) ? (x as Seen[]) : []; } catch { return []; } };
const recall = (id: string): Seen => all().find((x) => x.id === id) ?? { id, seen: [], meant: [] };
const jot = (p: Seen) => { try { sessionStorage.setItem(PLACE, JSON.stringify([...all().filter((x) => x.id !== p.id), p].slice(-12))); } catch { /* 存不了，回来时重新盖着 */ } };
/** 按「循环」以前是哪一种，再按一下回到那里 */
let before: Way['loop'] = 'list';

export default function Lines({ clip }: { clip: Clip }) { return <Body key={clip.id} clip={clip} />; }

function Body({ clip }: { clip: Clip }) {
  const v = useDeck(), { prefs, book, clips } = useLearn(), { show, kana, size, way } = prefs, made = isMade(clip.id), words = useWords(), home = useHome(clip);
  const kept = useMemo(() => { const ids = new Set(book.map((n) => n.id)); return (id: string) => ids.has(id); }, [book]);
  // 问法、自己加的没有切好词，从词典里找
  const lines = useMemo(() => (words && clip.lines.some((l) => !l.w) ? clip.lines.map((l) => (l.w ? l : { ...l, w: wordsIn(l, words) })) : clip.lines), [clip, words]);
  const picks = useMemo(() => picksOf(clip), [clip]);
  const [open, setOpen] = useState<number | null>(null), [panel, setPanel] = useState<Panel | null>(null), [more, setMore] = useState(false), [ping, setPing] = useState(0);
  /** 「选几句放」点了第一句，等第二句 */
  const [from, setFrom] = useState<number | null>(null);
  /** 只掀开了的几句、只点开了中文的几句 */
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set(recall(clip.id).seen)), [meant, setMeant] = useState<ReadonlySet<number>>(() => new Set(recall(clip.id).meant)), [was, setWas] = useState(show);
  if (was !== show) { setWas(show); setSeen(new Set()); setMeant(new Set()); }
  const [card, setCard] = useState<{ line: number; spot: Spot } | null>(null), [ask, setAsk] = useState<{ about: About; note?: NewNote } | null>(null);
  const [cut, setCut] = useState<Cutting | null>(null);
  /** 说完放过示范的那几句：日文自己露出来，下次再轮到又盖上 */
  const [shown, setShown] = useState<ReadonlySet<number>>(new Set());
  const f = useFollow(v, open, `${show}${kana}${size}`), looping = way.loop === 'line';
  useEffect(() => later(readDict), []);
  useEffect(() => jot({ id: clip.id, seen: [...seen], meant: [...meant] }), [clip.id, seen, meant]);

  const play = (i: number) => deck.only(i, { loop: getLearn().prefs.way.loop === 'line' });
  const shut = () => { setPanel(null); setMore(false); if (cut) { stopCut(); setCut(null); } };

  /* ---------- 只练一截 ---------- */
  const cl = cut && lines[cut.line], timed = useTiming(cl), timing = timed === 'failed' ? null : timed, playing = usePlaying(), [round, setRound] = useState(false);
  // 停顿对不上的句子，词的位置估不准：只按标点切
  const bits = useMemo(() => (cl ? bitsOf(cl, !!timing && !timing.t.fine) : []), [cl, timing]);
  const part = useMemo(() => {
    if (!cut || !cl || !timing || cut.a === null || cut.b === null || !bits[cut.b]) return null;
    const b = { s: bits[cut.a].s, e: bits[cut.b].e }; return { line: partOf(cl, b), span: spanOf(timing.t, timing.h, b) };
  }, [cut, cl, timing, bits]);
  const lap = useRef(0);
  /** round：来回放着，两遍之间的停顿也算 */
  const cutKey = 'cut', cutLoud = round || playing === cutKey, stopCut = () => { lap.current++; setRound(false); if (playing === cutKey) stopAll(); };
  /** 来回放这一截，直到点停、放别的 */
  const sing = async (x: NonNullable<typeof part>, once = false) => {
    const me = ++lap.current; setRound(!once);
    while (me === lap.current) {
      if (!await playPart(x.line.recording, x.span, { key: cutKey, rate: rate(clip, x.line, getLearn().prefs.speed, deck.view.slow) }) || once) break;
      await new Promise((ok) => setTimeout(ok, AGAIN)); if (!idle()) break; // 中间点了别的在放
    }
    if (me === lap.current) setRound(false);
  };
  // 头尾都点好了，自己放
  useEffect(() => { if (part && panel === null) void sing(part); }, [part]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { lap.current++; }, []);
  // 底部的「循环」也管这一截：拨到「这句」就来回放它，拨走了放完这一遍停
  const loopWas = useRef(looping);
  useEffect(() => {
    if (loopWas.current === looping) return; loopWas.current = looping;
    if (!part || panel !== null) return;
    if (looping && !round) void sing(part); else if (!looping && round) { lap.current++; setRound(false); }
  }, [looping]); // eslint-disable-line react-hooks/exhaustive-deps
  // 换到别的句子了，这一截就不练了
  useEffect(() => { if (cut && cut.line !== open) { stopCut(); setCut(null); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const startCut = (i: number) => { f.mine(i); deck.pause(); setPanel(null); setMore(false); setCut({ line: i, a: null, b: null }); };
  const pickBit = (k: number) => {
    if (!cut) return; stopCut();
    if (cut.a === null || cut.b !== null) setCut({ ...cut, a: k, b: null }); else setCut({ ...cut, a: Math.min(cut.a, k), b: Math.max(cut.a, k) });
  };
  const endCut = () => { if (cut) f.mine(cut.line); stopCut(); setCut(null); };
  /** 再听一遍：练着一截的放那一截 */
  const again = (i: number) => { if (part && cut?.line === i) void sing(part, true); else play(i); };
  const tap = (i: number) => {
    if (from !== null) { setFrom(null); deck.setRange([from, i]); f.still(); f.bring(Math.min(from, i)); return; }
    f.mine(i);
    if (i !== open) { shut(); setOpen(i); play(i); return; }
    if (panel === 'record') setPing(ping + 1); else if (part) { if (cutLoud) stopCut(); else void sing(part, panel === 'dictate'); } else if (!cut) play(i);
  };
  // 点词、开文桑：先停下，关了从那一句接着放
  const word = (i: number, spot: Spot) => { deck.hold(); setCard({ line: i, spot }); };
  const flip = (set: typeof setSeen, i: number) => { f.mine(i); set((s) => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n; }); };
  const toAsk = (about: About, note?: NewNote) => { deck.hold(); setAsk({ about, note }); };
  const slow = (i: number) => { deck.setSlow(!v.slow); if (panel === 'record') setPing(ping + 1); else if (part) void sing(part, panel === 'dictate'); else play(i); };
  const loop = (i: number) => {
    // 正练着一截：循环的是那一截，不是整句。还没点好头尾的，只拨开关，不出声
    if (part && cut?.line === i) { if (round || looping) { if (looping) setPrefs({ way: { ...way, loop: before } }); stopCut(); } else void sing(part); return; }
    if (cut) { if (!looping) before = way.loop; setPrefs({ way: { ...way, loop: looping ? before : 'line' } }); return; }
    if (looping) { deck.unloop(); setPrefs({ way: { ...way, loop: before } }); return; }
    before = way.loop; setPrefs({ way: { ...way, loop: 'line' } }); play(i);
  };

  // 展开着工具，在底下按了上一句、下一句：工具跟过去。自己往下放的不跟，不然一直跳
  useEffect(() => {
    if (open === null || panel || from !== null || v.line === open || !v.hop) return;
    f.mine(v.line); setMore(false); setOpen(v.line);
  }, [v.hop]); // eslint-disable-line react-hooks/exhaustive-deps

  // 说完放示范：那句的日文露出来。再轮到时又盖上，不然答案就在眼前
  useEffect(() => {
    if (v.phase === 'turn') setShown((s) => { if (!s.has(v.line)) return s; const n = new Set(s); n.delete(v.line); return n; });
    else if (v.model) setShown((s) => (s.has(v.line) ? s : new Set(s).add(v.line)));
  }, [v.phase, v.line, v.model]);

  // Esc 一层一层收：先收展开的，再收工具；都没有，才轮到整页的返回
  useEffect(() => {
    if (open === null && from === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || document.querySelector('[role=dialog]')) return;
      e.preventDefault(); e.stopPropagation();
      if (from !== null) setFrom(null); else if (panel || more) { setPanel(null); setMore(false); } else if (cut) endCut(); else setOpen(null);
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [open, from, panel, more, cut]);

  const line = (l: Line, i: number, head: boolean) => {
    const on = open === i, here = v.touched && !v.ended && v.line === i, loud = here && v.playing && v.phase === 'line', turn = here && v.phase === 'turn', dictating = on && panel === 'dictate';
    const cutting = on && cut?.line === i, ja = !dictating && (show === 'ja' || show === 'zh' || seen.has(i) || (shown.has(i) && !turn) || cutting);
    // 轮到你：写中文，知道要说什么；日文照样盖着
    const zh = show === 'zh' || show === 'cn' || meant.has(i) || turn || shown.has(i), covered = !ja && !zh, h = home(i), name = who(l);
    const marks = picks.filter((p) => p.line === i && (p.g || !p.w)).map((p): [number, number, string] => [p.s, p.s + p.ja.length, pickId(p)]);
    const icon = loud && v.loading ? <LoaderCircle size={18} className="ln-spin" /> : <Volume2 size={18} />, press = (e: MouseEvent) => { e.stopPropagation(); tap(i); };
    // 工具藏在「点一句」里，不知道的人找不到：正在放的那句旁边露一个
    const dots = !on && from === null && (here || (v.ended && i === lines.length - 1)) ? <button type="button" className="ln-dots" aria-label={copy.tools.open} title={copy.tools.open} onClick={(e) => { e.stopPropagation(); f.mine(i); shut(); setOpen(i); }}><Ellipsis size={18} aria-hidden="true" /></button> : null;
    return (
      <li ref={f.row(i)} data-line={i} className={cx('ln-line', l.isMe && 'me', here && 'here', loud && 'loud', turn && 'turn', on && 'open', head && 'head', from === i && 'from', v.range && (i < v.range[0] || i > v.range[1]) && 'out')} aria-current={here ? 'true' : undefined}>
        {made ? null : <div className="ln-face">{head ? <Face clip={clip} line={l} size={38} /> : null}</div>}
        <div className="ln-say">
          {head && !made ? <p className={l.isMe ? 'vh' : 'ln-who'}>{name}</p> : null}
          <div className="ln-hold">
            {covered ? (
              <button type="button" className="ln-bub veil" aria-expanded={on} aria-label={copy.hidden(i + 1, name)} onClick={press}><Waves ja={l.ja} /></button>
            ) : (
              <div className="ln-bub" onClick={(e) => { if (!picking(e)) tap(i); }}>
                <button type="button" className={cx('ln-spk', (loud || (cutting && cutLoud)) && 'on')} aria-expanded={on} aria-label={ja ? common.hear(l.ja) : copy.hidden(i + 1, name)} onClick={press}><span>{icon}</span></button>
                <div className="ln-tx">
                  {turn ? <p className="ln-turn"><Mic size={16} aria-hidden="true" />{copy.turn}</p> : null}
                  {cutting ? <CutText line={l} bits={bits} a={cut.a} b={cut.b} kana={kana} wait={!timing} onPick={pickBit} /> : ja ? <Tap line={l} kana={kana} marks={marks} kept={kept} lit={on || here} keys={on} still={from !== null} on={card?.line === i ? card.spot : null} onPick={(s) => word(i, s)} /> : null}
                  {zh ? <p className={cx('ln-zh', !ja && 'only')}><Zh>{l.zh}</Zh></p> : null}
                  {on && ja && !cutting && (!zh || seen.has(i)) ? <p className="ln-acts">
                    {zh ? null : <button type="button" onClick={(e) => { e.stopPropagation(); flip(setMeant, i); }}><Captions size={16} aria-hidden="true" />{copy.zh}</button>}
                    {seen.has(i) ? <button type="button" onClick={(e) => { e.stopPropagation(); flip(setSeen, i); }}><EyeOff size={16} aria-hidden="true" />{copy.shut}</button> : null}
                  </p> : null}
                </div>
                {dots}
              </div>
            )}
            {!ja && !dictating && (on || here) ? <button type="button" className="ln-peel" aria-label={copy.openOf(i + 1)} onClick={() => flip(setSeen, i)}><Eye size={18} aria-hidden="true" /><span>{copy.open}</span></button> : null}
            {covered ? dots : null}
          </div>
        </div>
        {on ? <div className="ln-under" role="group" aria-label={copy.tools.label(i + 1)}>
          {cutting ? <CutBar text={part?.line.ja ?? null} step={part ? 'on' : cut.a === null ? 'from' : 'to'} loud={cutLoud} failed={timed === 'failed'} onPlay={() => { if (cutLoud) stopCut(); else if (part) void sing(part); }} onClose={endCut} /> : null}
          {panel === 'record' ? <Record key={`${i}/${part?.span.join() ?? ''}`} line={part?.line ?? l} part={part?.span} no={i} rate={rate(clip, l, prefs.speed, v.slow)} slow={v.slow} onSlow={() => slow(i)} ping={ping} onClose={() => { f.mine(i); shut(); }} />
            : panel === 'dictate' ? <Dictate key={`${i}/${part?.span.join() ?? ''}`} line={part?.line ?? l} loud={loud || cutLoud} slow={v.slow} onSlow={() => slow(i)} onHear={() => again(i)} onClose={() => { f.mine(i); shut(); }} onNext={i + 1 < lines.length ? () => { stopCut(); setCut(null); f.mine(i + 1); setOpen(i + 1); play(i + 1); } : undefined} />
            : panel === 'others' ? <Others clip={clip} line={i} slow={v.slow} onAsk={() => toAsk({ clip: h.clip, line: h.line })} onClose={() => { f.mine(i); shut(); }} />
            : <Tools l={l} home={h} slow={v.slow} loop={part && cutting ? round : looping} more={more} others={!clip.id.startsWith('ask/')} onSlow={() => slow(i)} onLoop={() => loop(i)} onMore={() => { f.mine(i); setMore(!more); }}
                stage={stageOf(i) !== null} cut={!!l.recording && !cutting && bitsOf(l).length > 1} onStage={() => { const x = stageOf(i); shut(); setOpen(null); if (x) { f.still(); deck.setRange(x); f.bring(x[0]); } }} onCut={() => startCut(i)}
                onPanel={(p) => { f.mine(i); setMore(false); stopCut(); setPanel(p); if (p === 'dictate') again(i); }} onAsk={() => toAsk({ clip: h.clip, line: h.line })}
                onRange={() => { shut(); setOpen(null); setFrom(i); f.mine(i); }} onFrom={() => { shut(); setOpen(null); deck.playFrom(i); }} />}
          {l.origin && !panel ? <button type="button" className="ln-go" onClick={() => playList({ by: 'book' }, [...new Set(lines.flatMap((x) => x.origin?.clip ?? []))], l.origin!.clip, l.origin!.line)}><span>{copy.tools.home(UNITS[unitOf(l.origin.clip)]?.name ?? '')}</span><ChevronRight size={16} aria-hidden="true" /></button> : null}
        </div> : null}
      </li>
    );
  };
  /** 长对话里，第 i 句在哪一场：换地方之前的那几句 */
  const stageOf = (i: number): [number, number] | null => { const xs = clip.parts; if (!xs || xs.length < 2) return null; const k = xs.filter((x) => x.from <= i).length - 1; return [xs[k].from, (xs[k + 1]?.from ?? lines.length) - 1]; };
  const gaps = new Map(clip.parts?.filter((p) => p.gap && p.from).map((p) => [p.from, p.gap!]));
  // 从没放完、字又盖着的，不露标题：标题常常就是答案
  const told = !made && (v.told || !!clips[clip.id]?.heard || show !== 'none');

  return (
    <div className={cx('ln', from !== null && 'picking')} ref={f.root} onClick={(e) => { if (open !== null && !panel && (e.target as Element).matches('.ln,.ln-list,.ln-line,.ln-hold,.ln-say')) { f.mine(open); setOpen(null); shut(); } }}>
      <ol className="ln-list">
        {lines.map((l, i) => {
          const gap = gaps.get(i), last = lines[i - 1];
          return <Fragment key={i}>{gap ? <li className="ln-gap"><button type="button" aria-label={copy.gap(gap)} onClick={() => { f.still(); deck.playFrom(i); }}><Zh>{gap}</Zh></button></li> : null}{line(l, i, !!gap || !last || last.isMe !== l.isMe || last.speaker !== l.speaker)}</Fragment>;
        })}
      </ol>
      {told ? <Tail clip={clip} loud={v.playing && v.phase === 'line' ? v.line : null} onHear={(i) => { f.still(); play(i); }} /> : null}
      {from !== null ? <div className="ln-hint" role="status"><span>{copy.rangeHint}</span><IconBtn label={copy.cancel} onClick={() => setFrom(null)}><X size={20} /></IconBtn></div> : null}
      {card ? <WordSheet clip={home(card.line).clip} line={home(card.line).line} spot={card.spot} onClose={() => { setCard(null); deck.unhold(); }} onAsk={(x) => toAsk(x.about, x.note)} /> : null}
      {ask ? <AskSheet about={ask.about} note={ask.note} onClose={() => { setAsk(null); deck.unhold(); }} /> : null}
    </div>
  );
}
/** 这一句放多快，跟 deck 里算的一样 */
const rate = (clip: Clip, l: Line, speed: number, slow: boolean) => { const x = l.rate !== undefined ? l.rate * speed : rateOf(clip, l.isMe, speed); return slow ? slower(x) : x; };

/** 盖着的一句：几根小竖条，长短照着字数。正在放的那句会动 */
function Waves({ ja }: { ja: string }) {
  const n = Math.min(34, Math.max(4, Math.round([...ja].length * 0.95))), cs = [...ja];
  return <span className="ln-waves" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} style={{ height: 6 + ((cs[Math.floor((i * cs.length) / n)].charCodeAt(0) * 7 + i * 5) % 13), animationDelay: `${-((i * 137) % 900)}ms` }} />)}</span>;
}

interface ToolsProps { l: Line; home: { clip: Clip; line: number }; slow: boolean; loop: boolean; more: boolean; /** 已经在听各种问法了，就不用再「换个说法」 */ others: boolean; onSlow(): void; onLoop(): void; onMore(): void; onPanel(p: Panel): void; onAsk(): void; onRange(): void; onFrom(): void; /** 长对话才有：放这一场 */ stage: boolean; /** 有录音、切得开的才有 */ cut: boolean; onStage(): void; onCut(): void }
function Tools({ l, home, slow, loop, more, others, onSlow, onLoop, onMore, onPanel, onAsk, onRange, onFrom, stage, cut, onStage, onCut }: ToolsProps) {
  const { tools: words } = copy, [kept, keep] = useKeep(lineNote(home.clip.id, home.line, home.clip.lines[home.line])), [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 2000); return () => clearTimeout(t); }, [copied]);
  const write = () => { (navigator.clipboard?.writeText(l.ja) ?? Promise.reject()).then(() => setCopied(true), () => toast(common.copyFailed)); };
  return (
    <div className="ln-tools">
      <Tool icon={Gauge} label={words.slow} on={slow} onClick={onSlow} />
      <Tool icon={Repeat1} label={words.loop} on={loop} onClick={onLoop} />
      <Tool icon={Mic} label={words.record} onClick={() => onPanel('record')} />
      <Tool icon={Keyboard} label={words.dictate} onClick={() => onPanel('dictate')} />
      {others ? <Tool icon={MessagesSquare} label={words.others} onClick={() => onPanel('others')} /> : null}
      <Tool icon={MessageCircleQuestion} label={words.ask} badge="AI" onClick={onAsk} />
      <Tool icon={kept ? BookmarkCheck : BookmarkPlus} label={kept ? words.kept : words.keep} on={kept} onClick={keep} />
      <Tool icon={Ellipsis} label={words.more} aria-expanded={more} onClick={onMore} />
      {loop && cut && !more ? <div className="ln-more one"><button type="button" className="ln-cutin" onClick={(e) => { e.stopPropagation(); onCut(); }}><Scissors size={17} aria-hidden="true" />{words.cut}</button></div> : null}
      {more ? <div className={cx('ln-more', stage && cut ? 'five' : (stage || cut) && 'four')}>
        {cut ? <Tool icon={Scissors} label={words.cut} onClick={onCut} /> : null}
        {stage ? <Tool icon={Spline} label={words.stage} onClick={onStage} /> : null}
        <Tool icon={TextSelect} label={words.range} onClick={onRange} />
        <Tool icon={ArrowDownToLine} label={words.from} onClick={onFrom} />
        <Tool icon={Copy} label={copied ? words.copied : words.copy} onClick={write} />
      </div> : null}
    </div>
  );
}
