/** 复习页里点开的一条：听、去原来那段对话、备注、拿掉。同一句话在几处收的是一条：每一处都去得了，取消收藏、不再复习几处一起（ReviewList.ts）。日文还没有的，直接是补日文的那张。自己加的：没有录音就手机念，能录下来跟它对着听 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, Mic, Volume2 } from 'lucide-react';
import { rateNow } from '../audio';
import { useAboveKeys, useGrow } from '../ai/parts';
import { common, review as words } from '../copy';
import { unitOf } from '../content';
import { addNote, editNote, headOf, inBook, isLong, sceneNoOf, toggleLater } from '../engine';
import { homeOf } from '../play/list';
import { playClip } from '../play/open';
import { backOf, today } from '../quiz';
import { byAi } from '../review/anki';
import { plainFace, type Face } from '../review/face';
import { idOf, noteOf, spotOf, topicOf, undo } from '../review/cards';
import { unitIn } from '../review/group';
import { voiceAt, type Voice } from '../review/show';
import { go } from '../router';
import { Row, useRows } from '../steps/Bits';
import { useEar, type Ear } from '../steps/ear';
import { getLearn, getMem, update, useLearn, useMem } from '../store';
import type { Card, Learn, Note } from '../types';
import { Btn, IconBtn, Ja, Sheet, Zh } from '../ui';
import { lazySheet } from '../ui/lazy';
import { nameAt, placeAt } from '../world';
import { placeOf } from './ca-search';
import { cx } from './ca-kit';
import { work } from './packs';
import ReviewAdd from './ReviewAdd';
import { cardsOf, dropAll, muteAll, ownIn } from './ReviewList';
import { isBare } from './ReviewOwn';

const Record = lazySheet(work, 'Record');

interface Props { id: string; /** 没收藏过的：是哪一句 */ line?: string; onClose(): void; /** 改完换了一条：打开那一条 */ onOpen(key: string): void }
export default function ReviewItem(p: Props) {
  // 开的时候看一次：取消收藏了，还能放回来
  const [bare] = useState(() => { const n = noteOf(getLearn(), p.id); return n && isBare(n) ? n : null; }); return bare ? <ReviewAdd note={bare} onClose={p.onClose} onOpen={p.onOpen} /> : <One {...p} />;
}
/** 收藏的那一条自己带着字和录音。词、说法给的是它在的那句：整句的中文，读音没有记 */
const voiceOf = (n: Note): Voice => (n.from.recording ? { ja: n.from.ja, ...(n.kind === 'line' ? { zh: n.zh || n.from.zh, kana: n.read ?? n.from.ja } : { zh: n.from.zh, kana: n.from.ja }), ...(n.from.ruby ? { ruby: n.from.ruby } : {}), recording: n.from.recording } : { ja: n.ja, zh: n.zh, kana: n.read ?? n.ja, ...(n.ruby ? { ruby: n.ruby } : {}), recording: '' });
interface Goal { id: string; name: string; /** 去好几处的，写清是哪一处 */ where: string; go(): void }
const placeName = (clip: string) => { const unit = unitOf(clip); return nameAt(sceneNoOf(unit), unit); };
/** 去原来那段对话：就是对话里的一句，去那一句；是一问的几种说法里的，去他没听懂的那一段；都没有的，去写着它的那一页 */
function goalOf(learn: Learn, at: string): Goal | null {
  const src = [`m:${at}`, `q:${at.slice(0, at.lastIndexOf('/'))}`].map((k) => learn.cards[k]?.src).find(Boolean);
  for (const x of [at, src]) { const s = x ? spotOf(`m:${x}`) : null, h = s && headOf(s.clip); if (h) return { id: s.clip, name: words.toClip, where: h.s ?? h.title, go: () => playClip(s.clip, s.line) }; }
  const s = spotOf(`m:${at}`), to = placeOf([s.clip, s.line]); return to.kind === 'say' ? { id: to.to, name: words.toSay, where: placeName(s.clip), go: () => go(to.to) } : null;
}
/** 是哪一问的，他答的那句也算：那一页写着对方怎么问、还能怎么答 */
function askOf(learn: Learn, at: string): Goal | null {
  const topic = topicOf(learn, `m:${at}`), ask = /-Q\d+$/.test(topic) ? topic : /^(.+-Q\d+)\/r\//.exec(at)?.[1]; return ask ? { id: `/ask/${ask}`, name: common.names.other, where: placeName(ask), go: () => go(`/ask/${ask}`) } : null;
}
const once = (xs: (Goal | null)[]): Goal[] => [...new Map(xs.flatMap((x) => (x ? [[x.id, x] as const] : []))).values()];
/** 去得了的先给几处 */
const FEW = 5;
function One({ id: key, line, onClose, onOpen }: Props) {
  const learn = useLearn(), mem = useMem(), [far, setFar] = useState<Voice | null>(null), [edit, setEdit] = useState(false), [rec, setRec] = useState(false), ear = useEar(), rows = useRows(ear), box = useRef<HTMLDivElement>(null);
  /** 开的时候看一次：这句话在哪几处收的。拿掉了几处，也还是这几处 */
  const [own] = useState(() => ownIn(getLearn(), getMem(), Date.now()).find((x) => x.keys.includes(key) && (!line || x.places.includes(line)))), keys = own?.keys ?? [key], [all, setAll] = useState(false);
  /** 拿掉了的，记着原来什么样：再点一下原样放回来 */
  const [gone, setGone] = useState<{ note: Note; card?: Card }[] | null>(null);
  useAboveKeys(box, '.scrim');
  const clip = key[0] === 'c' ? idOf(key) : null, notes = keys.flatMap((k) => noteOf(learn, k) ?? gone?.find((x) => `n:${x.note.id}` === k)?.note ?? []), n = notes.find((x) => `n:${x.id}` === key) ?? notes[0], word = n && n.kind !== 'line' ? n : null;
  useEffect(() => { if (!line) return; let on = true; voiceAt(line).then((x) => { if (on && x) setFar(x.p); }, () => {}); return () => { on = false; }; }, [line]);
  const places = own?.places ?? (line ? [line] : []), goals: Goal[] = clip ? [{ id: clip, name: words.toClip, where: '', go: () => playClip(clip, 0) }] : [...once(places.map((x) => goalOf(learn, x))), ...(word ? [] : once(places.map((x) => askOf(learn, x))))], few = goals.length > FEW + 1 && !all, twice = (x: Goal) => goals.some((y) => y !== x && y.name === x.name);
  /** 句子放它自己；词放它在的那句，没有的念它 */
  const said = line ? far : n && !(word && !n.from.recording) ? voiceOf(n) : null, alone: Voice | null = word && !said ? { ja: word.ja, zh: '', kana: word.read ?? word.ja, recording: '' } : null;
  // 长对话连着办几件，只写地方；自己加的没有地方，写手动添加
  const spot = line ? spotOf(`m:${line}`).clip : '', home = clip ? null : headOf(spot) ? homeOf(spot) : unitIn(learn, key), title = clip && isLong(clip) ? placeAt(clip) : home || clip ? nameAt(sceneNoOf(home ?? clip!), home ?? homeOf(clip!)) : n?.place !== undefined ? nameAt(n.place) : words.mine;
  /** 文桑说过的。词、说法的头一段写在上面了；手动添加时查到的说明，不是文桑说的 */
  const told = notes.flatMap((x) => (x.why ?? '').split('\n\n').map((a, i) => ({ a, wen: i > 0 || !!word })).filter((y, i) => y.a && (i > 0 || !word)));
  const cards = cardsOf(keys).filter((k) => learn.cards[k]), books = cards.filter((k) => k[0] === 'n'), off = !!cards.length && (books.length ? books : cards).every((k) => learn.cards[k].off), due = own?.mem && !off ? mem.items[own.mem]?.due : undefined, days = due === undefined ? 0 : due - today();
  const drop = () => {
    const now = Date.now(); if (gone) { update((l) => gone.reduce((m, { note, card }) => { const x = editNote(addNote(m, note, now), note.id, note); return card ? undo(x, { [`n:${note.id}`]: card }) : x; }, l)); setGone(null); return; }
    if (!clip) setGone(notes.map((note) => ({ note, card: learn.cards[`n:${note.id}`] }))); update((l) => (clip ? toggleLater(l, clip, now) : dropAll(l, keys, now)));
  };
  const kept = clip ? !!learn.clips[clip]?.later : notes.some((x) => !!inBook(learn, x.id)), mine = !!n || !!clip, edited = notes.find((x) => x.own);
  return (
    <>
      <Sheet title={title} onClose={onClose}>
        <div className="rv-item" ref={box}>
          {clip ? <p className="h2"><Zh>{headOf(clip)?.s ?? headOf(clip)?.title ?? ''}</Zh></p> : null}
          {word ? <Meaning f={plainFace(word)}>{alone && ear.can(alone) ? <IconBtn label={common.hear(alone.ja)} aria-pressed={ear.on('said')} onClick={() => press(ear, alone)}><Volume2 size={22} /></IconBtn> : null}</Meaning> : null}
          {said && !said.recording ? <Phone p={said} ear={ear} kana={learn.prefs.kana} /> : said ? <div className="box"><Row k="said" p={said} ear={ear} rows={rows} /></div> : null}
          {days > 0 ? <p className="rv-from muted">{backOf(days)}</p> : null}
          {!said || !n?.own ? null : rec ? <Record line={{ ...said, speaker: '', isMe: true }} no={0} rate={rateNow()} onClose={() => setRec(false)} /> : <button type="button" className="rv-link" onClick={() => { ear.stop(); setRec(true); }}><Mic size={18} aria-hidden="true" />{words.compare}</button>}
          {n?.where ? <p className="rv-from"><b>{words.where}</b><Zh>{n.where}</Zh></p> : null}
          {n && byAi(n) ? <p className="muted small">{words.byAi}</p> : null}
          {told.map(({ a, wen }, i) => <p key={i} className="rv-ask">{wen ? <i>{common.names.wen}</i> : null}{a}</p>)}
          {goals.length ? <div className="box">
            {(few ? goals.slice(0, FEW) : goals).map((x) => <button key={x.id} type="button" className="li" onClick={x.go}><span className="grow"><b>{x.name}</b>{twice(x) ? <small><Zh>{x.where}</Zh></small> : null}</span><ChevronRight size={20} aria-hidden="true" /></button>)}
            {few ? <button type="button" className="rv-more" onClick={() => setAll(true)}>{common.showMore}</button> : null}
          </div> : null}
          {kept ? notes.filter((x, i) => !i || x.mine).map((x, i) => <Memo key={x.id} id={x.id} n={i} text={x.mine ?? ''} />) : null}
          <div className="rv-pair">
            {/* 词、说法、对话不来复习，没有「不再复习」 */}
            {cards.length && own?.tab === 'line' && (kept || !mine) ? <Btn aria-pressed={off} onClick={() => update((l) => muteAll(l, keys, Date.now(), !off))}>{off ? words.askAgain : words.noMore}</Btn> : null}
            {mine ? <Btn onClick={drop}>{kept ? words.drop : words.keepAgain}</Btn> : null}
            {edited && kept ? <Btn onClick={() => setEdit(true)}>{words.edit}</Btn> : null}
          </div>
        </div>
      </Sheet>
      {edit && edited ? <ReviewAdd note={edited} onClose={() => setEdit(false)} onOpen={onOpen} /> : null}
    </>
  );
}
/** 词、说法：大字、读音、意思，下面一行小的写它是什么说法、哪个词变来的。跟播放页点词出来的那张是一套摆法 */
function Meaning({ f, children }: { f: Face; children?: ReactNode }) {
  const { of } = f;
  return (
    <div className="rv-word">
      <p className="ja" lang="ja">{f.ja}</p>
      {f.read ? <p className="read" lang="ja">{f.read}</p> : null}
      {f.zh ? <p className="mean"><Zh>{f.zh}</Zh></p> : null}
      {of ? <p className="of"><b lang="ja">{of.ja}</b>{of.read ? <span lang="ja">（{of.read}）</span> : null}{of.zh ? <Zh>{of.zh}</Zh> : null}</p> : null}
      {f.why ? <p className="why"><Zh>{f.why}</Zh></p> : null}
      {children}
    </div>
  );
}
const press = (ear: Ear, p: Voice) => { if (ear.on('said')) ear.stop(); else void ear.play('said', p); };
/** 没有录音的一句，手机念，喇叭旁边写清是手机念的。手机也念不了的不出喇叭，说一声怎么办 */
const Phone = ({ p, ear, kana }: { p: Voice; ear: Ear; kana: boolean }) => (
  <div className="box rv-said">
    <div className={cx('rv-row', ear.on('said') && 'on')}>
      {ear.can(p) ? <button type="button" className="rv-horn" aria-label={common.hear(p.ja)} onClick={() => press(ear, p)}><span><Volume2 size={22} aria-hidden="true" /></span></button> : null}
      <div className="grow rv-text">{ear.can(p) ? <small>{common.sound.phone}</small> : null}<Ja p={p} kana={kana} />{p.zh ? <small className="zh"><Zh>{p.zh}</Zh></small> : null}</div>
    </div>
    {ear.can(p) ? null : <p className="rv-mute"><Zh>{common.sound.none}</Zh></p>}
  </div>
);
/** 备注：停下来不打字就存好了 */
function Memo({ id, n, text }: { id: string; /** 第几条：几处都写过的，都给 */ n: number; text: string }) {
  const [v, set] = useState(text), box = useRef<HTMLTextAreaElement>(null), save = useRef(v); save.current = v; useGrow(box, v);
  const put = () => update((l) => ((inBook(l, id)?.mine ?? '') === save.current.trim() ? l : editNote(l, id, { mine: save.current.trim() || undefined })));
  useEffect(() => { const t = setTimeout(put, 500); return () => clearTimeout(t); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => put, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div><label htmlFor={`rv-memo${n}`}>{words.memo}</label><textarea id={`rv-memo${n}`} ref={box} rows={1} maxLength={300} value={v} onChange={(e) => set(e.target.value)} /></div>;
}
