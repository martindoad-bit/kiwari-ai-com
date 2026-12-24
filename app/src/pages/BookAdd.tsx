/** 加一条、改一条：外面听来的写进手帐。先查词典和对话，查不到的让文桑填；填好了都能改，存的是他看到的 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { agreed, whyOf, type AiError } from '../ai';
import { Badge, Consent, Oops, useAboveKeys, useGrow, Waiting } from '../ai/parts';
import { getClip, getSays, getSearchRows, getWords, SCENES } from '../content';
import { book } from '../copy';
import { addNote, editNote } from '../engine';
import { Seg } from '../play/FineSheet';
import { ownNote } from '../notes';
import { getLearn, keep, update, useLearn } from '../store';
import type { Note } from '../types';
import { Btn, Sheet, toast, Zh } from '../ui';
import { askFill, guess, lineLike, lookUp, type Hit } from './book-fill';
import { signFor } from './book-kit';
import { HornBtn, useOne } from './ca-kit';
import { plain } from './ca-search';

const KINDS: Note['kind'][] = ['word', 'say', 'line'];
type Text = 'ja' | 'where' | 'zh' | 'read' | 'why';
type Form = Record<Text, string>;
const words = book.add;

export default function BookAdd({ ja = '', place, note, onClose, onOpen }: { /** 从「没找到」带过来的字 */ ja?: string; /** 正看着哪个地方的，先归到那里 */ place?: number; /** 改哪一条 */ note?: Note; onClose(): void; onOpen(id: string): void }) {
  const learn = useLearn(), one = useOne(), top = useRef<HTMLFormElement>(null), busy = useRef<AbortController | null>(null);
  /** 后面接着的是问文桑记下的回答，这里不改，存的时候接回去 */
  const [first = '', ...answers] = (note?.why ?? '').split('\n\n');
  const [f, set] = useState<Form>({ ja: note?.ja ?? ja, where: note?.where ?? '', zh: note?.zh ?? '', read: note?.read ?? '', why: first }), [kind, setKind] = useState<Note['kind'] | null>(note?.kind ?? null);
  /** 归到哪个地方。没有就是外面听来的 */
  const [spot, setSpot] = useState<number | undefined>(note ? note.place : place);
  /** 这一次 AI 写了哪几格、写的是什么。改过的就不算它写的了 */
  const [byAi, setByAi] = useState<Partial<Form>>({});
  /** 对话里一模一样的那句的录音，借来放 */
  const [rec, setRec] = useState<Note['from'] | null>(note?.from.recording ? note.from : null);
  /** 标了读音的写法。日文、读音没再改过才用得上 */
  const [ruby, setRuby] = useState<{ ja: string; read: string; ruby: string } | null>(note?.ruby && note.read ? { ja: note.ja, read: note.read, ruby: note.ruby } : null);
  const [st, setSt] = useState<'idle' | 'busy' | 'want' | 'filled' | 'full' | AiError>('idle'), [maybe, setMaybe] = useState('');
  const text = f.ja.trim(), type = kind ?? guess(text), hits = useHits(text), more = !!(f.read || f.why || note || st === 'filled');
  const put = (x: Partial<Form>) => set((o) => ({ ...o, ...x }));
  const have = useMemo(() => { const s = plain(text); return s ? learn.book.find((n) => n.id !== note?.id && (plain(n.ja) === s || plain(n.base ?? '') === s)) : undefined; }, [learn.book, text, note?.id]);
  useEffect(() => () => busy.current?.abort(), []);
  useAboveKeys(top, '.scrim');
  // 点进来就是要写的
  useEffect(() => { if (!note && !ja) top.current?.querySelector('textarea')?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const use = async (h: Hit) => {
    put({ ja: h.ja, zh: h.zh, read: h.read ?? '', why: h.why ?? '' }); setKind(h.kind); setByAi({}); setMaybe(''); setSt('idle');
    if (!h.line) { setRec(null); return; }
    const { id, i } = h.line, l = (await getClip(id).catch(() => null))?.lines[i];
    if (l && l.ja === h.ja) setRec({ clip: '', line: 0, ja: l.ja, zh: l.zh, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording });
  };
  const fill = () => {
    if (!text) return;
    if (f.zh.trim() && f.read.trim() && f.why.trim()) { setSt('full'); return; }
    if (!agreed()) { setSt('want'); return; }
    const c = new AbortController(); busy.current = c; setSt('busy'); setMaybe('');
    askFill({ ja: text, where: f.where.trim(), zh: f.zh.trim() }, c.signal).then((x) => {
      if (c.signal.aborted) return;
      // 只填空着的：他写过的不动
      const mine = { zh: f.zh.trim() ? undefined : x.zh, read: f.read.trim() ? undefined : x.read, why: f.why.trim() ? undefined : x.why }, got = Object.fromEntries(Object.entries(mine).filter(([, v]) => v)) as Partial<Form>;
      put(got); setByAi((o) => ({ ...o, ...got })); setRuby(x.ruby ? { ja: x.ja, read: x.read, ruby: x.ruby } : null); setKind((k) => k ?? x.kind); setSt('filled');
      if (plain(x.ja) !== plain(text)) setMaybe(x.ja);
    }, (e: unknown) => { if (!c.signal.aborted) setSt(whyOf(e)); });
  };
  const save = () => {
    if (!text) return;
    const v = (k: Text) => f[k].trim(), was: Partial<Form> = note?.ai ? { zh: note.zh, read: note.read, why: first } : {};
    // 有一格还是 AI 写的样子，就带着落款；都改过了才拿掉
    const wrote = !!(note?.ai && answers.length) || (['zh', 'read', 'why'] as const).some((k) => v(k) && (v(k) === byAi[k]?.trim() || v(k) === was[k]?.trim()));
    const borrowed: Note['from'] = rec && plain(rec.ja) === plain(text) ? rec : { clip: '', line: 0, ja: '', zh: '', recording: '' };
    const n = { kind: type, ja: text, zh: v('zh'), read: v('read') || undefined, why: [v('why'), ...answers].filter(Boolean).join('\n\n') || undefined, where: v('where') || undefined, place: spot, ai: wrote || undefined, ruby: borrowed.ruby ?? (ruby && ruby.ja === text && ruby.read === v('read') ? ruby.ruby : undefined) };
    update((l) => (note ? editNote(l, note.id, { ...n, from: borrowed }) : addNote(l, { ...ownNote(`o:${Date.now()}`, n), from: borrowed }, Date.now())));
    keep(); one.stop(); onClose(); toast(note ? words.saveEdit : words.saved);
  };
  /** 以前写过的地方，点一下就填上 */
  const wheres = useMemo(() => [...new Set(getLearn().book.flatMap((n) => (n.own && n.where ? n.where : [])))].slice(0, 4), []);
  const field = (k: Text, label: string, o: { about?: string; ja?: boolean; big?: boolean } = {}) => <Field key={k} id={`bk-f-${k}`} label={label} value={f[k]} onChange={(s) => { put({ [k]: s }); if (k === 'ja') { setMaybe(''); if (st !== 'busy') setSt('idle'); } }} byAi={!!f[k] && f[k] === byAi[k]} {...o} />;

  return (
    <Sheet title={note ? words.editTitle : words.title} onClose={() => { one.stop(); onClose(); }}>
      <form className="bk-form" ref={top} onSubmit={(e) => { e.preventDefault(); save(); }}>
        {field('ja', words.ja, { about: words.jaAbout, ja: true, big: true })}
        {have ? <button type="button" className="bk-have" onClick={() => onOpen(have.id)}><span><Zh>{words.have}</Zh><b lang="ja">{have.ja}</b></span><ChevronRight size={18} aria-hidden="true" /></button> : null}
        {hits.length && !hits.some((h) => plain(h.ja) === plain(text) && h.zh === f.zh) ? (
          <div className="bk-hits">
            <p>{hits[0].line ? words.line : words.dict}</p>
            {hits.map((h) => <button key={`${h.kind}${h.ja}`} type="button" onClick={() => void use(h)}><b lang="ja">{h.ja}</b>{h.read && plain(h.read) !== plain(h.ja) && !h.line ? <span lang="ja">{h.read}</span> : null}<em><Zh>{h.zh}</Zh></em></button>)}
          </div>
        ) : null}
        {rec && plain(rec.ja) === plain(text) ? <div className="bk-rec"><HornBtn one={one} k="bk:rec" ja={rec.ja} onClick={() => void one.tap('bk:rec', () => ({ recording: rec.recording, rate: learn.prefs.speed }))} /><span>{words.line}</span></div> : null}
        {maybe ? <div className="bk-maybe"><p lang="ja">{words.maybe(maybe)}</p><Btn small onClick={() => { put({ ja: maybe }); setMaybe(''); }}>{words.swap}</Btn></div> : null}
        {field('where', words.where, { about: words.optional })}
        {wheres.length && !f.where ? <div className="bk-wheres">{wheres.map((w) => <button key={w} type="button" onClick={() => put({ where: w })}>{w}</button>)}</div> : null}
        <Spots spot={spot} none={note && !note.id.startsWith('o:') ? 'how' : 'out'} onPick={setSpot} />
        {st === 'want' ? <Consent onOk={fill} onNo={() => setSt('idle')} /> : st === 'busy' ? <Waiting onStop={() => { busy.current?.abort(); setSt('idle'); }} /> : typeof st === 'object' ? <Oops e={st} onRetry={fill} /> : (
          <div className="bk-wen"><Btn kind="soft" small disabled={!text} onClick={fill}>{words.wen}<Badge /></Btn>{st === 'idle' ? null : <p role="status"><Zh>{st === 'filled' ? words.filled : words.full}</Zh></p>}</div>
        )}
        {field('zh', words.zh, { about: words.optional })}
        {more ? <>{field('read', words.read, { ja: true })}{field('why', words.why)}</> : null}
        <div className="bk-kind"><span id="bk-kind">{words.kind}</span><Seg by="bk-kind" on={type} items={KINDS.map((key) => ({ key, name: book.tabs[key] }))} onPick={(k) => setKind(k)} /></div>

        {/* 一直在底下：上面多出几行提示、键盘上来，都看得见记没记 */}
        <div className="bk-save"><Btn type="submit" kind={st === 'want' ? 'secondary' : 'primary'} wide disabled={!text}>{note ? words.saveEdit : words.save}</Btn></div>
      </form>
    </Sheet>
  );
}

/** 归到哪个地方：一排名牌，往右滑。按地方看、按地方放的时候就在那里 */
function Spots({ spot, none, onPick }: { spot: number | undefined; /** 没归的时候叫什么 */ none: 'out' | 'how'; onPick(no: number | undefined): void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const b = box.current, on = b?.querySelector<HTMLElement>('[aria-pressed=true]'); if (b && on) b.scrollLeft = on.offsetLeft - b.clientWidth / 2 + on.clientWidth / 2; }, []);
  return (
    <div className="bk-field">
      <b id="bk-spot">{words.place}</b>
      <div className="bk-places" role="group" aria-labelledby="bk-spot" ref={box}>
        <button type="button" aria-pressed={spot === undefined} onClick={() => onPick(undefined)}>{signFor(none)}</button>
        {SCENES.map((s) => <button key={s.no} type="button" aria-pressed={spot === s.no} onClick={() => onPick(s.no)}>{signFor(s.no)}</button>)}
      </div>
    </div>
  );
}

/** 停下来不打字了再查：先词典、说法表，都没有再看对话里有没有这一句 */
function useHits(text: string): Hit[] {
  const [st, set] = useState<{ q: string; hits: Hit[] }>({ q: '', hits: [] });
  useEffect(() => {
    if (!text) return;
    let on = true;
    const t = setTimeout(async () => {
      try {
        const [w, g] = await Promise.all([getWords(), getSays()]); let hits = lookUp(text, w, g);
        // 句子的那份有两兆多，够长、词典里没有才去读
        if (!hits.length && plain(text).length >= 5) { const l = lineLike(text, await getSearchRows()); if (l) hits = [l]; }
        if (on) set({ q: text, hits });
      } catch { /* 没网、没读到：照样能写，也能让文桑填 */ }
    }, 300);
    return () => { on = false; clearTimeout(t); };
  }, [text]);
  return st.q === text ? st.hits : [];
}

/** 一格：写几行就多高 */
function Field({ id, label, about, value, onChange, ja, big, byAi }: { id: string; label: string; about?: string; value: string; onChange(s: string): void; ja?: boolean; big?: boolean; byAi: boolean }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useGrow(box, value);
  return (
    <div className="bk-field">
      <label htmlFor={id}><b>{label}</b>{byAi ? <i className="bk-ai">{book.byAi}</i> : about ? <small>{about}</small> : null}</label>
      <textarea id={id} ref={box} rows={1} lang={ja ? 'ja' : undefined} className={big ? 'big' : undefined} maxLength={300} value={value} autoCapitalize="off" autoCorrect="off" spellCheck={false}
        onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} />
    </div>
  );
}
