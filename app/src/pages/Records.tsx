/** 练习记录 /records：后来听懂的段落，练过哪几节、各练到哪 */
import { useMemo } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { Learn, UnitHead } from '../types';
import { UNITS, sceneOf, unitOf } from '../content';
import { bankProgress, canSpeak, dueCount, progress } from '../engine';
import { headOf } from '../engine/levels';
import { useLearn } from '../store';
import { LevelBar, Link, UnitIcon, Zh } from '../ui';
import { bankText, Empty, useKeepScroll, useKept } from './ca-kit';
import { practiceDay } from './qzDate';
import './Records.css';

/** 每一节最近一次练的时间。只选了还没练的不算 */
function practised(l: Learn): { head: UnitHead; at: number }[] {
  const last = new Map<string, number>();
  const see = (id: string, at: number) => { const u = unitOf(id); if (UNITS[u]) last.set(u, Math.max(last.get(u) ?? 0, at || 0)); };
  Object.entries(l.units).forEach(([id, s]) => { if (s.listens > 0) see(id, s.at); });
  Object.entries(l.clips).forEach(([id, s]) => see(id, Math.max(s.at || 0, s.spokeAt ?? 0)));
  [l.asks, l.tests, l.bank].forEach((m) => Object.entries(m).forEach(([id, s]) => see(id, s.at)));
  return [...last].map(([id, at]) => ({ head: UNITS[id], at })).sort((a, b) => b.at - a.at);
}

const FEW = 5;
export default function Records() {
  const learn = useLearn();
  const [all, setAll] = useKept('rcAll', false);
  useKeepScroll();
  const rows = useMemo(() => {
    const now = Date.now();
    return practised(learn).map(({ head, at }) => ({ head, at, felt: head.clips.some((c) => learn.clips[c.id]?.feel !== undefined), p: progress(learn, head), due: dueCount(learn, now, head.id), bank: bankProgress(learn, head) }));
  }, [learn]);

  /** 以前没听懂、后来听懂的，最近的在前 */
  const won = useMemo(() => Object.entries(learn.clips).filter(([id, c]) => c.won && headOf(id)).sort((a, b) => b[1].won! - a[1].won!).map(([id, c]) => ({ id, title: headOf(id)!.title, sub: `${UNITS[unitOf(id)].name}，${practiceDay(c.won!)}听懂` })), [learn]);

  if (!rows.length) return (
    <main className="page">
      <h1 className="h1">练习记录</h1>
      <Empty to="/" label="去练习">还没有。练过以后，这里看得到每一节听到哪、说到哪</Empty>
    </main>
  );
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  return (
    <main className="page">
      <h1 className="h1">练习记录</h1>
      {won.length ? (
        <section className="rc-won">
          <h2 className="h3">以前没全懂，后来全懂的 {won.length} 段</h2>
          <div className="ca-list">
            {(all ? won : won.slice(0, FEW)).map((c) => <Link key={c.id} className="ca-clip" to={`/play/${c.id}`}><span className="ca-grow"><strong><Zh>{c.title}</Zh></strong><small><Zh>{c.sub}</Zh></small></span><ChevronRight size={18} aria-hidden="true" /></Link>)}
            {won.length > FEW ? <button type="button" className="ca-more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? '收起' : `再看 ${won.length - FEW} 段`}<ChevronDown size={18} aria-hidden="true" /></button> : null}
          </div>
        </section>
      ) : null}
      <p className="rc-sum">听过 <b>{sum((r) => r.p.heard)}</b> 段{rows.some((r) => r.felt) ? <>，听懂 <b>{sum((r) => r.p.understood)}</b> 段，隔天还说得出 <b>{sum((r) => r.p.spoken)}</b> 段</> : '。懂没懂，上一版没记'}</p>
      <ul className="rc-list">{rows.map(({ head, at, p, due, bank, felt }) => (
        <li key={head.id}><Link className="card rc-unit" to={`/unit/${head.id}`}>
          <span className="rc-head">
            <UnitIcon head={head} />
            <span className="rc-name"><b><Zh>{head.name}</Zh></b><small>{sceneOf(head.id)?.name}{at ? `，${practiceDay(at)}练过` : ''}</small></span>
            <ChevronRight size={20} aria-hidden="true" />
          </span>
          {head.clips.length ? <>
            <span className="lvs"><LevelBar label="听" value={p.listen} tried={p.heard > 0} />{!canSpeak(head) ? null : <LevelBar label="说" value={p.speak} tried={p.tried} />}</span>
            <span className="rc-nums">
              {felt ? <><span>听懂 {p.understood} 段</span>{!canSpeak(head) ? null : <span>隔天说得出 {p.spoken} 段</span>}</> : null}
              <span className="muted">{p.heard > p.understood ? `听过 ${p.heard} 段，` : ''}共 {p.total} 段</span>
              {due ? <span className="rc-due">今天该说 {due} 段</span> : null}
            </span>
          </> : null}
          {head.bank && bank.done ? <span className="rc-nums"><span>{bankText(bank)}</span><span className="muted">共 {head.bank} 题</span></span> : null}
        </Link></li>
      ))}</ul>
    </main>
  );
}
