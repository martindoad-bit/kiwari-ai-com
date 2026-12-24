/** 问 AI 的弹层：点现成的问题，或者自己打字，能接着问 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, BookmarkCheck, BookmarkPlus } from 'lucide-react';
import { agree, agreed, AiError, askAbout, type About, type AiWhy } from '../ai';
import { ai, common } from '../copy';
import { addNote, dropNote, editNote, inBook } from '../engine';
import { lineNote, type NewNote } from '../notes';
import { cx } from '../steps/practice';
import { getLearn, keep, update, useLearn } from '../store';
import { Btn, Sheet, toast, Zh } from '../ui';
import { Tap } from '../ui/Tap';
import './AskSheet.css';

export interface AskSheetProps { about: About; /** 回答记在哪一条上。不给就是记这一句，带着回答 */ note?: NewNote; onClose(): void }
/** 一问一答。a、why 都没有的，是还在等 */
interface Row { q: string; /** 自己打的字 */ own?: boolean; a?: string; why?: AiWhy }

export default function AskSheet({ about, note, onClose }: AskSheetProps) {
  const { clip, line, word } = about, l = clip.lines[line], target = note ?? lineNote(clip.id, line, l);
  const [log, setLog] = useState<Row[]>([]), [text, setText] = useState(''), [want, setWant] = useState<Row | null>(null);
  const ctl = useRef<AbortController | null>(null), box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null);
  const last = log.at(-1), busy = !!last && !last.a && !last.why, presets = (word ? ai.questions.word : ai.questions.line).filter((q) => !log.some((r) => r.q === q && r.a));
  useEffect(() => () => ctl.current?.abort(), []);

  const run = ({ q, own }: Row) => {
    const past = log.filter((r) => r.a), c = new AbortController(); ctl.current = c;
    setWant(null); setText(''); setLog([...past, { q, own }]);
    const done = (r: Partial<Row>) => { if (!c.signal.aborted) setLog([...past, { q, own, ...r }]); };
    askAbout(about, q, past.slice(-5).map((r) => ({ q: r.q, a: r.a! })), c.signal).then((a) => done({ a }), (e: unknown) => done({ why: e instanceof AiError ? e.why : 'broken' }));
  };
  const send = (r: Row) => {
    if (busy || !r.q) return;
    // 手机上收起键盘，回答才有地方放
    if (matchMedia('(pointer:coarse)').matches) input.current?.blur();
    if (agreed()) run(r); else setWant(r);
  };
  /** 不等了：自己打的字还给他，好改一改再问 */
  const cancel = () => { ctl.current?.abort(); if (last?.own) setText(last.q); setLog(log.slice(0, -1)); };

  /** 最新的那一问放在最上面，回答从头看得到。键盘弹出来、收回去时也一样 */
  const toLast = () => { const b = box.current, el = b?.querySelector<HTMLElement>('[data-last]'); if (b && el) b.scrollTop = el.offsetTop - 8; };
  useLayoutEffect(toLast, [log.length, last?.a, last?.why, want]);
  useEffect(() => {
    const v = window.visualViewport, scrim = box.current?.closest<HTMLElement>('.scrim'); if (!v || !scrim) return;
    // iPhone 的键盘盖在页面上面，底部的输入框会被挡住：弹层只占键盘上面那一截
    const fit = () => { const kb = v.scale < 1.05 && innerHeight - v.height > 120; scrim.classList.toggle('kb', kb); scrim.style.top = kb ? `${v.offsetTop}px` : ''; scrim.style.height = kb ? `${v.height}px` : ''; toLast(); };
    v.addEventListener('resize', fit); v.addEventListener('scroll', fit);
    return () => { v.removeEventListener('resize', fit); v.removeEventListener('scroll', fit); };
  }, []);

  const at = word ? l.ja.indexOf(word.ja) : -1;
  return (
    <Sheet title={ai.title} onClose={onClose}>
      <div className="ask">
        <div className="ask-log" ref={box}>
          <p className="ask-of"><Tap line={l} still kana={false} onPick={() => {}} on={at >= 0 ? { s: at, e: at + word!.ja.length } : null} /></p>
          <div aria-live="polite" className="ask-turns">
            {log.map((r, i) => (
              <section key={i} data-last={r === last || undefined}>
                <p className="ask-q"><span>{r.q}</span></p>
                {r.a ? <Answer r={r} note={target} /> : r.why ? (
                  <div className="ask-bad" role="alert"><p>{ai.errors[r.why]}</p><Btn small onClick={() => run(r)}>{ai.retry}</Btn></div>
                ) : <div className="ask-wait"><span><i /><i /><i /></span><p>{ai.waiting}</p><Btn kind="text" onClick={cancel}>{ai.stop}</Btn></div>}
              </section>
            ))}
          </div>
          {want ? (
            <section className="ask-ok" data-last>
              <h3 className="h3">{ai.consent.title}</h3><p><Zh>{ai.consent.sent}</Zh></p><p><Zh>{ai.consent.notSent}</Zh></p>
              <div className="pair"><Btn onClick={() => { if (want.own) setText(want.q); setWant(null); }}>{ai.consent.no}</Btn><Btn kind="primary" onClick={() => { agree(); run(want); }}>{ai.consent.ok}</Btn></div>
            </section>
          ) : !busy && presets.length ? <div className={cx('ask-qs', !!log.length && 'more')}>{presets.map((q) => <button key={q} type="button" onClick={() => send({ q })}>{q}</button>)}</div> : null}
        </div>
        {want ? null : (
          <form className="ask-in" onSubmit={(e) => { e.preventDefault(); send({ q: text.trim(), own: true }); }}>
            <input ref={input} value={text} maxLength={200} enterKeyHint="send" autoComplete="off" aria-label={log.length ? ai.followUp : ai.placeholder} placeholder={log.length ? ai.followUp : ai.placeholder} onChange={(e) => setText(e.target.value)} />
            <button type="submit" aria-label={ai.send} disabled={!text.trim() || busy}><ArrowUp size={22} /></button>
          </form>
        )}
      </div>
    </Sheet>
  );
}

