/** 存到手机：写清多大，有进度，能停、能接着存、能删。存好了没网也能听 */
import { Check, Download, Trash2 } from 'lucide-react';
import { UNITS } from '../content';
import { find } from '../copy';
import { canSave, drop, pauseSave, save, sizeOf, useSaved } from '../offline';
import { Btn, Zh } from '../ui';
import { signOf } from '../world';
import './SaveOffline.css';

const words = find.save, phone = () => (matchMedia('(pointer:coarse)').matches ? 'phone' : 'pc');
const nameOf = (p: string) => (UNITS[p] ? `「${UNITS[p].name}」` : signOf(Number(p)));
export interface SaveOfflineProps {
  /** '5' 是整个诊所，'5.3' 是里面一件事；一个都不写是全部 */
  places: string[];
  /** 按难度、听没听过挑出来的那几段。比 places 里的少，就给两个：「只存这 22 段」和整处都存；一样多就跟没写一样 */
  ids?: string[];
  /** 外面（弹层的标题）已经写了「存到手机」，这里不再写一遍 */
  titled?: boolean;
}
export function SaveOffline({ places, ids, titled }: SaveOfflineProps) {
  const whole = useSaved(places), { clips } = sizeOf(places), on = words[phone()], some = !!ids?.length && ids.length < clips;
  if (!canSave() || !clips) return null;
  // 整处都存好了，这几段当然也在，不用再问
  if (!some || whole.at === 'done') return places.length || !ids ? <div className="so" role="group" aria-label={on.name}><Row places={places} name={titled ? null : on.name} /></div> : null;
  return (
    <div className="so" role="group" aria-label={on.name}>
      {titled ? null : <h3>{on.name}</h3>}
      <Row places={places} ids={ids} name={words.only(ids!.length)} />
      {places.length ? <Row places={places} name={words.whole(places.map(nameOf))} two /> : null}
    </div>
  );
}
/** two：上面还有一行「只存这几段」 */
function Row({ places, ids, name, two }: { places: string[]; ids?: string[]; name: string | null; two?: boolean }) {
  const s = useSaved(places, ids), { clips, kb } = sizeOf(places, ids), on = words[phone()], label = ids || two ? name! : undefined;
  const why = s.why === 'offline' ? words.offline(s.clips) : s.why === 'full' ? on.full(s.need ?? kb) : null;
  const bin = <><Trash2 size={18} aria-hidden="true" />{on.drop}</>;
  return (
    <div className="so-one">
      <div className="so-row">
        <span className="so-text">
          {s.at === 'done' ? <strong className="ok"><Check size={18} strokeWidth={2.6} aria-hidden="true" />{ids ? words.doneThese(clips) : words.done}</strong> : name ? <strong><Zh>{name}</Zh></strong> : null}
          <small role="status"><Zh>{s.at === 'busy' || (s.at === 'some' && !why) ? words.going(s.clips, s.all) : s.at === 'done' && s.inside ? words.inside(s.inside.map(nameOf)) : ids ? words.about(kb) : words.size(clips, kb)}</Zh></small>
        </span>
        {s.at === 'busy' ? <Btn small onClick={() => pauseSave(places, ids)}>{words.stop}</Btn>
          : s.at === 'done' ? (s.inside ? null : <Btn kind="text" onClick={() => void drop(places, ids)}>{bin}</Btn>)
          : <Btn small disabled={s.at === 'look'} aria-label={label && `${s.at === 'some' ? words.more : words.start}：${label}`} onClick={() => void save(places, ids)}><Download size={18} aria-hidden="true" />{s.at === 'some' ? words.more : words.start}</Btn>}
      </div>
      {s.at === 'busy' || s.at === 'some' ? <span className="so-bar" aria-hidden="true"><i style={{ width: `${(s.clips / Math.max(1, s.all)) * 100}%` }} /></span> : null}
      {why ? <p className="so-why" role="alert"><Zh>{why}</Zh></p> : null}
      {/* 这里存着的只是上面挑的那几段：在上面删，这里不再给一个一样的 */}
      {s.at === 'some' && (s.own || !two) ? <Btn kind="text" className="so-drop" onClick={() => void drop(places, ids)}>{bin}</Btn> : null}
    </div>
  );
}
