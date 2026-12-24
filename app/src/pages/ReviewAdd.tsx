/** 加一条、改一条：只写日文和中文，别的程序自己判断——是词还是句子，词典里怎么说，对话里有没有一模一样的一句（有就带上录音） */
import { useEffect, useRef, useState } from 'react';
import { useAboveKeys, useGrow } from '../ai/parts';
import { getClip, getSays, getSearchRows, getWords } from '../content';
import { review as words } from '../copy';
import { addNote, editNote } from '../engine';
import { ownNote } from '../notes';
import { guess, lineLike, lookUp, type Hit } from '../review/look';
import { getLearn, keep, update } from '../store';
import type { Note } from '../types';
import { Btn, Sheet } from '../ui';
import { plain } from './ca-sound';

const NONE: Note['from'] = { clip: '', line: 0, ja: '', zh: '', recording: '' };
async function find(ja: string): Promise<{ hit: Hit; from: Note['from'] } | null> {
  const [w, s] = await Promise.all([getWords(), getSays()]), hit = lookUp(ja, w, s) ?? (plain(ja).length >= 5 ? lineLike(ja, await getSearchRows()) : null); if (!hit) return null;
  const l = hit.line ? (await getClip(hit.line.id))?.lines[hit.line.i] : undefined;
  return { hit, from: l && l.ja === hit.ja ? { clip: '', line: 0, ja: l.ja, zh: l.zh, ...(l.ruby ? { ruby: l.ruby } : {}), recording: l.recording } : NONE };
}

export default function ReviewAdd({ ja: first = '', note, onClose, onOpen }: { ja?: string; /** 改哪一条 */ note?: Note; onClose(): void; /** 已经有了：打开那一条 */ onOpen?(key: string): void }) {
  const [ja, setJa] = useState(note?.ja ?? first), [zh, setZh] = useState(note?.zh ?? ''), [found, setFound] = useState<{ q: string; hit: Hit; from: Note['from'] } | null>(null), box = useRef<HTMLFormElement>(null), wrote = useRef(!!note), text = ja.trim();
  useAboveKeys(box, '.scrim');
  useEffect(() => { if (!note) box.current?.querySelector<HTMLTextAreaElement>(first ? '#rv-zh' : 'textarea')?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 停下来不打字了就查。他没写中文的，替他填上
  useEffect(() => {
    if (!text) { if (!wrote.current) setZh(''); return; } let on = true;
    const t = setTimeout(() => void find(text).then((x) => { if (!on) return; setFound(x && { q: text, ...x }); if (!wrote.current) setZh(x?.hit.zh ?? ''); }, () => {}), 300);
    return () => { on = false; clearTimeout(t); };
  }, [text]);
  const save = () => {
    if (!text) return;
    const x = found?.q === text ? found : null, same = plain(text), had = getLearn().book.find((n) => n.id !== note?.id && (plain(n.ja) === same || plain(n.base ?? '') === same)); if (had && !note && onOpen) { onOpen(`n:${had.id}`); return; }
    const kept = !!note && note.ja === text, kind = kept ? note.kind : x?.hit.kind ?? guess(text), read = kept ? note.read : x?.hit.read, why = kept ? note.why : x?.hit.why, from = kept ? note.from : x?.from ?? NONE;
    const n = { kind, ja: text, zh: zh.trim(), read, why, ruby: kept ? note.ruby : from.ruby, ...(note && note.zh !== zh.trim() ? { ai: undefined } : {}) };
    update((l) => (note ? editNote(l, note.id, { ...n, from }) : addNote(l, { ...ownNote(`o:${Date.now()}`, n), from }, Date.now()))); keep(); onClose();
  };
  return (
    <Sheet title={note ? words.edit : words.add} onClose={onClose}>
      <form className="rv-add" ref={box} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field id="rv-ja" label={words.ja} value={ja} onChange={setJa} ja />
        <Field id="rv-zh" label={words.zh} value={zh} onChange={(s) => { wrote.current = true; setZh(s); }} />
        <Btn type="submit" kind="primary" wide disabled={!text}>{note ? words.saveEdit : words.save}</Btn>
      </form>
    </Sheet>
  );
}
function Field({ id, label, value, onChange, ja }: { id: string; label: string; value: string; onChange(s: string): void; ja?: boolean }) {
  const box = useRef<HTMLTextAreaElement>(null); useGrow(box, value);
  return <label htmlFor={id}><b>{label}</b><textarea id={id} ref={box} rows={1} lang={ja ? 'ja' : undefined} className={ja ? 'big' : undefined} maxLength={300} value={value} autoCapitalize="off" autoCorrect="off" spellCheck={false}
    onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} /></label>;
}
