/**
 * 播放页中间那一块：对话像聊天一样排，对方在左，你在右。
 * 盖着是声波。点一下出字，放这一句；停下来，工具就在那一句底下。放着的时候不动它，只有气泡角上一个收藏。
 */
import { Fragment, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { Bookmark, Copy, Ellipsis, Keyboard, MessageCircleQuestion, Mic, Play, type LucideIcon } from 'lucide-react';
import type { About } from '../ai';
import { rateNow } from '../audio';
import { common, lines as copy, play as words, review } from '../copy';
import { UNITS } from '../content';
import { lineNote, pickId, type NewNote } from '../notes';
import { work } from '../pages/packs';
import { later } from '../quiet';
import { useLearn } from '../store';
import { picksOf, wordsIn } from '../study/cut';
import WordSheet, { readDict } from '../study/WordSheet';
import type { Clip, Line } from '../types';
import { Btn, IconBtn, Pix, Sheet, toast, who, Zh } from '../ui';
import { useKeep } from '../ui/Keep';
import { lazySheet } from '../ui/lazy';
import { picking } from '../ui/pick';
import { Tap, type Spot } from '../ui/Tap';
import { useWords } from '../useContent';
import { nameOf } from '../world';
import { Face } from '../world/Face';
import { thing } from '../world/things';
import { deck, useDeck } from './deck';
import { useAsks, waysFor, type Ways } from './line/asks';
import { useFollow } from './line/follow';
import Tail from './line/Tail';
import { homeOf, isMade } from './list';
import { atEnd } from './now';
import { faceOf, reveal, useSeen } from './shown';
import { playOf } from './steps';
import { TurnCard, TurnSaid, type Turning } from './Turn';
import './Lines.css';

// 点了才出来的几块，带着比对读音、AI 这些脚本：打开 App 时不等它们，第一段录音出了声就读好
const Record = lazySheet(work, 'Record'), Dictate = lazySheet(work, 'Dictate'), Others = lazySheet(work, 'Others'), AskSheet = lazySheet(work, 'AskSheet');
type Panel = { kind: 'record' | 'dictate'; line: number };
const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');
/** 哪段对话的第几句 */
type Home = { clip: Clip; line: number };

/** after：放完了问一句的那张卡，排在对话后面；asked 问的是第几句：还没揭开（sealed）的时候，「字」拨在哪都盖着，题目正上方就是答案（裁决 117）；揭开了，平常不显示文字的也只写在卡上，他自己点开才在气泡里出。sealed 的时候「常用表达」也先不出，里头有答案；turning「换你说」轮到他的那一句（Turn.tsx）；head 长对话放完去做听力题，跟「常用表达」是一块 */
export default function Lines({ clip, asked, sealed, after, head, turning }: { clip: Clip; asked: number | null; sealed: boolean; after: ReactNode; head: ReactNode; turning: Turning }) {
  const v = useDeck(), { prefs, book, clips } = useLearn(), [had] = useState(() => !!clips[clip.id]?.heard), { show, kana, size } = prefs, { mode } = playOf(prefs.way), made = isMade(clip.id), seen = useSeen(clip.id);
  const dict = useWords(), home = (line: number): Home => ({ clip, line }), asks = useAsks(clip);
  const kept = useMemo(() => { const ids = new Set(book.map((n) => n.id)); return (id: string) => ids.has(id); }, [book]);
  // 一问的各种说法、自己加的没有切好词，从词典里找
  const lines = useMemo(() => (dict && clip.lines.some((l) => !l.w) ? clip.lines.map((l) => (l.w ? l : { ...l, w: wordsIn(l, dict) })) : clip.lines), [clip, dict]);
  const picks = useMemo(() => picksOf(clip), [clip]), many = useMemo(() => new Set(clip.lines.filter((l) => !l.isMe).map((l) => l.speaker)).size > 1, [clip]);
  const [panel, setPanel] = useState<Panel | null>(null), [more, setMore] = useState<number | null>(null), [others, setOthers] = useState<Ways[] | null>(null);
  /** 从最后那一块点着听的是哪一句：就地放，上面那一句不展开、不滚过去 */
  const [tail, setTail] = useState<number | null>(null), [card, setCard] = useState<{ line: number; spot: Spot } | null>(null), [ask, setAsk] = useState<{ about: About; note?: NewNote } | null>(null);
  /** 问的那一句，揭开以后他又自己点开了 */
  const [tapped, setTapped] = useState(false);
  /** 工具在哪一句底下：正在单独放的，或者停在那儿的。自己往下放的时候没有，不然一句一跳 */
  const spot = panel ? panel.line : v.solo ? v.solo.line : v.ended ? v.picked : !v.playing && v.touched && v.phase !== 'turn' && v.phase !== 'between' ? v.line : null, at = !panel && (sealed || spot === tail || (spot === asked && !tapped)) ? null : spot;
  // 卡片自己滚到眼前（After.tsx），别又跟着问的那一句滚回去
  const f = useFollow(asked === null ? v : { ...v, playing: false }, at, `${show}${kana}${size}`);
  useEffect(() => later(readDict), []);
  // 自己换到别的句子去了，那一句的录音、听写就收起来
  useEffect(() => { setPanel(null); }, [v.hop]);
  useEffect(() => { setTail(null); }, [v.hop, v.misses]);

  const tap = (i: number) => { if (sealed && i === asked) { deck.replayAsked(); return; } setTapped(i === asked); f.mine(i); setTail(null); if (panel && panel.line !== i) setPanel(null); if (panel?.kind !== 'dictate') reveal(clip.id, i, 'ja'); deck.only(i); };
  // 点词、开文桑：先停下，关了从那一句接着放
  const word = (i: number, spot: Spot) => { deck.hold(); setCard({ line: i, spot }); };
  const toAsk = (about: About, note?: NewNote) => { deck.hold(); setAsk({ about, note }); };
  const fold = () => { if (panel) f.mine(panel.line); setPanel(null); };
  const open = (kind: Panel['kind'], i: number) => { setMore(null); f.mine(i); deck.pause(); setPanel({ kind, line: i }); if (kind === 'dictate') deck.only(i); };
  useEffect(() => {
    if (!panel) return;
    const key = (e: KeyboardEvent) => { if (e.key !== 'Escape' || e.isComposing || document.querySelector('[role=dialog]')) return; e.preventDefault(); e.stopPropagation(); fold(); };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [panel]); // eslint-disable-line react-hooks/exhaustive-deps

  const line = (l: Line, i: number, head: boolean) => {
    const here = (v.touched || v.line > 0) && v.line === i && (!v.ended || v.picked === i || v.asking === i || v.solo?.line === i), loud = here && v.playing && v.phase === 'line', turn = here && v.phase === 'turn', echo = here && v.phase === 'echo', mine = panel?.line === i ? panel.kind : null, on = at === i, stage = here && !mine && turning.line === i ? turning.stage : null, /** 对错还亮着：字先不揭，看得清选的是哪一个 */ held = stage === 'mark', asking = stage === 'wait' || stage === 'ask' || held;
    const { ja, zh } = mine === 'dictate' || (i === asked && (sealed || (!tapped && show === 'none'))) ? { ja: false, zh: false } : held ? { ja: false, zh: true } : faceOf({ show, mode, lines: clip.lines, i, at: v, seen }), veil = !ja && !zh, name = who(l), h = home(i);
    const marks = picks.filter((p) => p.line === i && (p.g || !p.w)).map((p): [number, number, string] => [p.s, p.s + p.ja.length, pickId(p)]);
    return (
      <li ref={f.row(i)} data-line={i} className={cx('ln-line', l.isMe && 'me', here && 'here', loud && 'loud', (turn || held) && 'turn', echo && !held && 'echo', head && 'head')} aria-current={here ? 'true' : undefined}>
        {made ? null : <div className="ln-face">{head ? <Face clip={clip} line={l} size={42} /> : null}</div>}
        <div className="ln-say">
          {head && many && !l.isMe && lines.slice(0, i).filter((x) => !x.isMe).at(-1)?.speaker !== l.speaker ? <p className="ln-who">{name}</p> : null}
          <div className="ln-hold"><div className={cx('ln-bub', veil && 'veil')} data-again={(sealed && i === asked) || undefined} onClick={(e: MouseEvent<HTMLElement>) => { if (!asking && !picking(e)) tap(i); }}>
            {/* 等他选的时候，点气泡不放：放出来就是答案 */}
            {asking ? null : <button type="button" className={veil ? 'ln-hit' : 'vh'} aria-label={ja ? common.hear(l.ja) : copy.hidden(i + 1, name)} onClick={(e) => { e.stopPropagation(); tap(i); }}>{veil ? <Waves ja={l.ja} /> : null}</button>}
            {turn || held || echo ? <p className="ln-turn"><Mic size={17} aria-hidden="true" />{turn || held ? words.now.turn : words.now.echo}</p> : null}
            {ja ? <Tap line={l} kana={kana || echo || seen.ja.includes(i)} marks={marks} kept={kept} lit={on} keys={on} on={card?.line === i ? card.spot : null} onPick={(s) => word(i, s)} /> : null}
            {zh ? <p className={cx('ln-zh', !ja && 'only')}><Zh>{l.zh}</Zh></p> : null}
            {on && !mine ? <Tools h={h} ways={made ? [] : waysFor(l, asks)} n={i} onWays={(xs) => { deck.hold(); setOthers(xs); }} onMore={() => setMore(i)} /> : null}
          </div>{here && !on && !turn && !held && !echo && v.playing && !sealed ? <Corner h={h} /> : null}</div>
        </div>
        {stage && stage !== 'wait' ? <TurnCard a={turning} clip={clip.id} /> : null}
        {mine === 'record' ? <div className="ln-under"><Record line={l} no={i} rate={rateNow(clip, l.isMe)} onClose={fold} /></div>
          : mine === 'dictate' ? <div className="ln-under"><Dictate key={i} line={l} loud={loud} onHear={() => deck.only(i)} onClose={fold} onNext={i + 1 < lines.length ? () => { f.mine(i + 1); setPanel({ kind: 'dictate', line: i + 1 }); deck.only(i + 1); } : undefined} /></div> : null}
      </li>
    );
  };
  const gaps = new Map(clip.parts?.filter((p) => p.gap && p.from).map((p) => [p.from, p.gap!]));
  return (
    <div className={cx('ln', mode === 'role' && !v.ended && 'taking')} ref={f.root}>
      <TurnSaid a={turning} lines={clip.lines} />
      <ol className="ln-list">
        {lines.map((l, i) => {
          const gap = gaps.get(i), last = lines[i - 1];
          const at = made ? fromOf(l) : null;
          return <Fragment key={i}>{made && (!i || at !== fromOf(last)) ? <From unit={at} /> : null}{gap ? <li className="ln-gap"><button type="button" aria-label={copy.gap(gap)} onClick={() => { f.still(); deck.playFrom(i); }}><Zh>{gap}</Zh></button></li> : null}{line(l, i, !!gap || !last || last.isMe !== l.isMe || last.speaker !== l.speaker)}</Fragment>;
        })}
      </ol>
      {/* 说法里就有答案：这一遍以前没听过的，放完最后一句才露；换你说，走完了才露。
          长对话有听力题的，头一回听完先只摆去做题的那一条：「お一人様1点限り」摆在旁边，「买了几份」就不用听了。做完回来、再听一遍，说法都在 */}
      {after}
      {!sealed && (mode === 'role' ? atEnd(v) : v.told || had) ? <Tail clip={clip} head={head} alone={!!head && !had} loud={v.playing && v.phase === 'line' ? v.line : null} onHear={(i) => { f.stay(); setTail(i); deck.only(i); }} /> : null}
      {more !== null ? <More h={home(more)} onDictate={() => open('dictate', more)} onRecord={() => open('record', more)} onAsk={() => { const h = home(more); setMore(null); toAsk({ clip: h.clip, line: h.line }); }} onFrom={() => { setMore(null); deck.playFrom(more); }} onClose={() => setMore(null)} /> : null}
      {others ? <Others xs={others} onClose={() => { setOthers(null); deck.unhold(); }} /> : null}
      {card ? <WordSheet clip={home(card.line).clip} line={home(card.line).line} spot={card.spot} onClose={() => { setCard(null); deck.unhold(); }} onAsk={(x) => toAsk(x.about, x.note)} /> : null}
      {ask ? <AskSheet about={ask.about} note={ask.note} onClose={() => { setAsk(null); deck.unhold(); }} /> : null}
    </div>
  );
}

/** 盖着的一句：几根小竖条，长短照着字数。正在放的那句会动 */
/** 复习的只听：这一句是哪件事里的，长对话里的也算得出来。自己加的没有 */
const fromOf = (l: Line): string | null => { const u = homeOf(l.origin?.clip || [l.q ?? ''].flat()[0] || ''); return UNITS[u] ? u : null; };
const From = ({ unit }: { unit: string | null }) => <li className="ln-from"><Pix name={unit ? thing(unit).icon : 'notebook'} size={34} /><b><Zh>{unit ? nameOf(unit) : review.mine}</Zh></b></li>;
function Waves({ ja }: { ja: string }) {
  const n = Math.min(34, Math.max(5, Math.round([...ja].length * 0.95))), cs = [...ja];
  return <span className="ln-waves" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} style={{ height: 6 + ((cs[Math.floor((i * cs.length) / n)].charCodeAt(0) * 7 + i * 5) % 14), animationDelay: `${-((i * 137) % 900)}ms` }} />)}</span>;
}
const noteAt = ({ clip, line }: Home) => lineNote(clip.id, line, clip.lines[line]);

