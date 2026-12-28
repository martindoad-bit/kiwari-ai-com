/** 对方会怎么说 /ask/1.1-Q1：一问一页。各种说法一行一句，点哪句放哪句；会答反的分两堆；最后是怎么答 */
import { useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { preload } from '../audio';
import { unitOf, UNITS } from '../content';
import { askName, common, phrases as words } from '../copy';
import { back, go, replace } from '../router';
import { setPrefs, useLearn } from '../store';
import { heapName, PaceBtn, Row, useRows, Yes } from '../steps/Bits';
import { heapsOf, repliesFor } from '../steps/ask';
import { useEar } from '../steps/ear';
import type { Ask, Unit } from '../types';
import { Btn, Failed, IconBtn, Loading, Task, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useUnit } from '../useUnit';
import { thing } from '../world/things';
import { Missing, phraseNote } from './ca-kit';
import { PlaceMute } from './PlaceMute';
import { muteAt } from './place-kit';

export default function AskPage({ id }: { id: string }) {
  const at = unitOf(id), { unit, failed, retry } = useUnit(UNITS[at] ? at : null), ask = unit?.asks.find((a) => a.id === id), close = () => back(`/unit/${at}`);
  if (!UNITS[at] || (unit && !ask)) return <Missing />;
  return ask ? <Page unit={unit!} ask={ask} close={close} /> : <Task title={thing(at).name} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

function Page({ unit, ask, close }: { unit: Unit; ask: Ask; close: () => void }) {
  const { list } = useLearn().prefs, cover = list === 'none', ear = useEar(), heaps = useMemo(() => heapsOf(ask), [ask]), replies = useMemo(() => repliesFor(ask), [ask]);
  const first = heaps[0].ways[0], rows = useRows(ear, first.id), i = unit.asks.indexOf(ask), prev = unit.asks[i - 1] as Ask | undefined, next = unit.asks[i + 1] as Ask | undefined;
  // 点进来就响：放第一句。翻到上一问、下一问也一样
  useEffect(() => { rows.tap(first.id, first.p, { quiet: true }); preload(heaps.flatMap((h) => h.ways).slice(1, 6).flatMap((x) => x.p.recording ?? [])); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const turn = (a: Ask) => replace(`/ask/${a.id}`);
  useKeys({ ArrowLeft: prev && (() => turn(prev)), ArrowRight: next && (() => turn(next)) });
  const name = askName(ask.intent), mute = muteAt([...heaps.flatMap((h) => h.ways), ...replies], ear.can);
  return (
    <Task title={thing(unit.id).name} closeIcon="back" onClose={close} right={<span className="bt-two"><PaceBtn /><IconBtn up label={cover ? words.uncover : words.cover} onClick={() => { rows.shut(); setPrefs({ list: cover ? 'zh' : 'none' }); }}>{cover ? <EyeOff size={22} /> : <Eye size={22} />}</IconBtn></span>}
      foot={<div className="bt-turn"><IconBtn up label={prev ? words.prev(askName(prev.intent)) : common.prevLine} disabled={!prev} onClick={() => turn(prev!)}><ChevronLeft size={26} /></IconBtn><Btn kind="primary" big data-main onClick={() => go(`/drill/${unit.id}?ask=${ask.id}`)}>{common.names.drill}</Btn><IconBtn up label={next ? words.next(askName(next.intent)) : common.nextLine} disabled={!next} onClick={() => turn(next!)}><ChevronRight size={26} /></IconBtn></div>}>
      <h1 className="bt-h1"><Zh>{name}</Zh></h1>
      {heaps.map((h) => (
        <section key={h.ways[0].id} className="bt-heap" aria-label={h.yes || h.open || h.rest ? undefined : name}>
          {h.yes || h.open || h.rest ? <h2>{heapName(h)}</h2> : null}
          <div className="box">{h.ways.map(({ id, key, i: n, p }) => (
            // 说的事各不一样的（多少钱、怎么走），答哪句要看问的是哪句：点着的那句底下给
            <Row key={id} k={id} p={p} ear={ear} rows={rows} cover={cover} note={phraseNote(key, n, p)} sub={!h.yes && p.yes ? <Yes means={p.yes} /> : null}
              below={<>{ask.kind && p.reply && rows.now === id && (!cover || rows.open.has(id)) ? <div className="bt-reply"><Row k={`${id}>`} p={p.reply} ear={ear} rows={rows} me also />{!mute && !ear.can(p.reply) ? <PlaceMute /> : null}</div> : null}{id === mute ? <PlaceMute /> : null}</>} />
          ))}</div>
        </section>
      ))}
      {replies.length ? <section className="bt-heap me"><h2>{words.replies}</h2><div className="box">{replies.map(({ id, key, i: n, p }) => <Row key={id} k={id} p={p} ear={ear} rows={rows} me note={phraseNote(key, n, p)} below={id === mute ? <PlaceMute /> : null} />)}</div></section> : null}
    </Task>
  );
}
