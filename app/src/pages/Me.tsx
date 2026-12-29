/**
 * 我的 /me。从上到下：今天练了几分钟、这周七天；一共练了多久、下一栋房子；学到哪了；今天练了什么；底下是几行入口。
 * 练习时间的开关（FLAGS.time）关了，上面四块换回季节画。
 * 入口：添加到主屏幕没添加的手机上才出，已掌握、收听记录有记录才出，能下载才出下载。
 */
import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { common, records } from '../copy';
import { dayNo, heardClips } from '../engine';
import { FLAGS } from '../flags';
import { useCanSave } from '../offline';
import { useProgress } from '../progress';
import { useLearn, useTime } from '../store';
import { Link, Pix, Zh } from '../ui';
import { InstallHelp } from '../ui/InstallHint';
import { unitName, useKeepScroll } from './ca-kit';
import { halfOf } from './half';
import { knownIn, wonIn } from './known-in';
import { useAskNames } from './known-names';
import { Learned, TodayDid } from './MeDone';
import { isFirst, oldIn, saidOn } from './MeKit';
import { TimeCard, TotalCard } from './MeTime';
import './Me.css';

/** 春天在便利店，夏天在河边，秋天在石阶上，冬天在车站 */
const PIC = ['hokkaido', 'hokkaido', 'tokyo', 'tokyo', 'tokyo', 'osaka', 'osaka', 'osaka', 'kyoto', 'kyoto', 'kyoto', 'hokkaido'];
const season = () => `./art/s-second-${PIC[new Date().getMonth()]}.webp`;
/** 「会了的」下面写最近的几样 */
const FEW = 2;

/** 练到哪了：四块 */
function Look() {
  const p = useProgress(), learn = useLearn(), today = dayNo(Date.now()), old = oldIn(useTime(), today), said = saidOn(learn, today), none = p.today.none && !said.length;
  return (
    <div className="me-look">
      <TimeCard time={p.time} none={none} pic={none && isFirst(p) ? season() : undefined} />
      <TotalCard total={p.time.total.all} town={p.town} old={old} />
      <Learned p={p} />
      <TodayDid p={p} said={said} />
    </div>
  );
}

export default function Me() {
  const learn = useLearn(), can = useCanSave(), { names } = common, asks = useAskNames(), known = useMemo(() => knownIn(learn), [learn]), won = useMemo(() => wonIn(learn).length > 0, [learn]);
  useKeepScroll();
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
      {FLAGS.time ? <Look /> : <img className="me-pic" src={season()} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}
      <nav className="box"><InstallHelp />{rows.map((r) => <Link key={r.to} className="li" to={r.to}><Pix name={r.icon} size={42} /><span className="grow"><b>{r.name}</b>{r.sub ? <small><Zh>{r.sub}</Zh></small> : null}</span><ChevronRight size={20} aria-hidden="true" /></Link>)}</nav>
    </main>
  );
}