/** 停在这一句：换个说法（有才出）、收藏、⋯ */
function Tools({ h, ways, n, onWays, onMore }: { h: Home; ways: Ways[]; n: number; onWays(xs: Ways[]): void; onMore(): void }) {
  const t = copy.tools, [kept, keep] = useKeep(noteAt(h));
  return (
    <div className="ln-tools-row" role="group" aria-label={t.label(n + 1)} onClick={(e) => e.stopPropagation()}>
      {ways.length ? <Btn small onClick={() => onWays(ways)}>{t.other}</Btn> : null}
      <Btn small aria-pressed={kept} onClick={keep}><Bookmark size={18} fill={kept ? 'currentColor' : 'none'} aria-hidden="true" />{kept ? t.kept : t.keep}</Btn>
      <IconBtn up label={copy.one} onClick={onMore}><Ellipsis size={20} /></IconBtn>
    </div>
  );
}
/** 放着的时候，气泡角上一个收藏：不停下来也能存 */
function Corner({ h }: { h: Home }) {
  const [kept, keep] = useKeep(noteAt(h));
  return <button type="button" className="ln-corner" aria-label={kept ? copy.tools.kept : copy.tools.keep} aria-pressed={kept} onClick={keep}><Bookmark size={17} fill={kept ? 'currentColor' : 'none'} aria-hidden="true" /></button>;
}
/** 一句的「⋯」 */
function More({ h, onDictate, onRecord, onAsk, onFrom, onClose }: { h: Home; onDictate(): void; onRecord(): void; onAsk(): void; onFrom(): void; onClose(): void }) {
  const t = copy.tools, l = h.clip.lines[h.line], Row = ({ icon: Icon, name, onClick }: { icon: LucideIcon; name: string; onClick(): void }) => <button type="button" className="li pm-row" onClick={onClick}><Icon size={22} aria-hidden="true" /><b className="grow">{name}</b></button>;
  return (
    <Sheet title={copy.one} onClose={onClose}>
      <div className="pm">
        <Row icon={Keyboard} name={t.dictate} onClick={onDictate} /><Row icon={Mic} name={t.record} onClick={onRecord} /><Row icon={MessageCircleQuestion} name={t.ask} onClick={onAsk} /><Row icon={Play} name={t.from} onClick={onFrom} />
        <Row icon={Copy} name={t.copy} onClick={() => { (navigator.clipboard?.writeText(l.ja) ?? Promise.reject()).then(() => toast(t.copied), () => toast(common.copyFailed)); onClose(); }} />
      </div>
    </Sheet>
  );
}
