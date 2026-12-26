/** 我的 /me：季节画、添加到主屏幕、会了的、听过的、下载、设置。添加到主屏幕没添加的手机上才出，会了的、听过的有记录才出，能下载才出下载。 */
import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { common, records } from '../copy';
import { heardClips } from '../engine';
import { useCanSave } from '../offline';
import { useLearn } from '../store';
import { Link, Pix, Zh } from '../ui';
import { InstallHelp } from '../ui/InstallHint';
import { unitName } from './ca-kit';
import { halfOf } from './half';
import { knownIn, wonIn } from './known-in';
import { useAskNames } from './known-names';
import './Me.css';

/** 春天在便利店，夏天在河边，秋天在石阶上，冬天在车站 */
const PIC = ['hokkaido', 'hokkaido', 'tokyo', 'tokyo', 'tokyo', 'osaka', 'osaka', 'osaka', 'kyoto', 'kyoto', 'kyoto', 'hokkaido'];
/** 「会了的」下面写最近的几样 */
const FEW = 2;

export default function Me() {
  const learn = useLearn(), can = useCanSave(), { names } = common, asks = useAskNames(), known = useMemo(() => knownIn(learn), [learn]), won = useMemo(() => wonIn(learn).length > 0, [learn]);
  const fresh = useMemo(() => known.flatMap((p) => p.units).flatMap((u) => [...(u.done ? [{ day: u.day, name: unitName(u.unit) }] : []), ...u.asks.map((a) => ({ day: a.day, name: asks?.[a.id] ?? '' }))]).filter((x) => x.name).sort((a, b) => b.day - a.day).slice(0, FEW).map((x) => x.name).join('、'), [known, asks]);
  const rows = [
    ...(known.length || won ? [{ to: '/known', icon: 'spring', name: names.known, sub: fresh }] : []),
    ...(heardClips(learn).length || halfOf(learn).length ? [{ to: '/records', icon: 'tickets', name: names.records }] : []),
    ...(can ? [{ to: '/downloads', icon: 'parcel', name: names.download }] : []),
    { to: '/settings', icon: 'key', name: names.settings },
  ] as { to: string; icon: string; name: string; sub?: string }[];
  return (
    <main className="page me">
      <header className="ca-top"><h1>{records.me}</h1></header>
      <img className="me-pic" src={`./art/s-second-${PIC[new Date().getMonth()]}.webp`} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />
      <nav className="box"><InstallHelp />{rows.map((r) => <Link key={r.to} className="li" to={r.to}><Pix name={r.icon} size={42} /><span className="grow"><b>{r.name}</b>{r.sub ? <small><Zh>{r.sub}</Zh></small> : null}</span><ChevronRight size={20} aria-hidden="true" /></Link>)}</nav>
    </main>
  );
}
