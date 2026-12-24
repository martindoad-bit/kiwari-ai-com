/** 问文桑：点现成的问题，或者自己打字，能接着问。问过的留在这台设备上，下次点同一句还在 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, BookmarkCheck, BookmarkPlus } from 'lucide-react';
import { agreed, askAbout, whyOf, type About, type AiError, type AskKind, type Preset } from '../ai';
import { asked, ROWS, type Row } from '../ai/box';
import { bare, flat } from '../ai/ja';
import { clipIdea, freeIdea } from '../ai/note';
import { Badge, Consent, graveAt, Line, Oops, Prose, Rec, Say, Signed, useAboveKeys, useHush, Waiting, WenFace } from '../ai/parts';
import { rateOf } from '../audio';
import { ai, common } from '../copy';
import { addNote, dropNote, editNote, inBook } from '../engine';
import { lineNote, ownNote, type NewNote } from '../notes';
import { deck } from '../play/deck';
import { cx } from '../steps/practice';
import { getLearn, keep, update, useLearn } from '../store';
import { Btn, IconBtn, Sheet, toast, who, Zh } from '../ui';
import { Keep } from '../ui/Keep';
import { Tap } from '../ui/Tap';
import './AskSheet.css';

export interface AskSheetProps { /** 从对话里点的：clip、line，加上点的那个词；直接问一句日文：只要 text */ about: About; /** 回答记在哪一条上。不给就是记这一句，带着回答 */ note?: NewNote; /** 打开就问这一个现成的问题。问过的不再问，翻到那一条 */ preset?: Preset; onClose(): void }

const SETS: Record<AskKind, Preset[]> = {
  line: ['open', 'why', 'casual', 'others'], mine: ['natural', 'polite', 'plain', 'open'],
  word: ['use', 'cn', 'near', 'form'], say: ['tone', 'join', 'who', 'else'], text: ['mean', 'open', 'when', 'reply'],
};
function kindOf({ clip, line = 0, word }: About, note?: NewNote): AskKind {
  if (word) return note?.kind === 'say' || (!note && /[〜~]/.test(word.base ?? '')) ? 'say' : 'word';
  return clip ? (clip.lines[line]?.isMe ? 'mine' : 'line') : 'text';
}
/** 一样的一句、一样的词，是同一处。编号里带「~」的是跟文桑聊天里的一句，不是真的有这段对话 */
const keyOf = ({ clip, line = 0, text, word }: About) => (clip ? `${clip.id}/${line}${word ? `/${word.ja}` : ''}` : `t/${flat(text ?? '')}`);
interface Pending { q: string; own?: true; preset?: Preset; /** 没有：还在等 */ e?: AiError }

