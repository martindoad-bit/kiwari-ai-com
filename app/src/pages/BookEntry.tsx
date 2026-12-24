/** 学习本里点开的一条：从底部出来，能一条接一条往下翻 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, MessageCircleQuestion, Volume2 } from 'lucide-react';
import type { About } from '../ai';
import { say, useCanSay } from '../audio';
import { getClip } from '../content';
import { book, study } from '../copy';
import { dayNo, editNote, headOf, inBook } from '../engine';
import { pickId } from '../notes';
import { openFrom } from '../queue';
import { go } from '../router';
import { update, useLearn } from '../store';
import { Kbd } from '../steps/practice';
import AskSheet from '../study/AskSheet';
import WordSheet, { type WordAsk } from '../study/WordSheet';
import { picksOf } from '../study/cut';
import type { Clip, Line, Note } from '../types';
import { Btn, IconBtn, Ja, Sheet, toast, who, Words, Zh } from '../ui';
import { Tap, type Spot } from '../ui/Tap';
import { elsewhere, useClip } from '../useContent';
import { dayLabel, noteDay, readOf, sourceOf } from './book-kit';
import { HornBtn, type One } from './ca-kit';

/** 原句在那段对话里是第几句。内容改过、句子挪了位置，按写法找 */
const lineIn = (n: Note, clip: Clip | null): number => (!clip ? -1 : clip.lines[n.from.line]?.ja === n.from.ja ? n.from.line : clip.lines.findIndex((l) => l.ja === n.from.ja));
/** 记的是原句里的哪一截，点亮它 */
function spotIn(n: Note, clip: Clip, at: number): { s: number; e: number } | null {
  const l = clip.lines[at], id = n.id.slice(2), hit = (n.kind === 'word' ? l.w : l.g)?.find((x) => x[2] === id);
  if (n.kind === 'line') return null;
  if (hit) return { s: hit[0], e: hit[1] };
  const p = clip.picks?.find((x) => x.line === at && x.base === (n.base ?? n.ja)), i = l.ja.indexOf(n.ja);
  return p ? { s: p.s, e: p.s + p.ja.length } : i >= 0 ? { s: i, e: i + n.ja.length } : null;
}
/** 从常用句、题里记的，没有整段对话；没网时也读不到。问 AI 时当成只有一句的对话 */
const alone = (n: Note, scene: string): Clip => ({ id: n.from.clip, title: '', use: 'main', scene, note: null, lines: [{ speaker: '', isMe: true, ja: n.from.ja, zh: n.from.zh, kana: n.read ?? '', recording: n.from.recording }], track: { path: '', starts: [] }, lv: 2, pace: 0, noise: 0, point: '' });

