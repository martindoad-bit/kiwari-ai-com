/** 复习页里点开的一条。日文还没有的，直接是补日文的那张；别的：日文、中文、读音、怎么答、原来那段对话、备注；不用再问、拿掉收藏。自己加的：没有录音就手机念，能录下来跟它对着听 */
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Mic, Volume2 } from 'lucide-react';
import { rateNow } from '../audio';
import { useAboveKeys, useGrow } from '../ai/parts';
import { common, review as words } from '../copy';
import { addNote, dropNote, editNote, headOf, inBook, toggleLater } from '../engine';
import { playClip } from '../play/open';
import { mute } from '../review';
import { byAi } from '../review/anki';
import { Meaning, toName } from '../review/Card';
import { plainFace } from '../review/face';
import { idOf, noteOf, topicOf, undo } from '../review/cards';
import { show, type Shown, type Voice } from '../review/show';
import { go } from '../router';
import { Row, useRows, Yes } from '../steps/Bits';
import { useEar, type Ear } from '../steps/ear';
import { getLearn, update, useLearn } from '../store';
import type { Card, Learn, Note } from '../types';
import { Btn, IconBtn, Ja, Sheet, Zh } from '../ui';
import { lazySheet } from '../ui/lazy';
import { nameAt } from '../world';
import { cx } from './ca-kit';
import { work } from './packs';
import ReviewAdd from './ReviewAdd';
import { isBare } from './ReviewOwn';

const Record = lazySheet(work, 'Record');

/** 当成一次都没见过来做：给的是原来那句，不是换过的说法。line：他没过的是哪一句，就给那一句 */
const plainly = (l: Learn, key: string, line?: string): Learn => ({ ...l, blooms: {}, cards: l.cards[key] ? { [key]: { ...l.cards[key], step: 0, tried: line ? [{ day: 0, ok: false, how: 'self', kind: 'hear', at: line, pace: 'normal' }] : [], from: key[0] === 'q' ? 'lost' : 'keep' } } : {} });

