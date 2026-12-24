/** 自己凑一组：挑的时候底下那一条，和起名字的弹层 */
import { useRef, useState } from 'react';
import { Headphones, Paperclip, X } from 'lucide-react';
import { useAboveKeys } from '../ai/parts';
import { book } from '../copy';
import type { Pack } from '../types';
import { Btn, IconBtn, Sheet } from '../ui';

const words = book.packs;
/** 挑几条的时候，底下这一条盖住标签栏：听这些、存成一组 */
export function PickBar({ n, pack, all, canPlay, onAll, onStop, onPlay, onSave }: { n: number; /** 在改哪一组 */ pack?: Pack; /** 眼前的都挑上了 */ all: boolean; canPlay: boolean; onAll(): void; onStop(): void; onPlay(): void; onSave(): void }) {
  return (
    <div className="bk-pickbar" role="region" aria-label={words.pick}>
      <div>
        <p role="status">{pack ? words.pickedFor(pack.name, n) : words.picked(n)}</p>
        <Btn kind="text" onClick={onAll}>{all ? words.none : words.all}</Btn>
        <IconBtn label={words.stop} onClick={onStop}><X size={22} /></IconBtn>
        <Btn disabled={!canPlay} onClick={onPlay}><Headphones size={19} aria-hidden="true" />{book.listen}</Btn>
        <Btn kind="primary" disabled={!n && !pack} onClick={onSave}><Paperclip size={18} aria-hidden="true" />{pack ? words.keep : words.save}</Btn>
      </div>
    </div>
  );
}
/** 起名字、改名字。into：已经有的几组，点一下就放进去 */
export function NameSheet({ title, name, into = [], ok, onSave, onInto, onClose }: { title: string; name: string; into?: Pack[]; ok: string; onSave(name: string): void; onInto?(p: Pack): void; onClose(): void }) {
  const [v, set] = useState(name), box = useRef<HTMLFormElement>(null), said = v.trim();
  useAboveKeys(box, '.scrim');
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="bk-form" ref={box} onSubmit={(e) => { e.preventDefault(); if (said) onSave(said); }}>
        {into.length ? <div className="bk-into"><p>{words.into}</p>{into.map((p) => <button key={p.id} type="button" onClick={() => onInto?.(p)}><Paperclip size={16} aria-hidden="true" />{p.name}</button>)}</div> : null}
        <div className="bk-field"><label htmlFor="bk-name"><b>{words.name}</b></label><input id="bk-name" value={v} maxLength={20} autoComplete="off" enterKeyHint="done" onFocus={(e) => e.target.select()} onChange={(e) => set(e.target.value)} /></div>
        <Btn type="submit" kind="primary" wide disabled={!said}>{ok}</Btn>
      </form>
    </Sheet>
  );
}
