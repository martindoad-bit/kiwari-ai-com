// 【系统：页·变形】先读 docs/系统.md。
/** 动词表 /forms/verb/words、形容词表：按类分，一行一个词，点开是它所有的形，点了念。返回：从哪来回哪去，直接打开的回变形首页 */
import { memo, useMemo, useState, type CSSProperties } from 'react';
import { ChevronRight } from 'lucide-react';
import { common, forms as words } from '../copy';
import { Missing, Top, useKeepScroll, useKept } from '../pages/ca-kit';
import { useSound, type Sound } from '../quiz';
import { Ja, Seg, Sheet, Zh } from '../ui';
import type { FormsData, Of, Word } from './data';
import { Bent, Hear, ofIn, useBank, useKana } from './parts';

export function FormsWords({ of }: { of: string }) {
  const { data, wait } = useBank(), o = ofIn(of); if (!o) return <Missing what={common.noPage} />;
  return <main className="page fm-page"><Top title={words.words[o]} to={`/forms/${o}`} />{data ? <Page data={data} of={o} /> : wait}</main>;
}

function Page({ data, of }: { data: FormsData; of: Of }) {
  useKeepScroll();
  const sound = useSound(), kana = useKana(), types = words.types[of], kinds = Object.keys(types), [type, setType] = useKept<string>('fmType', kinds[0]), [open, setOpen] = useState<Word | null>(null);
  const all = useMemo(() => data.words.filter((w) => w.of === of), [data, of]), xs = all.filter((w) => String(w.type) === type);
  return <>
    <div className="fm-tabs"><Seg<string> label={words.words[of]} value={type} options={kinds.map((v) => { const n = all.filter((w) => String(w.type) === v).length; return { v, name: <>{types[v]}<small>{n}</small></>, label: `${types[v]} ${n}` }; })} onPick={setType} /></div>
    <div className="box">{xs.map((w) => <Line key={w.id} w={w} kana={kana} onOpen={setOpen} />)}</div>
    {open ? <All w={open} data={data} sound={sound} kana={kana} onClose={() => { sound.stop(); setOpen(null); }} /> : null}
  </>;
}
const Line = memo(function Line({ w, kana, onOpen }: { w: Word; kana: boolean; onOpen(w: Word): void }) {
  return <button type="button" className="li fm-wd" onClick={() => onOpen(w)}><span className="grow"><Ja p={w} kana={kana} /><small><Zh>{w.zh}</Zh></small></span><ChevronRight size={20} aria-hidden="true" /></button>;
});

/** 一个词所有的形。没收的（平时很少说）不在里面，底下说一声，不然像是漏了 */
export function All({ w, data, sound, kana, onClose }: { w: Word; data: FormsData; sound: Sound; kana: boolean; onClose(): void }) {
  // 分三类不是一种样子，不算
  const own = data.forms.filter((f) => f.of === w.of && f.id !== 'type'), have = own.filter((f) => w.shapes[f.id]), long = Math.max(...have.map((f) => [...w.shapes[f.id]!.ja].length));
  return (
    <Sheet title={w.ja} onClose={onClose}>
      <p className="fm-szh"><Zh>{w.zh}</Zh></p>
      <div className="box fm-all" style={{ '--long': long } as CSSProperties}>{have.map((f) => { const s = w.shapes[f.id]!; return <Hear key={f.id} k={`a:${f.id}`} p={s} sound={sound} className="fm-row"><span className="fm-nm">{words.name(f.id)}</span><Bent p={s} tail={s.tail} kana={kana} /></Hear>; })}</div>
      {have.length < own.length ? <p className="fm-few"><Zh>{words.few}</Zh></p> : null}
    </Sheet>
  );
}
