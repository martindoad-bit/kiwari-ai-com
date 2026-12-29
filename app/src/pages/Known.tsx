/**
 * 会了的 /known：最上面是以前没听懂、没说出来，现在会了的那几句，有一句就出；下面是开了花的问、熟了的事，一个地方一页画，花开在底下，最近开的在最前。
 * 没开的一样都不提：不画灰格子，不写还差几个。以后的图鉴卡也放这儿：一个地方一张，换掉每一页最上面的那条画（<ScenePic>）
 */
import { useEffect, useMemo, useState } from 'react';
import { rateNow } from '../audio';
import { dayNo } from '../engine';
import { common, records } from '../copy';
import { voiceAt, type Voice } from '../review/show';
import { stateOf } from '../memory';
import { useLearn, useMem } from '../store';
import { Ja, Link, Loading, Zh } from '../ui';
import { pathOf, ScenePic, signOf } from '../world';
import { Blossom } from '../world/Blossom';
import { Empty, Horn, SayRow, Top, UnitPic, unitName, useKeepScroll, useKept, useOne } from './ca-kit';
import { dayLabel } from './day';
import { knownIn, wonIn, type KnownUnit, type Won } from './known-in';
import { useAskNames } from './known-names';
import './Known.css';

const words = records.known;
/** 先给几句 */
const FEW = 5;
export default function Known() {
  const learn = useLearn(), mem = useMem(), places = useMemo(() => knownIn(learn), [learn]), names = useAskNames();
  // 复习里还在学的那几句不算：答对了一回，过几天还要再来（记忆曲线的 stateOf），它还在复习页的单子上
  const won = useMemo(() => wonIn(learn).filter((x) => stateOf(mem.items[`l:${x.at}`]) !== 'learning'), [learn, mem]);
  useKeepScroll();
  return (
    <main className="page kn">
      <Top title={words.title} to="/me" />
      {!places.length && !won.length ? <Empty to="/" label={records.start}>{words.empty}</Empty> : null}
      {(['ear', 'say', 'wrong'] as const).map((k) => <Wons key={k} title={words.won[k]} xs={won.filter((x) => x.how === k)} />)}
      {places.length && !names ? <Loading /> : places.map((p) => (
        <section key={p.scene} className="box" aria-label={signOf(p.scene)}>
          <Link className="kn-pic" to={pathOf(p.scene)}><ScenePic scene={p.scene} lazy /><h2>{signOf(p.scene)}</h2></Link>
          {p.units.map((u) => <One key={u.unit} u={u} names={names!} />)}
        </section>
      ))}
    </main>
  );
}

/** 以前没听懂、没说出来的几句，现在会了：原来那句，点了放，哪天会的 */
function Wons({ title, xs }: { title: string; xs: Won[] }) {
  const one = useOne(), { kana } = useLearn().prefs, [all, setAll] = useKept<boolean>(`knAll${title}`, false), some = all || xs.length <= FEW + 1 ? xs : xs.slice(0, FEW), ids = some.map((x) => x.at).join(), [got, set] = useState<Record<string, Voice>>({});
  useEffect(() => { let on = true; void Promise.all(some.map((x) => voiceAt(x.at).then((y) => (y ? [[x.at, y.p] as const] : []), () => []))).then((ys) => { if (on) set(Object.fromEntries(ys.flat())); }); return () => { on = false; }; }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = dayNo(Date.now()), rows = some.filter((x) => got[x.at]); if (!rows.length) return null;
  return (
    <section className="kn-won"><h2>{title}</h2><div className="box">
      {rows.map((x) => { const p = got[x.at], k = `kn:${x.at}`; return <SayRow key={x.at} id={k} className="kn-say" onSay={() => void one.tap(k, () => ({ recording: p.recording, rate: rateNow() }))}><Horn one={one} k={k} /><div><p><Ja p={p} kana={kana} /></p><small><Zh>{p.zh}</Zh>{'\u2002'}<time>{dayLabel(x.day, today)}</time></small></div></SayRow>; })}
      {some.length < xs.length ? <button type="button" className="rv-more" onClick={() => setAll(true)}>{common.showMore}</button> : null}
    </div></section>
  );
}

/** 一件事：熟了的开一整枝，会了的一问一朵 */
function One({ u, names }: { u: KnownUnit; names: Record<string, string> }) {
  const asks = u.asks.filter((a) => names[a.id]);
  return (
    <div className="kn-unit">
      <Link className="kn-name" to={`/unit/${u.unit}`} aria-label={u.done ? words.doneOf(unitName(u.unit)) : undefined}><UnitPic unit={u.unit} /><b><Zh>{unitName(u.unit)}</Zh></b>{u.done ? <Blossom id={u.unit} size={38} /> : null}</Link>
      {asks.length ? <ul className="kn-asks">{asks.map((a) => <li key={a.id}><Link to={`/ask/${a.id}`}><Blossom id={a.id} size={26} petal /><Zh>{names[a.id]}</Zh></Link></li>)}</ul> : null}
    </div>
  );
}
