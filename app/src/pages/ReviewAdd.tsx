/**
 * 加一条、改一条。三种人都走得通：
 *   知道日文的：写上，别的程序自己查——是词还是句子，词典里怎么说，对话里有没有一模一样的一句（有就带上录音）。查不到意思，问文桑。
 *   只会中文的：写中文，问文桑怎么说，收藏哪句，哪句就进复习。文桑没答上来、没网、现在不想问的，中文先收藏着，日文以后点开再补（ReviewOwn.ts 的 isBare）。
 *   是句子还是词，程序先替他选好，他能拨（ReviewOwn.ts）。日文、中文都有的句子才会来复习（phrases/own.ts），键才写「加入复习」；词、没写中文的，只是收着，写「收藏」
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { agreed, askAbout, whyOf, type AiError } from '../ai';
import { Consent, Oops, useAboveKeys, useGrow, Waiting, WenFace } from '../ai/parts';
import { getClip, getSays, getSearchRows, getWords } from '../content';
import { ai as wen, find as ask, review as words } from '../copy';
import { addNote, dropNote } from '../engine';
import { lineLike, lookUp, type Hit } from '../review/look';
import { getLearn, keep, update } from '../store';
import type { Learn, Note } from '../types';
import { Btn, Seg, Sheet, Zh } from '../ui';
import { plain } from './ca-sound';
import HowToSay from './HowToSay';
import { addBare, editOwn, guessWay, isBare, ownFrom, tidy, wayOf, type Way } from './ReviewOwn';

interface Found { hit: Hit; from?: Note['from'] }
async function find(ja: string): Promise<Found | null> {
  const [w, s] = await Promise.all([getWords(), getSays()]), hit = lookUp(ja, w, s) ?? (plain(ja).length >= 5 ? lineLike(ja, await getSearchRows()) : null); if (!hit) return null;
  const l = hit.line ? (await getClip(hit.line.id))?.lines[hit.line.i] : undefined;
  return { hit, ...(l && l.ja === hit.ja ? { from: { clip: '', line: 0, ja: l.ja, zh: l.zh, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording } } : {}) };
}
/** 存下来 */
const put = (f: (l: Learn) => Learn) => { const was = getLearn(); update(f); if (getLearn() !== was) keep(); };
const KINDS = (['line', 'word'] as const).map((v) => ({ v, name: words.tabs[v] }));

