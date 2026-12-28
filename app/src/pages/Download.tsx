/** 下载一个地方，或者课程：整条都能点。没下的写多大，下着的有进度、再点一下停，下好了打勾。地方页放 <Download place="1" />，下载页一行一个 */
import { useState, type ReactNode } from 'react';
import { ArrowDownToLine, Check, Square, Trash2 } from 'lucide-react';
import { UNITS } from '../content';
import { common, records } from '../copy';
import { COURSE, drop, pauseSave, save, sizeOf, useCanSave, useSaved, type Saved } from '../offline';
import { playClip } from '../play/open';
import { IconBtn, Link, Pix, Zh } from '../ui';
import { nameOf, pathOf, ScenePic, signOf } from '../world';
import { useOnline } from '../world/saved';
import './Download.css';

const words = records.save;
/** 「5」诊所，「5.3」诊所里的一件事，「course」课程 */
const labelOf = (p: string) => (p === COURSE ? common.names.basics : UNITS[p] ? nameOf(p) : signOf(Number(p)));
/** 下好了的，点名字去哪 */
const toOf = (p: string) => (p === COURSE ? '/basics' : UNITS[p] ? `/unit/${p}` : pathOf(Number(p)));
/** 左边的小画。课程不是一个地方，没有画：用课程页上那张文桑（没网也在：data/pictures.json），框跟别的一样大 */
const Pic = ({ place: p }: { place: string }) => (p === COURSE ? <span className="dl-pic dl-face"><Pix name="wen-read" size={44} /></span> : <ScenePic scene={UNITS[p]?.scene ?? Number(p)} className="dl-pic" lazy />);

/** 没下好的一条：点一下开始，再点一下停 */
function Get({ place, saved, pic, title }: { place: string; saved: Saved; pic?: ReactNode; title: string }) {
  // 整个下好过，后来内容换了一版：照样能听，点一下只下变了的
  const old = useSaved().includes(place) && saved.at === 'some' && !saved.why;
  const { kb } = sizeOf([place]), busy = saved.at === 'busy', part = !old && saved.at === 'some' && !!saved.own && saved.clips > 0;
  return (
    <button type="button" className="dl-go" disabled={saved.at === 'look'} aria-label={(busy ? words.stopOf : words.get)(labelOf(place))} onClick={() => { if (busy) pauseSave([place]); else void save([place]); }}>
      {pic}<span className="dl-tx"><b><Zh>{title}</Zh></b>
        {old ? <Done>{words.newer}</Done> : <small role="status">{saved.why === 'full' ? words.full(saved.need ?? kb) : saved.why === 'offline' ? words.offline : words.size(kb)}</small>}
        {busy || part ? <span className="dl-bar" role="progressbar" aria-label={title} aria-valuenow={saved.clips} aria-valuemax={saved.all}><i style={{ width: `${(saved.clips / Math.max(1, saved.all)) * 100}%` }} /></span> : null}
      </span>{busy ? <Square size={17} fill="currentColor" aria-hidden="true" /> : <ArrowDownToLine size={21} aria-hidden="true" />}
    </button>
  );
}
/** 垃圾桶：点一下变成「删除 42 MB」，再点才删 */
function Bin({ name, kb, onDrop }: { name: string; kb: number; onDrop(): void }) {
  const [sure, set] = useState(false);
  return sure ? <button type="button" className="ca-tool dl-drop" autoFocus onBlur={() => set(false)} onClick={() => { set(false); onDrop(); }}>{words.drop(kb)}</button> : <IconBtn label={words.dropOf(name)} onClick={() => set(true)}><Trash2 size={20} /></IconBtn>;
}
const Done = ({ children }: { children: string }) => <small className="dl-ok"><Check size={16} strokeWidth={3} aria-hidden="true" />{children}</small>;

/** 地方页底下的一条。这个浏览器存不了、没网也没下过的，不出 */
export function Download({ place }: { place: string }) {
  const can = useCanSave(), saved = useSaved([place]), whole = useSaved().includes(place), online = useOnline();
  if (!can || saved.at === 'look' || (!online && !whole)) return null;
  return <div className="box"><div className="li dl">{saved.at === 'done' || (whole && !online) ? <div className="dl-go"><span className="dl-tx"><b>{words.done}</b></span><Check size={21} strokeWidth={3} className="dl-ok" aria-hidden="true" /></div> : <Get place={place} saved={saved} title={common.names.download} />}</div></div>;
}
/** 下载页的一行，地方和课程都是它：下好了的，点名字去那儿 */
export function PlaceRow({ place, saved, off }: { place: string; saved: Saved; /** 没网：下过的都当下好了的 */ off: boolean }) {
  const name = labelOf(place), { kb } = sizeOf([place]), pic = <Pic place={place} />, bin = <Bin name={name} kb={kb} onDrop={() => void drop([place])} />;
  return (
    <div className="li dl">
      {saved.at === 'done' || off ? <><Link className="dl-go" to={toOf(place)}>{pic}<span className="dl-tx"><b><Zh>{name}</Zh></b><Done>{words.size(kb)}</Done></span></Link>{bin}</>
        : <><Get place={place} saved={saved} pic={pic} title={name} />{saved.at === 'some' && saved.own && saved.clips ? bin : null}</>}
    </div>
  );
}
/** 以前一段一段挑着存的 */
export function LooseRow({ ids }: { ids: string[] }) {
  const { kb } = sizeOf([], ids);
  return <div className="li dl"><button type="button" className="dl-go" onClick={() => playClip(ids[0])}><span className="dl-pic dl-loose"><Pix name="parcel" size={36} /></span><span className="dl-tx"><b>{words.loose}</b><Done>{words.size(kb)}</Done></span></button><Bin name={words.loose} kb={kb} onDrop={() => void drop([], ids)} /></div>;
}
