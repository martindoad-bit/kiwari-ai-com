/** 一个场景里的小节 */
import { SCENES, UNITS } from '../content';
import { progress } from '../engine';
import { useLearn } from '../store';
import { BackLink, Missing, UnitRow, unitStatus, useKeepScroll } from './ca-kit';
import './Scene.css';

export default function Scene({ no }: { no: number }) {
  const learn = useLearn();
  useKeepScroll();
  const s = SCENES.find((x) => x.no === no);
  if (!s) return <Missing what="没有这个场景" />;
  const n = s.units.filter((id) => progress(learn, UNITS[id]).started).length;
  return (
    <main className="page ca-scene">
      <BackLink to="/scenes">场景</BackLink>
      <header><h1 className="h1">{s.name}</h1><p className="muted small">{s.units.length} 节{n ? `，练过 ${n} 节` : ''}</p></header>
      <div className="ca-list">
        {s.units.map((id) => <UnitRow key={id} head={UNITS[id]} sub={UNITS[id].canDo} status={unitStatus(learn, UNITS[id])} />)}
      </div>
    </main>
  );
}