interface Props { id: string; line?: string; onClose(): void; /** 改完换了一条：打开那一条 */ onOpen(key: string): void }
export default function ReviewItem(p: Props) {
  // 开的时候看一次：取消收藏了，还能放回来
  const [bare] = useState(() => { const n = noteOf(getLearn(), p.id); return n && isBare(n) ? n : null; }); return bare ? <ReviewAdd note={bare} onClose={p.onClose} onOpen={p.onOpen} /> : <One {...p} />;
}
function One({ id: key, line, onClose, onOpen }: Props) {
  const learn = useLearn(), [x, setX] = useState<Shown | null>(null), [edit, setEdit] = useState(false), [rec, setRec] = useState(false), ear = useEar(), rows = useRows(ear), box = useRef<HTMLDivElement>(null);
  /** 拿掉了的，记着原来什么样：再点一下原样放回来 */
  const [gone, setGone] = useState<{ note?: Note; later?: number; card?: Card } | null>(null);
  useAboveKeys(box, '.scrim');
  const clip = key[0] === 'c' ? idOf(key) : null, n = noteOf(learn, key) ?? gone?.note, card = learn.cards[key];
  useEffect(() => { let on = true; show(key, {}, plainly(learn, key, line)).then((y) => on && setX(y), () => {}); return () => { on = false; }; }, [key, n?.ja]); // eslint-disable-line react-hooks/exhaustive-deps
  const said = x && 'said' in x ? x.said : null, reply = x?.how === 'ear' || x?.how === 'pick' ? x.reply : undefined, word = n && n.kind !== 'line' ? n : null, alone: Voice | null = word && x?.how === 'word' && !said ? { ja: word.ja, zh: '', kana: word.read ?? word.ja, recording: '' } : null, title = x?.scene != null ? nameAt(x.scene, x.unit) : words.mine;
  const [first = '', ...answers] = (n?.why ?? '').split('\n\n'), topic = topicOf(learn, key), ask = /-Q\d+$/.test(topic) ? topic : null, to = x?.to ?? (clip ? { clip, line: 0 } : null);
  const drop = () => {
    if (gone) { const now = Date.now(); update((l) => { const m = gone.note ? { ...addNote(l, gone.note, now) } : toggleLater(l, clip!, now); const k = gone.note ? editNote(m, gone.note.id, gone.note) : m; return gone.card ? undo(k, { [key]: gone.card }) : k; }); setGone(null); return; }
    setGone({ note: n, card }); update((l) => (clip ? (l.clips[clip]?.later ? toggleLater(l, clip, Date.now()) : l) : n ? dropNote(l, n.id, Date.now()) : l));
  };
  const kept = clip ? !!learn.clips[clip]?.later : !!n && !!inBook(learn, n.id), mine = !!n || !!clip;
  return (
    <>
      <Sheet title={title} onClose={onClose}>
        <div className="rv-item" ref={box}>
          {clip ? <p className="h2"><Zh>{headOf(clip)?.s ?? headOf(clip)?.title ?? ''}</Zh></p> : null}
          {word ? <Meaning f={x?.how === 'word' ? { ...x.face, why: first || undefined } : plainFace(word)}>{alone && ear.can(alone) ? <IconBtn label={common.hear(alone.ja)} aria-pressed={ear.on('said')} onClick={() => press(ear, alone)}><Volume2 size={22} /></IconBtn> : null}</Meaning> : null}
          {said && !said.recording ? <Phone p={said} ear={ear} kana={learn.prefs.kana} /> : said ? <div className="box"><Row k="said" p={said} ear={ear} rows={rows} me={x!.how === 'say'} sub={x && 'yes' in x && x.yes ? <Yes means={x.yes} /> : null} />{reply ? <Row k="reply" p={reply} ear={ear} rows={rows} me /> : null}</div> : null}
          {!said || !n?.own ? null : rec ? <Record line={{ ...said, speaker: '', isMe: true }} no={0} rate={rateNow()} onClose={() => setRec(false)} /> : <button type="button" className="rg-link" onClick={() => { ear.stop(); setRec(true); }}><Mic size={18} aria-hidden="true" />{words.compare}</button>}
          {n?.where ? <p className="rv-from"><b>{words.where}</b><Zh>{n.where}</Zh></p> : null}
          {n && byAi(n) ? <p className="muted small">{words.byAi}</p> : null}
          {[...(word || !first ? [] : [first]), ...answers].map((a, i) => <p key={i} className="rv-ask">{i || word ? <i>{common.names.wen}</i> : null}{a}</p>)}
          {to || ask ? <div className="box">
            {to ? <button type="button" className="li" onClick={() => (typeof to === 'string' ? go(to) : playClip(to.clip, to.line))}><b className="grow">{x ? toName(x) : words.toClip}</b><ChevronRight size={20} aria-hidden="true" /></button> : null}
            {ask ? <button type="button" className="li" onClick={() => go(`/ask/${ask}`)}><b className="grow">{common.names.other}</b><ChevronRight size={20} aria-hidden="true" /></button> : null}
          </div> : null}
          {n && kept ? <Memo key={n.id} id={n.id} text={n.mine ?? ''} /> : null}
          <div className="rv-pair">
            {card && kept !== false || (card && !mine) ? <Btn aria-pressed={!!card.off} onClick={() => update((l) => mute(l, key, Date.now(), !card.off))}>{card.off ? words.askAgain : words.noMore}</Btn> : null}
            {mine ? <Btn onClick={drop}>{kept ? words.drop : words.keepAgain}</Btn> : null}
            {n?.own && kept ? <Btn onClick={() => setEdit(true)}>{words.edit}</Btn> : null}
          </div>
        </div>
      </Sheet>
      {edit && n ? <ReviewAdd note={n} onClose={() => setEdit(false)} onOpen={onOpen} /> : null}
    </>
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