interface Props {
  /** 打开时列表上从上到下的顺序，记住了、删掉了也不变，好往回翻 */
  ids: string[]; id: string; one: One;
  /** 这次打开学习本以后删掉的 */
  gone: Note[];
  onMove(id: string): void; onDrop(n: Note): void; onBack(n: Note): void;
  /** 去听那段对话之前，记下翻到哪了 */
  onLeave(): void;
  onClose(): void;
}
export default function BookEntry({ ids, id, one, gone, onMove, onDrop, onBack, onLeave, onClose }: Props) {
  const learn = useLearn(), n = inBook(learn, id) ?? gone.find((x) => x.id === id), off = !inBook(learn, id);
  const [ask, setAsk] = useState<WordAsk | null>(null), [spot, setSpot] = useState<Spot | null>(null);
  const over = useRef(false); over.current = !!ask || !!spot;
  const top = useRef<HTMLDivElement>(null), i = ids.indexOf(id), next = ids[i + 1], prev = ids[i - 1];
  const f = n && sourceOf(n.from), { clip, failed, missing } = useClip(f?.clip ? n!.from.clip : null), at = n ? lineIn(n, clip) : -1, line = at >= 0 ? clip!.lines[at] : null;
  const move = (to: string | undefined) => { if (!to) return; one.stop(); onMove(to); };

  // 换了一条，从头看；顺手把下一条的对话读好
  useLayoutEffect(() => { const box = top.current?.closest('.sheet'); if (box) box.scrollTop = 0; }, [id]);
  useEffect(() => { const x = next && inBook(learn, next); if (x && headOf(x.from.clip)) void getClip(x.from.clip).catch(() => {}); }, [next]); // eslint-disable-line react-hooks/exhaustive-deps

  const key = `bk:${id}`, hear = () => { if (n) void one.tap(key, () => ({ recording: n.from.recording, rate: learn.prefs.speed })); };
  // 电脑上：← → 翻，空格放原句。上面又开了一层、正在写备注时不管
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    const t = e.target as HTMLElement;
    if (over.current || e.metaKey || e.ctrlKey || e.altKey || t.matches('input,textarea')) return;
    if (e.key === 'ArrowRight') move(next); else if (e.key === 'ArrowLeft') move(prev); else if (e.key === ' ' && !t.matches('button,a')) { e.preventDefault(); hear(); }
  };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);

  if (!n || !f) return null;
  const today = dayNo(Date.now()), read = n.ruby ? undefined : readOf(n), isLine = n.kind === 'line';
  const know = () => {
    if (n.known) { update((l) => editNote(l, id, { known: undefined })); return; }
    update((l) => editNote(l, id, { known: Date.now() })); toast(book.knownDone); move(next);
  };
  const leave = () => {
    onLeave();
    // 「下一段」照学习本里的顺序走
    if (f.clip) openFrom([...new Set(ids.map((x) => inBook(learn, x)?.from.clip).filter((x): x is string => !!x && !!headOf(x)))], n.from.clip, at >= 0 ? at : undefined); else if (f.to) go(f.to);
  };
  /** 问的是哪一句里的哪一截 */
  const about = ((): About | null => {
    const c = clip && at >= 0 ? clip : f.clip && !clip && !failed && !missing ? null : alone(n, f.unit), i = Math.max(0, at); if (!c) return null;
    const s = isLine ? null : spotIn(n, c, i);
    return { clip: c, line: i, ...(isLine ? {} : { word: { ja: s ? c.lines[i].ja.slice(s.s, s.e) : n.ja, base: n.base ?? n.ja, zh: n.zh } }) };
  })();
  /** 第一截是记的时候就有的一两句；后面的（问 AI 记下的回答）长，放在原句下面 */
  const [first = '', ...rest] = (n.why ?? '').split('\n\n'), brief = first.length <= 80 ? first : '', more = [...(brief ? [] : [first]), ...rest].filter(Boolean);
  const said = (l: Line | null) => (l ? <Tap line={l} kana marks={picksOf(clip!).filter((p) => p.line === at && (p.g || !p.w)).map((p): [number, number, string] => [p.s, p.s + p.ja.length, pickId(p)])} on={spotIn(n, clip!, at)} onPick={setSpot} /> : <Ja p={{ ja: n.from.ja, ruby: n.from.ruby ?? (isLine ? n.ruby : undefined), kana: isLine ? n.read : undefined }} kana />);

  return (
    <>
      <Sheet title={book.tabs[n.kind]} onClose={() => { if (!over.current) onClose(); }}>
        <div className="bk-entry" ref={top}>
          {off ? (
            <div className="bk-gone" role="status"><p lang="ja">{n.ja}</p><p>{book.detail.removed}</p><Btn small onClick={() => onBack(n)}>{book.putBack}</Btn></div>
          ) : (
            <>
              <section className="bk-top" aria-live="polite">
                {isLine ? null : <div className="bk-word"><Ja p={{ ja: n.ja, ruby: n.ruby }} kana />{n.base ? <span className="bk-read" lang="ja">{n.base}</span> : null}{read ? <span className="bk-read" lang="ja">{read}</span> : null}{n.kind === 'word' ? <HearWord text={n.read ?? n.ja} /> : null}</div>}
                {isLine ? <From n={n} one={one} k={key} hear={hear} line={line} said={said(line)} /> : <p className="bk-mean"><Zh>{n.zh}</Zh></p>}
                {brief ? <p className="bk-why"><Zh>{brief}</Zh></p> : null}
              </section>
              {isLine && !f.name ? null : <section className="bk-from">
                {isLine ? null : <From n={n} one={one} k={key} hear={hear} line={line} said={said(line)} />}
                {f.clip && !failed && !missing ? <p className={clip ? 'bk-scene' : 'bk-scene wait'}>{clip ? <Zh>{clip.scene}</Zh> : null}</p> : null}
                {f.name ? <button type="button" className="bk-go" aria-label={f.clip ? `${book.detail.openClip}：${f.name}` : f.name} onClick={leave}><span><Zh>{f.name}</Zh></span><b>{f.clip ? book.detail.openClip : null}<ChevronRight size={18} aria-hidden="true" /></b></button> : null}
              </section>}
              <div className="bk-asks">
                <Btn kind="soft" small disabled={!about} onClick={() => { one.stop(); setAsk(about && { about, note: n }); }}><MessageCircleQuestion size={18} />{book.detail.ask}</Btn>
                <p>{book.noted(noteDay(n.at, today))}{n.again ? <b>{book.metAgain(n.again)}</b> : null}</p>
              </div>
              {more.length ? <section className="bk-more"><h3>{book.detail.usage}</h3>{more.map((x, k) => <p key={k}>{x}</p>)}</section> : null}
              <Memo key={`m${id}`} id={id} text={n.mine ?? ''} />
              {isLine ? null : <Elsewhere key={`e${id}`} n={n} one={one} onLeave={onLeave} />}
              <Btn kind="text" className="bk-drop" onClick={() => { one.stop(); onDrop(n); }}>{book.detail.remove}</Btn>
            </>
          )}
        </div>
        <footer className="bk-foot">
          <IconBtn label={book.detail.prev} disabled={!prev} onClick={() => move(prev)}><ChevronLeft /></IconBtn>
          {off ? <span /> : <Btn onClick={know}>{n.known ? book.putBack : book.known}</Btn>}
          {next ? <Btn kind="primary" onClick={() => move(next)}>{book.detail.next}<Kbd>→</Kbd></Btn> : <Btn onClick={onClose}>{book.detail.end}</Btn>}
        </footer>
      </Sheet>
      {spot && clip ? <WordSheet clip={clip} line={at} spot={spot} onClose={() => { if (!ask) setSpot(null); }} onAsk={setAsk} /> : null}
      {ask ? <AskSheet {...ask} onClose={() => setAsk(null)} /> : null}
    </>
  );
}

