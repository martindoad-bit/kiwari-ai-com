/** 首页：正在练的小节，一个大按钮。第一次打开时，先选一件最近会遇到的事。 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Headphones, LayoutGrid, LayoutList, Repeat2 } from 'lucide-react';
import { LEVEL_NAME, type UnitHead } from '../types';
import { UNITS, getUnit, sceneOf } from '../content';
import { bankProgress, canSpeak, dueElsewhere, easedTo, progress, ranOut, suggest } from '../engine';
import { chooseUnit, useLearn } from '../store';
import { Btn, Cover, LevelBar, Link, Sheet, UnitIcon, Zh } from '../ui';
import InstallHint from '../ui/InstallHint';
import { enough } from '../steps/practice';
import { halfway, Start, startUnit } from './ca-kit';
import './Home.css';

const START = ['1.1', '2.2', '3.1', '5.3', '6.1', '7.4'];

export default function Home() {
  const learn = useLearn();
  const head = learn.unit ? UNITS[learn.unit] : undefined;
  return head ? <Going key={head.id} head={head} /> : <First />;
}

/** 还没选过小节 */
function First() {
  return (
    <main className="page pr-first">
      <h1 className="h1">最近会遇到哪件事？</h1>
      <p className="how">先听，听懂了自己说；听不懂就放慢、换一段</p>
      <ul>{START.map((id) => UNITS[id]).filter(Boolean).map((u) => (
        <li key={u.id}><button type="button" className="card" onClick={() => startUnit(u.id)}><Cover art={u.art} size={36} /><strong><Zh>{u.name}</Zh></strong></button></li>
      ))}</ul>
      <Link className="btn secondary wide" to="/scenes"><LayoutGrid size={20} />看全部场景</Link>
    </main>
  );
}

/** 正在练某一节 */
function Going({ head }: { head: UnitHead }) {
  const learn = useLearn();
  const [sheet, setSheet] = useState(false);
  useEffect(() => { void getUnit(head.id).catch(() => {}); }, [head.id]); // 先读好这一节，点了「开始」不用等
  const p = useMemo(() => progress(learn, head), [learn, head]);
  const half = useMemo(() => halfway(head.id), [head.id, learn]); // eslint-disable-line react-hooks/exhaustive-deps
  const ran = useMemo(() => ranOut(learn, head), [learn, head]);
  const eased = easedTo(learn, head.id);
  /** 别的小节里到期该再说的，最多列两节 */
  const due = useMemo(() => dueElsewhere(learn, head.id, Date.now()).slice(0, 2), [learn, head.id]);
  const others = useMemo(() => (p.done || ran ? suggest(learn, Date.now(), 3).filter((u) => u.id !== head.id && !due.some((d) => d.head.id === u.id)) : []), [learn, head.id, p.done, ran, due]);
  return (
    <main className="page pr-home">
      <section className="card top" aria-label="正在练">
        <Cover art={head.art} size={64} className="art" />
        <div className="tx">
          <p className="muted small">{sceneOf(head.id)?.name}</p>
          <h1 className="h1"><Zh>{head.name}</Zh></h1>
          <p className="can"><Zh>{head.canDo}</Zh></p>
          <div className="lvs">
            {head.bank ? <Bank {...bankProgress(learn, head)} /> : null}
            {head.clips.length ? <LevelBar label="听" value={p.listen} tried={p.heard > 0} /> : null}
            {canSpeak(head) ? <LevelBar label="说" value={p.speak} tried={p.tried} /> : null}
          </div>
          {eased && !half ? <p className="enough"><Zh>{`自测错得多，先听「${LEVEL_NAME[eased]}」的`}</Zh></p> : p.done && !half ? <p className="enough">{enough(head.type)}</p> : ran && !half ? <p className="enough"><Zh>这一档都听懂了，接着练，或者换一节</Zh></p> : null}
          <Start head={head} learn={learn} now={Date.now()} />
        </div>
      </section>
      {due.length ? (
        <section className="card due" aria-labelledby="pr-due">
          <h2 id="pr-due">该再说一遍的</h2>
          {due.map((d) => <button key={d.head.id} type="button" onClick={() => startUnit(d.head.id)}><UnitIcon head={d.head} /><strong><Zh>{d.head.name}</Zh></strong><span>{d.n} 段</span><ChevronRight size={20} aria-hidden="true" /></button>)}
        </section>
      ) : null}
      {others.length ? (
        <section className="more" aria-label="也可以练这些">
          <h2 className="h3">也可以练这些</h2>
          {others.map((u) => <Pick key={u.id} u={u} onClick={() => { chooseUnit(u.id); scrollTo(0, 0); }} />)}
        </section>
      ) : null}
      <InstallHint />
      <div className="side">
        <Btn small onClick={() => setSheet(true)}><Repeat2 size={18} />换一节</Btn>
        <Link className="btn secondary small" to={`/unit/${head.id}`}>{head.clips.length ? <><Headphones size={18} />全部对话</> : <><LayoutList size={18} />全部题目</>}</Link>
      </div>
      {sheet ? <Switch now={head.id} onClose={() => setSheet(false)} /> : null}
    </main>
  );
}

/** 题库没有档，只看答对了多少 */
const Bank = ({ total, right }: { total: number; right: number }) => (
  <div className="bank"><span className="track" aria-hidden="true"><i style={{ width: `${total ? (right / total) * 100 : 0}%` }} /></span><b>{total} 题{right ? `，对 ${right} 题` : ''}</b></div>
);

function Switch({ now, onClose }: { now: string; onClose: () => void }) {
  const learn = useLearn();
  const recent = learn.recent.filter((id) => id !== now && UNITS[id] && progress(learn, UNITS[id]).started).slice(0, 5);
  const list = recent.length ? recent : START.filter((id) => id !== now);
  return (
    <Sheet title="换一节" onClose={onClose}>
      <div className="stack pr-switch">
        <p className="muted small">{recent.length ? '最近练过的' : '可以从这些开始'}</p>
        {list.map((id) => <Pick key={id} u={UNITS[id]} onClick={() => { onClose(); chooseUnit(id); }} />)}
        <Link className="btn secondary wide" to="/scenes"><LayoutGrid size={20} />看全部场景</Link>
      </div>
    </Sheet>
  );
}

const Pick = ({ u, onClick }: { u: UnitHead; onClick: () => void }) => (
  <button type="button" className="card pr-pick" onClick={onClick}><UnitIcon head={u} /><span><small>{sceneOf(u.id)?.name}</small><strong><Zh>{u.name}</Zh></strong></span><ChevronRight size={20} className="muted" /></button>
);
