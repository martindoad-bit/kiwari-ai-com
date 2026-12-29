/** 复习页里点开的一条：听、去原来那段对话、备注、拿掉。日文还没有的，直接是补日文的那张。自己加的：没有录音就手机念，能录下来跟它对着听 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, Mic, Volume2 } from 'lucide-react';
import { rateNow } from '../audio';
import { useAboveKeys, useGrow } from '../ai/parts';
import { common, review as words } from '../copy';
import { addNote, dropNote, editNote, headOf, inBook, isLong, sceneNoOf, toggleLater } from '../engine';
import { homeOf } from '../play/list';
import { playClip } from '../play/open';
import { backOf, today } from '../quiz';
import { mute } from '../review';
import { byAi } from '../review/anki';
import { plainFace, type Face } from '../review/face';
import { idOf, noteOf, spotOf, topicOf, undo } from '../review/cards';
import { unitIn } from '../review/group';
import { voiceAt, type Voice } from '../review/show';
import { go } from '../router';
import { Row, useRows } from '../steps/Bits';
import { useEar, type Ear } from '../steps/ear';
import { getLearn, update, useLearn, useMem } from '../store';
import type { Card, Note } from '../types';
import { Btn, IconBtn, Ja, Sheet, Zh } from '../ui';
import { lazySheet } from '../ui/lazy';
import { nameAt, placeAt } from '../world';
import { placeOf } from './ca-search';
import { cx } from './ca-kit';
import { work } from './packs';
import ReviewAdd from './ReviewAdd';
import { memId } from './ReviewList';
import { isBare } from './ReviewOwn';

const Record = lazySheet(work, 'Record');

interface Props { id: string; /** 没收藏过的：是哪一句 */ line?: string; /** 在 kiwari.mem 里是哪一条：单子上知道的就给（一字不差的几处，日子记在一处） */ mem?: string | null; onClose(): void; /** 改完换了一条：打开那一条 */ onOpen(key: string): void }
export default function ReviewItem(p: Props) {
  // 开的时候看一次：取消收藏了，还能放回来
  const [bare] = useState(() => { const n = noteOf(getLearn(), p.id); return n && isBare(n) ? n : null; }); return bare ? <ReviewAdd note={bare} onClose={p.onClose} onOpen={p.onOpen} /> : <One {...p} />;
}
/** 收藏的那一条自己带着字和录音。词、说法给的是它在的那句：整句的中文，读音没有记 */
const voiceOf = (n: Note): Voice => (n.from.recording ? { ja: n.from.ja, ...(n.kind === 'line' ? { zh: n.zh || n.from.zh, kana: n.read ?? n.from.ja } : { zh: n.from.zh, kana: n.from.ja }), ...(n.from.ruby ? { ruby: n.from.ruby } : {}), recording: n.from.recording } : { ja: n.ja, zh: n.zh, kana: n.read ?? n.ja, ...(n.ruby ? { ruby: n.ruby } : {}), recording: '' });
/** 去原来那段对话：就是对话里的一句，去那一句；是一问的几种说法里的，去他没听懂的那一段；都没有的，去写着它的那一页 */
function goalOf(at: string | null, src: string | undefined): { name: string; go(): void } | null {
  for (const x of [at, src]) { const s = x ? spotOf(`m:${x}`) : null; if (s && headOf(s.clip)) return { name: words.toClip, go: () => playClip(s.clip, s.line) }; }
  const s = at ? spotOf(`m:${at}`) : null, to = s?.clip ? placeOf([s.clip, s.line]) : null; return to?.kind === 'say' ? { name: words.toSay, go: () => go(to.to) } : null;
}
function One({ id: key, line, mem: known, onClose, onOpen }: Props) {
  const learn = useLearn(), mem = useMem(), [far, setFar] = useState<Voice | null>(null), [edit, setEdit] = useState(false), [rec, setRec] = useState(false), ear = useEar(), rows = useRows(ear), box = useRef<HTMLDivElement>(null);
  /** 拿掉了的，记着原来什么样：再点一下原样放回来 */
  const [gone, setGone] = useState<{ note?: Note; card?: Card } | null>(null);
  useAboveKeys(box, '.scrim');
  const clip = key[0] === 'c' ? idOf(key) : null, n = noteOf(learn, key) ?? gone?.note, card = learn.cards[key], word = n && n.kind !== 'line' ? n : null;
  useEffect(() => { if (!line) return; let on = true; voiceAt(line).then((x) => { if (on && x) setFar(x.p); }, () => {}); return () => { on = false; }; }, [line]);
  const at = line ?? (n?.from.clip ? `${n.from.clip}/${n.from.line}` : null), to = clip ? { name: words.toClip, go: () => playClip(clip, 0) } : goalOf(at, card?.src);
  /** 句子放它自己；词放它在的那句，没有的念它 */
  const said = line ? far : n && !(word && !n.from.recording) ? voiceOf(n) : null, alone: Voice | null = word && !said ? { ja: word.ja, zh: '', kana: word.read ?? word.ja, recording: '' } : null;
  // 长对话连着办几件，只写地方；自己加的没有地方，写手动添加
  const spot = line ? spotOf(`m:${line}`).clip : '', home = clip ? null : headOf(spot) ? homeOf(spot) : unitIn(learn, key), title = clip && isLong(clip) ? placeAt(clip) : home || clip ? nameAt(sceneNoOf(home ?? clip!), home ?? homeOf(clip!)) : n?.place !== undefined ? nameAt(n.place) : words.mine;
  const [first = '', ...answers] = (n?.why ?? '').split('\n\n'), topic = topicOf(learn, key), /** 是哪一问的，他答的那句也算：那一页写着对方怎么问、还能怎么答 */ ask = /-Q\d+$/.test(topic) ? topic : /^(.+-Q\d+)\/r\//.exec(at ?? '')?.[1];
  const m = known === undefined ? memId(learn, { key, line }) : known, due = m && !card?.off ? mem.items[m]?.due : undefined, days = due === undefined ? 0 : due - today();
  const drop = () => {
    if (gone) { const now = Date.now(); update((l) => { const x = gone.note ? { ...addNote(l, gone.note, now) } : toggleLater(l, clip!, now), k = gone.note ? editNote(x, gone.note.id, gone.note) : x; return gone.card ? undo(k, { [key]: gone.card }) : k; }); setGone(null); return; }
    setGone({ note: n, card }); update((l) => (clip ? (l.clips[clip]?.later ? toggleLater(l, clip, Date.now()) : l) : n ? dropNote(l, n.id, Date.now()) : l));
  };
  const kept = clip ? !!learn.clips[clip]?.later : !!n && !!inBook(learn, n.id), mine = !!n || !!clip;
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
          {[...(word || !first ? [] : [first]), ...answers].map((a, i) => <p key={i} className="rv-ask">{i || word ? <i>{common.names.wen}</i> : null}{a}</p>)}
          {to || ask ? <div className="box">
            {to ? <button type="button" className="li" onClick={to.go}><b className="grow">{to.name}</b><ChevronRight size={20} aria-hidden="true" /></button> : null}
            {ask ? <button type="button" className="li" onClick={() => go(`/ask/${ask}`)}><b className="grow">{common.names.other}</b><ChevronRight size={20} aria-hidden="true" /></button> : null}
          </div> : null}
          {n && kept ? <Memo key={n.id} id={n.id} text={n.mine ?? ''} /> : null}
          <div className="rv-pair">
            {/* 词、说法、对话不来复习，没有「不再复习」 */}
            {card && m && (kept || !mine) ? <Btn aria-pressed={!!card.off} onClick={() => update((l) => mute(l, key, Date.now(), !card.off))}>{card.off ? words.askAgain : words.noMore}</Btn> : null}
            {mine ? <Btn onClick={drop}>{kept ? words.drop : words.keepAgain}</Btn> : null}
            {n?.own && kept ? <Btn onClick={() => setEdit(true)}>{words.edit}</Btn> : null}
          </div>
        </div>
      </Sheet>
      {edit && n ? <ReviewAdd note={n} onClose={() => setEdit(false)} onOpen={onOpen} /> : null}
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
function Memo({ id, text }: { id: string; text: string }) {
  const [v, set] = useState(text), box = useRef<HTMLTextAreaElement>(null), save = useRef(v); save.current = v; useGrow(box, v);
  const put = () => update((l) => ((inBook(l, id)?.mine ?? '') === save.current.trim() ? l : editNote(l, id, { mine: save.current.trim() || undefined })));
  useEffect(() => { const t = setTimeout(put, 500); return () => clearTimeout(t); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => put, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div><label htmlFor="rv-memo">{words.memo}</label><textarea id="rv-memo" ref={box} rows={1} maxLength={300} value={v} onChange={(e) => set(e.target.value)} /></div>;
}