export default function ReviewAdd({ ja: first = '', note, onClose, onOpen }: { ja?: string; /** 改哪一条 */ note?: Note; onClose(): void; /** 已经有了，或者改完换了一条：打开那一条 */ onOpen?(key: string): void }) {
  /** 补日文的：点开的这条只有中文 */
  const bare = !!note && isBare(note), [gone, setGone] = useState(false);
  const [ja, setJa] = useState(bare ? '' : note?.ja ?? first), [zh, setZh] = useState(note?.zh ?? ''), [found, setFound] = useState<{ /** 查完的是哪一句。查不到也写 */ q: string; x: Found | null } | null>(null), [want, setWant] = useState<Way | null>(note && !bare ? wayOf(note) : null), [told, setTold] = useState<{ q: string; zh: string } | null>(null);
  const box = useRef<HTMLDivElement>(null), wrote = useRef(!!note), text = ja.trim(), mean = zh.trim(), done = found?.q === text, x = done ? found.x : null, way = want ?? guessWay(text, x?.hit), byAi = told?.q === text && told.zh === mean;
  useAboveKeys(box, '.scrim');
  useEffect(() => { if (!note) box.current?.querySelector<HTMLTextAreaElement>(first ? '#rv-zh' : 'textarea')?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 停下来不打字了就查。他没写中文的，替他填上
  useEffect(() => {
    if (!text) { if (!wrote.current) setZh(''); return; } let on = true;
    const end = (got: Found | null) => { if (!on) return; setFound({ q: text, x: got }); if (!wrote.current) setZh(got?.hit.zh ?? ''); }, t = setTimeout(() => void find(text).then(end, () => end(null)), 300);
    return () => { on = false; clearTimeout(t); };
  }, [text]);
  /** 关上：收藏了文桑说的一种，只有中文的那条就不留了 */
  const close = () => { put((l) => tidy(l, mean, Date.now(), note?.id)); onClose(); };
  const save = () => {
    const now = Date.now(); if (!text) { if (bare && mean && mean !== note.zh) { put((l) => addBare(l, mean, now, note)); onClose(); } return; }
    const got = { ja: text, zh: mean, way, ...x, ...(byAi ? { ai: true } : {}) }, same = plain(text), had = note && !bare ? undefined : getLearn().book.find((n) => !isBare(n) && (plain(n.ja) === same || plain(n.base ?? '') === same));
    if (had && onOpen) { if (bare) put((l) => dropNote(l, note.id, now)); onOpen(`n:${had.id}`); return; }
    const id = note && editOwn(getLearn(), note, got, now).id; put((l) => tidy(note ? editOwn(l, note, got, now).learn : addNote(l, ownFrom(got, now), now), mean, now)); onClose(); if (note && id !== note.id) onOpen?.(`n:${id}`);
  };
  /** 日文还没有，中文先存着。这句中文已经有了的，打开那一条 */
  const later = () => { const had = getLearn().book.find((n) => n.zh === mean); if (had && onOpen) { onOpen(`n:${had.id}`); return; } put((l) => addBare(l, mean, Date.now())); onClose(); };
  const drop = () => { if (note) put((l) => (gone ? addBare(l, note.zh, Date.now(), note) : dropNote(l, note.id, Date.now()))); setGone(!gone); };
  return (
    <Sheet title={note ? words.edit : words.add} onClose={close}>
      <div className="rv-add" ref={box}>
        <form id="rv-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Field id="rv-ja" label={words.ja} value={ja} onChange={setJa} ja />
          <Field id="rv-zh" label={words.zh} value={zh} onChange={(s) => { wrote.current = true; setZh(s); }}>{byAi ? <small className="muted">{words.byAi}</small> : null}</Field>
        </form>
        {text ? <>
          {done && !mean ? <AskZh key={text} ja={text} onGot={(s) => { wrote.current = !!note; setTold({ q: text, zh: s }); setZh(s); }} /> : null}
          <Seg<'line' | 'word'> label={words.tabs.label} value={way === 'word' ? 'word' : 'line'} options={KINDS} onPick={(v) => setWant(v === 'word' ? 'word' : note && !bare && wayOf(note) === 'say' ? 'say' : 'ear')} />
        </> : mean && (!note || bare) ? <HowToSay text={mean} /> : null}
        {/* 只写了中文的，键不是绿的：先问文桑。文桑答了，收藏的是他给的哪一句，这个键和下面那句就不出了（Review.css 的 rv-later） */}
        {bare ? <div className="rv-pair"><Btn onClick={drop}>{gone ? words.keepAgain : words.drop}</Btn><Btn type="submit" form="rv-form" kind="primary" disabled={!text && (!mean || mean === note.zh)}>{words.saveEdit}</Btn></div>
          : !text && mean && !note ? <div className="rv-later"><Btn wide aria-describedby="rv-bare" onClick={later}>{words.save}</Btn><p id="rv-bare"><Zh>{words.bare.about}</Zh></p></div> : <Btn type="submit" form="rv-form" kind="primary" wide disabled={!text}>{note ? words.saveEdit : way === 'word' || !mean ? words.save : words.join}</Btn>}
      </div>
    </Sheet>
  );
}
function Field({ id, label, value, onChange, ja, children }: { id: string; label: string; value: string; onChange(s: string): void; ja?: boolean; children?: ReactNode }) {
  const box = useRef<HTMLTextAreaElement>(null); useGrow(box, value);
  return <div><label htmlFor={id}><b>{label}</b></label><textarea id={id} ref={box} rows={1} lang={ja ? 'ja' : undefined} className={ja ? 'big' : undefined} maxLength={300} value={value} autoCapitalize="off" autoCorrect="off" spellCheck={false}
    onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />{children}</div>;
}

/** 外面听来的一句，不知道什么意思，词典和对话里也没有：问文桑，答的整句中文填进「中文」里，他能再改。没给整句意思的，就是没答上来，不猜 */
function AskZh({ ja, onGot }: { ja: string; onGot(zh: string): void }) {
  const [now, setNow] = useState<'ask' | 'wait' | AiError | null>(null), ctl = useRef<AbortController | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => () => ctl.current?.abort(), []);
  // 屏幕矮的，「继续」「再试一次」掉在底下看不见
  useEffect(() => { if (now) box.current?.scrollIntoView({ block: 'nearest' }); }, [now]);
  const run = () => {
    const c = new AbortController(); ctl.current?.abort(); ctl.current = c; setNow('wait');
    askAbout({ text: ja }, wen.presets.mean, [], 'mean', c.signal).then((a) => { if (c.signal.aborted) return; if (a.zh) onGot(a.zh); else setNow(whyOf(null)); }, (e: unknown) => { if (!c.signal.aborted) setNow(whyOf(e)); });
  };
  return (
    <div ref={box} aria-live="polite">{now === 'ask' ? <Consent onOk={run} onNo={() => setNow(null)} /> : now === 'wait' ? <Waiting onStop={() => { ctl.current?.abort(); setNow(null); }} /> : now ? <Oops e={now} onRetry={run} />
      : <button type="button" className="box li" onClick={() => (agreed() ? run() : setNow('ask'))}><WenFace /><b className="grow"><Zh>{ask.mean}</Zh></b><ChevronRight size={20} aria-hidden="true" /></button>}</div>
  );
}