/** 回答里的日文用日文的字形：一小截里有假名，就算日文 */
const mixed = (s: string) => s.split(/([「」『』（）()，。、；：:→←\n]+)/).map((x, i) => (/[ぁ-んァ-ヶ]/.test(x) && !/[的了是在这你]/.test(x) ? <span key={i} lang="ja">{x}</span> : x));
function Answer({ r, note }: { r: Row; note: NewNote }) {
  const learn = useLearn(), mine = useRef(false), had = inBook(learn, note.id);
  // 自己打的问题跟回答一起记，不然过几天看不懂在答什么；现成的问题，回答自己说得清
  const words = r.own ? `${r.q}\n${r.a}` : r.a!, on = !!had?.why?.includes(words);
  const toggle = () => {
    const first = !learn.book.length, t = Date.now();
    update((x) => {
      const n = inBook(x, note.id);
      if (!n) { mine.current = true; return addNote(x, { ...note, why: [note.why, words].filter(Boolean).join('\n\n') }, t); }
      if (!n.why?.includes(words)) return editNote(x, n.id, { why: [n.why, words].filter(Boolean).join('\n\n') });
      const rest = n.why.replace(words, '').replace(/\n{3,}/g, '\n\n').trim();
      return mine.current && rest === (note.why ?? '') ? dropNote(x, n.id, t) : editNote(x, n.id, { why: rest || undefined });
    });
    keep();
    if (first && getLearn().book.length) toast(common.keptFirst);
  };
  return (
    <>
      <p className="ask-a">{mixed(r.a!)}</p>
      <div className="ask-foot"><Btn kind={on ? 'text' : 'soft'} small aria-pressed={on} onClick={toggle}>{on ? <BookmarkCheck size={18} /> : <BookmarkPlus size={18} />}{on ? ai.kept : ai.keep}</Btn><small>{ai.caution}</small></div>
    </>
  );
}