/** 手机自带的声音念这个词。没有日语声音就不出 */
function HearWord({ text }: { text: string }) {
  return useCanSay() ? <IconBtn label={study.card.hearWord} onClick={() => say(text)}><Volume2 size={22} /></IconBtn> : null;
}
/** 原句：谁说的，日文、中文，喇叭；听不清能放慢 */
function From({ n, one, k, hear, line, said }: { n: Note; one: One; k: string; hear: () => void; line: Line | null; said: ReactNode }) {
  const speed = useLearn().prefs.speed, slow = `${k}:slow`;
  return (
    <div className="bk-line">
      <div className="ca-grow">{line ? <small className="bk-who">{who(line)}</small> : null}<div className="bk-said">{said}</div><p className="bk-szh"><Zh>{n.from.zh}</Zh></p></div>
      {n.from.recording ? <div className="bk-horns"><HornBtn one={one} k={k} ja={n.from.ja} onClick={hear} /><button type="button" className="bk-slow" aria-pressed={one.playing === slow} onClick={() => void one.tap(slow, () => ({ recording: n.from.recording, rate: speed * 0.7 }))}>{book.detail.slow}</button></div> : null}
    </div>
  );
}

/** 备注：停下来不打字就存，翻走、关掉也存 */
function Memo({ id, text }: { id: string; text: string }) {
  const [v, set] = useState(text), [ok, setOk] = useState(false);
  const now = useRef(text), saved = useRef(text), box = useRef<HTMLTextAreaElement>(null);
  const save = () => { const s = now.current.trim(); if (s === saved.current) return false; saved.current = s; update((l) => editNote(l, id, { mine: s || undefined })); return true; };
  const last = useRef(save); last.current = save;
  useEffect(() => { if (v.trim() === saved.current) return; const t = setTimeout(() => { if (last.current()) setOk(true); }, 600); return () => clearTimeout(t); }, [v]);
  useEffect(() => () => { last.current(); }, []);
  // 写几行就多高
  useLayoutEffect(() => { const b = box.current; if (b) { b.style.height = 'auto'; b.style.height = `${b.scrollHeight + 2}px`; } }, [v]);
  return (
    <section className="bk-memo">
      <h3><label htmlFor="bk-memo">{book.detail.memo}</label><span role="status">{ok ? book.detail.memoSaved : null}</span></h3>
      <textarea id="bk-memo" ref={box} rows={1} value={v} placeholder={book.detail.memoPlaceholder} onChange={(e) => { now.current = e.target.value; set(e.target.value); setOk(false); }} onBlur={() => { if (save()) setOk(true); }} />
    </section>
  );
}

/** 别的对话里也有：记过以后又听到的先列，写着哪天听的。翻得快时不读，读不到就不出 */
function Elsewhere({ n, one, onLeave }: { n: Note; one: One; onLeave: () => void }) {
  const learn = useLearn(), [xs, set] = useState<{ clip: Clip; line: number }[]>([]), today = dayNo(Date.now());
  const after = (c: string) => { const s = learn.clips[c]; return s?.heard && s.at > n.at ? s.at : 0; };
  useEffect(() => { let on = true; const t = setTimeout(() => { elsewhere(n.id, n.from.clip, (c) => after(c) > 0).then((x) => { if (on) set(x); }, () => {}); }, 250); return () => { on = false; clearTimeout(t); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!xs.length) return null;
  return (
    <section className="bk-else">
      <h3>{book.detail.elsewhere}</h3>
      {xs.map(({ clip, line }) => {
        const l = clip.lines[line], k = `bk:${n.id}:${clip.id}/${line}`, at = after(clip.id);
        return (
          <div key={k} className="bk-line">
            <div className="ca-grow">
              <Words p={l} kana zh />
              <button type="button" className="bk-at" aria-label={`${book.detail.openClip}：${clip.title}`} onClick={() => { onLeave(); openFrom(xs.map((x) => x.clip.id), clip.id, line); }}><span>{clip.title}</span>{at ? <b>{book.detail.heardOn(dayLabel(dayNo(at), today))}</b> : null}<ChevronRight size={16} aria-hidden="true" /></button>
            </div>
            <HornBtn one={one} k={k} ja={l.ja} onClick={() => void one.tap(k, () => ({ recording: l.recording, rate: learn.prefs.speed }))} />
          </div>
        );
      })}
    </section>
  );
}
