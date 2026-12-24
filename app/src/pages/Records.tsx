/** 练习记录 /records：每天听了几段、多久、记了几条；各个场景里听过多少。只摆数，不评价 */
import { useMemo } from 'react';
import { SCENES } from '../content';
import { common, records } from '../copy';
import { dayNo, headOf } from '../engine';
import { sceneNoOf } from '../queue';
import { useLearn } from '../store';
import type { Day, Learn } from '../types';
import { Btn, Link, Zh } from '../ui';
import { dayLabel } from './book-kit';
import { Empty, useKeepScroll, useKept } from './ca-kit';
import './Records.css';

/** 做了点什么的日子，新的在前。空着的日子不列 */
export const daysOf = (l: Learn): (Day & { day: number })[] => Object.entries(l.days).map(([k, d]) => ({ day: Number(k), ...d })).filter((d) => d.clips || d.notes).sort((a, b) => b.day - a.day);
/** 上一版听过的，没有按天记下来 */
export function beforeOf(l: Learn): number {
  const first = Math.min(...daysOf(l).map((d) => d.day));
  return Object.values(l.clips).filter((c) => c.heard && (!c.at || dayNo(c.at) < first)).length;
}
/** 每个场景里听过几段，多的在前 */
export function heardByScene(l: Learn): { no: number; name: string; n: number }[] {
  const m = new Map<number, number>();
  for (const [id, c] of Object.entries(l.clips)) { if (c.heard && headOf(id)) { const no = sceneNoOf(id); m.set(no, (m.get(no) ?? 0) + 1); } }
  return SCENES.filter((s) => m.has(s.no)).map((s) => ({ no: s.no, name: s.name, n: m.get(s.no)! })).sort((a, b) => b.n - a.n);
}

/** 横条：跟这一栏里最长的比 */
const Bar = ({ of }: { of: number }) => <i className="rc-bar" aria-hidden="true">{of > 0 ? <i style={{ width: `${Math.max(1.5, of * 100)}%` }} /> : null}</i>;
const FEW = 14;
export default function Records() {
  const learn = useLearn(), [more, setMore] = useKept('rcMore', FEW);
  useKeepScroll();
  const { days, before, scenes } = useMemo(() => ({ days: daysOf(learn), before: beforeOf(learn), scenes: heardByScene(learn) }), [learn]);
  const today = dayNo(Date.now()), long = Math.max(1, ...days.map((d) => d.secs)), most = Math.max(1, ...scenes.map((s) => s.n)), sum = (k: 'clips' | 'secs') => days.reduce((n, d) => n + d[k], 0);

  if (!days.length && !before) return <main className="page"><h1 className="h1">{records.title}</h1><Empty to={learn.range ? '/listen' : '/'} label={records.toListen}>{records.empty}</Empty></main>;
  return (
    <main className="page rc">
      <h1 className="h1">{records.title}</h1>
      <div className="rc-sum">
        {sum('clips') ? <p>{records.total(sum('clips'), sum('secs'))}</p> : null}
        {before ? <p className={sum('clips') ? 'muted' : undefined}>{records.before(before)}</p> : null}
        {days.length ? null : <p className="muted"><Zh>{records.fromNow}</Zh></p>}
      </div>
      {days.length ? (
        <section>
          <h2 className="ca-h2">{records.byDay}</h2>
          <ul className="card rc-list">{days.slice(0, more).map((d) => <li key={d.day}><b>{dayLabel(d.day, today)}</b><div><Bar of={d.secs / long} /><span><Zh>{records.day(d)}</Zh></span></div></li>)}</ul>
          {days.length > more ? <Btn kind="text" wide onClick={() => setMore(more + 30)}>{common.showMore}</Btn> : null}
        </section>
      ) : null}
      {scenes.length ? (
        <section>
          <h2 className="ca-h2">{records.byScene}</h2>
          <ul className="card rc-list by">{scenes.map((s) => <li key={s.no}><Link to={`/scene/${s.no}`}><b>{s.name}</b><Bar of={s.n / most} /><span>{records.clips(s.n)}</span></Link></li>)}</ul>
        </section>
      ) : null}
    </main>
  );
}
