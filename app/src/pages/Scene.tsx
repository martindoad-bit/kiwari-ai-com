/** 一个大场景：主按钮从这里开始听，下面是它的小场景和长对话 */
import { SCENES, UNITS } from '../content';
import { common, scenes } from '../copy';
import { poolOf } from '../engine';
import { useLearn } from '../store';
import { BackLink, ClipRow, countText, ListenHere, Missing, UnitRow, useKeepScroll } from './ca-kit';
import './Scene.css';

export default function Scene({ no }: { no: number }) {
  const learn = useLearn();
  useKeepScroll();
  const s = SCENES.find((x) => x.no === no);
  if (!s) return <Missing />;
  const longs = poolOf({ scene: no, unit: null, want: 'long' }), ids = longs.map((c) => c.id);
  return (
    <main className="page ca-scene">
      <BackLink to="/scenes">{scenes.title}</BackLink>
      <h1 className="h1">{s.name}</h1>
      <ListenHere scene={no} unit={null} label={scenes.start} />
      <div className="ca-list">
        {s.units.map((id) => <UnitRow key={id} head={UNITS[id]} sub={UNITS[id].canDo} status={countText(learn, UNITS[id])} />)}
      </div>
      {longs.length ? (
        <section aria-labelledby="ca-long">
          <h2 className="ca-h2" id="ca-long">{common.levels.long.name}<small>{common.levels.long.about}</small></h2>
          <div className="ca-list">{longs.map((c) => <ClipRow key={c.id} c={c} ids={ids} />)}</div>
        </section>
      ) : null}
    </main>
  );
}
