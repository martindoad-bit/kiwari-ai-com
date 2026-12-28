/**
 * 你要怎么说 /say/1.1：他要说的话，一行一句，点了放。没有的事（结账、点单），列的是对方每一问可以怎么答。
 * 这里的两个门都只管这件事：绿的练上面这几句，最底下照这件事和文桑聊。口语页（/speak）不分哪件事，不放进来。
 */
import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { Badge } from '../ai/parts';
import { UNITS } from '../content';
import { askName, common } from '../copy';
import { back, go } from '../router';
import { minesFor, sayOf, type Item } from '../steps/ask';
import { PaceBtn, Row, useRows } from '../steps/Bits';
import { useEar } from '../steps/ear';
import type { Unit } from '../types';
import { Btn, Failed, Link, Loading, Pix, Task, Zh } from '../ui';
import { useUnit } from '../useUnit';
import { plain } from '../world/cast';
import { thing } from '../world/things';
import { Missing, phraseNote } from './ca-kit';
import { PlaceMute } from './PlaceMute';
import { muteAt } from './place-kit';

export default function SayPage({ unit: id }: { unit: string }) {
  const { unit, failed, retry } = useUnit(UNITS[id] ? id : null), close = () => back(`/unit/${id}`);
  if (!UNITS[id] || (unit && !unit.say.length && !unit.asks.length)) return <Missing />;
  return unit ? <Page unit={unit} close={close} /> : <Task title={thing(id).name} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

function Page({ unit, close }: { unit: Unit; close: () => void }) {
  const ear = useEar(), rows = useRows(ear);
  const piles = useMemo((): { name?: string; xs: Item[] }[] => (unit.say.length ? [{ xs: sayOf(unit) }] : unit.asks.map((a) => ({ name: askName(a.intent), xs: minesFor(a) })).filter((x) => x.xs.length)), [unit]), mute = muteAt(piles.flatMap((h) => h.xs), ear.can);
  return (
    <Task title={thing(unit.id).name} closeIcon="back" onClose={close} right={<PaceBtn />} foot={unit.asks.length || unit.say.some((p) => p.recording) ? <Btn kind="primary" big wide data-main onClick={() => go(`/drill/${unit.id}?say=1`)}>{common.names.drill}</Btn> : undefined}>
      <h1 className="bt-h1">{common.names.mine}</h1>
      {piles.map((h, i) => <section key={i} className="bt-heap me">{h.name ? <h2><Zh>{h.name}</Zh></h2> : null}<div className="box">{h.xs.map(({ id, key, i: n, p }) => <Row key={id} k={id} p={p} ear={ear} rows={rows} me note={phraseNote(key, n, p)} below={id === mute ? <PlaceMute /> : null} />)}</div></section>)}
      <div className="box"><Link className="li" to={`/talk/${unit.id}`}><Pix name={plain(unit.id) ? 'notebook' : 'wen-speak'} size={40} /><b className="grow">{common.names.talkWen}<Badge /></b><ChevronRight size={20} aria-hidden="true" /></Link></div>
    </Task>
  );
}