export default function AskSheet({ about, note, preset, onClose }: AskSheetProps) {
  const { clip, word } = about, l = clip?.lines[about.line ?? 0], key = keyOf(about), kind = kindOf(about, note), { speed } = useLearn().prefs, grave = graveAt(clip?.id);
  const [rows, setRows] = useState<Row[]>(() => asked.get(key)?.v.rows ?? []), [now, setNow] = useState<Pending | null>(null), [want, setWant] = useState<Pending | null>(null), [text, setText] = useState('');
  const ctl = useRef<AbortController | null>(null), box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const busy = !!now && !now.e;
  useHush();
  useEffect(() => { deck.pause(); return () => ctl.current?.abort(); }, []);

  const label = (p: Preset) => (p === 'others' ? ai.presets.others(l ? who(l).replace(/ ?[A-Z]$/, '') : '') : ai.presets[p]);
  // 原形跟句子里一样的词，没有「怎么变成这样的」
  const presets = SETS[kind].filter((p) => (p !== 'form' || (!!word?.base && word.base !== word.ja)) && !rows.some((r) => r.q === label(p)) && now?.preset !== p);
  const save = (xs: Row[]) => { setRows(xs); if (xs.length) asked.put(key, { rows: xs }); else asked.drop(key); };
  const run = (p: Pending) => {
    const c = new AbortController(); ctl.current = c;
    setWant(null); setText(''); setNow({ ...p, e: undefined });
    askAbout(about, p.q, rows.slice(-4), p.preset, c.signal).then(
      (a) => { if (c.signal.aborted) return; save([...rows, { q: p.q, ...(p.own ? { own: true as const } : {}), a }].slice(-ROWS)); setNow(null); },
      (e: unknown) => { if (!c.signal.aborted) setNow({ ...p, e: whyOf(e) }); });
  };
  const send = (p: Pending) => {
    if (busy || !p.q) return;
    // 手机上收起键盘，回答才有地方放
    if (matchMedia('(pointer:coarse)').matches) input.current?.blur();
    if (agreed()) run(p); else setWant(p);
  };
  const start = useRef(() => {}); start.current = () => {
    if (!preset) return;
    const q = label(preset), i = rows.findIndex((r) => r.q === q), b = box.current, el = b?.querySelectorAll<HTMLElement>('.ask-turns section')[i];
    if (i < 0) send({ q, preset }); else if (b && el) b.scrollTop = el.offsetTop - 8;
  };
  // 等一下再问：开发时 React 会假装关一次，那一次的会被取消
  useEffect(() => { const t = setTimeout(() => start.current(), 0); return () => clearTimeout(t); }, []);
  /** 不等了：自己打的字还给他，好改一改再问 */
  const cancel = () => { ctl.current?.abort(); if (now?.own) setText(now.q); setNow(null); };

  /** 最新的那一问放在最上面，回答从头看得到。键盘弹出来、收回去时也一样 */
  const toLast = () => { const b = box.current, el = b?.querySelector<HTMLElement>('[data-last]'); if (b && el) b.scrollTop = el.offsetTop - 8; };
  useLayoutEffect(toLast, [rows.length, now, want]);
  useAboveKeys(box, '.scrim', toLast);

  const at = word && l ? l.ja.indexOf(word.ja) : -1, target = (r: Row): NewNote => note ?? (clip && l ? lineNote(clip.id, about.line ?? 0, l) : ownNote(`s:${about.text}`, { kind: 'line', ja: about.text ?? '', zh: r.a.zh ?? rows.find((x) => x.a.zh)?.a.zh ?? '', ai: true }));
  return (
    <Sheet title={ai.title} onClose={onClose}>
      <div className="ask">
        <p className="ask-head"><WenFace grave={grave} bare /><b>{ai.name}</b><Badge /></p>
        <div className="ask-log" ref={box}>
          <div className="ask-of">
            {l ? (l.recording ? <Rec recording={l.recording} ja={l.ja} rate={clip!.track ? rateOf(clip!, l.isMe, speed) : speed} /> : <Say j={{ ja: l.ja }} />) : <Say j={{ ja: about.text ?? '' }} />}
            <div>{l && who(l) ? <small>{who(l)}</small> : null}{l ? <Tap line={l} still kana={false} onPick={() => {}} on={at >= 0 ? { s: at, e: at + word!.ja.length } : null} /> : <span lang="ja">{about.text}</span>}</div>
          </div>
          <div className="ask-turns" aria-live="polite">
            {rows.map((r, i) => <section key={i} data-last={(!now && !want && i === rows.length - 1) || undefined}><p className="ask-q"><span>{r.q}</span></p><Answered r={r} about={about} rows={rows} note={target(r)} /></section>)}
            {now ? <section data-last><p className="ask-q"><span>{now.q}</span></p>{now.e ? <Oops e={now.e} onRetry={() => run(now)} /> : <Waiting onStop={cancel} />}</section> : null}
          </div>
          {want ? <div className="ask-want" data-last><Consent onOk={() => run(want)} onNo={() => { if (want.own) setText(want.q); setWant(null); }} /></div>
            : busy ? null : <>
              {presets.length ? <div className={cx('ask-qs', !!(rows.length || now) && 'more')} role="group" aria-label={ai.presetsLabel}>{presets.map((p) => <button key={p} type="button" onClick={() => send({ q: label(p), preset: p })}>{label(p)}</button>)}</div> : null}
              {rows.length ? <Btn kind="text" className="ask-wipe" onClick={() => { save([]); setNow(null); }}>{ai.wipe}</Btn> : null}
            </>}
        </div>
        {want ? null : (
          <form className="ask-in" onSubmit={(e) => { e.preventDefault(); send({ q: text.trim(), own: true }); }}>
            <label htmlFor="ask-box">{rows.length ? ai.followUp : ai.label}</label>
            <div><input id="ask-box" ref={input} value={text} maxLength={200} enterKeyHint="send" autoComplete="off" onChange={(e) => setText(e.target.value)} /><IconBtn type="submit" label={ai.send} disabled={!text.trim() || busy}><ArrowUp size={22} /></IconBtn></div>
          </form>
        )}
      </div>
    </Sheet>
  );
}

/** 记进手帐的样子：连着问题一起，不然过几天看不懂在答什么；读音的记号去掉 */
const wordsOf = ({ q, a }: Row) => [q, bare(a.text), ...a.egs.map((e) => `${e.ja}${e.zh ? `　${e.zh}` : ''}`)].join('\n').replace(/\n{2,}/g, '\n');
function Answered({ r, about, rows, note }: { r: Row; about: About; rows: Row[]; note: NewNote }) {
  const learn = useLearn(), mine = useRef(false), had = inBook(learn, note.id), words = wordsOf(r), on = !!had?.why?.includes(words);
  const toggle = () => {
    const first = !learn.book.length, t = Date.now();
    update((x) => {
      const n = inBook(x, note.id);
      if (!n) { mine.current = true; return addNote(x, { ...note, ai: true, why: [note.why, words].filter(Boolean).join('\n\n') }, t); }
      if (!n.why?.includes(words)) return editNote(x, n.id, { ai: true, why: [n.why, words].filter(Boolean).join('\n\n') });
      const rest = n.why.replace(words, '').replace(/\n{3,}/g, '\n\n').trim();
      if (mine.current && rest === (note.why ?? '') && !n.mine) return dropNote(x, n.id, t);
      return editNote(x, n.id, { why: rest || undefined, ai: note.ai || rows.some((o) => o !== r && rest.includes(wordsOf(o))) || undefined });
    });
    keep();
    if (first && getLearn().book.length) toast(common.keptFirst);
  };
  return (
    <div className="ask-a">
      {r.a.zh && !about.clip ? <p className="ask-whole"><small>{ai.whole}</small><Zh>{r.a.zh}</Zh></p> : null}
      <Prose text={r.a.text} />
      {r.a.egs.length ? <ul className="ask-egs" aria-label={ai.examples}>{r.a.egs.map((e) => <li key={e.ja}><Line j={e} zh={e.zh} /><Keep kind="text" note={about.clip && about.clip.lines.length > 1 && !about.clip.id.includes('~') ? clipIdea(about.clip, { j: e, zh: e.zh }) : freeIdea({ j: e, zh: e.zh })} /></li>)}</ul> : null}
      <div className="ask-foot"><Btn kind={on ? 'text' : 'soft'} small aria-pressed={on} onClick={toggle}>{on ? <BookmarkCheck size={18} /> : <BookmarkPlus size={18} />}{on ? ai.kept : ai.keep}</Btn><Signed /></div>
    </div>
  );
}
