/** 练一练 /drill/1.1：听一句，选一个，八句。头一次见，选他在说什么；第二次起换着考（steps/kinds.ts）。?ask=1.1-Q1 从那一问开头；?say=1 练说：看着中文自己说 */
import { useMemo, useRef, useState } from 'react';
import { useCanSay } from '../audio';
import { UNITS } from '../content';
import { askName } from '../copy';
import { dayNo } from '../engine/day';
import { answer, askKey, askKnown } from '../review';
import { missedBefore, placeOf } from '../review/cards';
import { back, usePath } from '../router';
import { askCard, speakCard, type Card } from '../steps/cards';
import { End, EndFoot } from '../steps/End';
import { groupFor, optionsFor, wayTo, type Kind, type Plan } from '../steps/kinds';
import { useMates, type Mate } from '../steps/mates';
import { speaksFor } from '../steps/walk';
import { Fine, pilesOf, Walk } from '../steps/Trip';
import { getLearn, keep, update } from '../store';
import type { Unit } from '../types';
import { Failed, Loading, Task } from '../ui';
import { useUnit } from '../useUnit';
import { thing } from '../world/things';
import { Missing } from './ca-kit';

export default function Drill({ unit: id }: { unit: string }) {
  const q = new URLSearchParams(usePath().split('?')[1] ?? ''), say = q.get('say') === '1', ask = q.get('ask'), { mates, retry: reload } = useMates(id), { unit, failed, retry } = useUnit(UNITS[id] ? id : null);
  const close = () => back(say ? `/say/${id}` : ask ? `/ask/${ask}` : `/unit/${id}`);
  if (!UNITS[id] || (unit && !unit.asks.length && !(say && unit.say.some((p) => p.recording)))) return <Missing />;
  return unit && mates ? <Group key={`${say}/${ask}`} unit={unit} say={say} ask={ask} mates={mates} reload={reload} close={close} /> : <Task title={thing(id).name} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

const seedOf = () => String(Math.random());
function Group({ unit, say, ask, mates, reload, close }: { unit: Unit; say: boolean; ask: string | null; mates: Mate[]; reload: () => void; close: () => void }) {
  const [n, setN] = useState(0), can = useCanSay(), seed = useMemo(seedOf, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  // 三个选项凑不齐的（离线，别的事还没读到），不考
  const make = ({ ask: id, v, kind }: Plan, k: string): Card | null => { const q = optionsFor(unit, id, v, kind, `${seed}${k}`, mates); return q && askCard(unit, id, v, q); };
  // 练的时候记录在变，这一组不重排
  const { cards, knew } = useMemo(() => { const l = getLearn(); return { cards: say ? speaksFor(l, unit, seed, can).map(speakCard) : groupFor(l, unit, seed, n ? null : ask).flatMap((t, i) => make(t, String(i)) ?? []), knew: new Set(unit.asks.filter((a) => askKnown(l, a.id)).map((a) => a.id)) }; }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  // 以前哪天没答上来的就是这一句，今天头一回就答上来了：练完写出来
  const better = useRef<Card[]>([]), met = useRef(new Set<string>());
  const onAnswer = (c: Card, ok: boolean) => { const l = getLearn(); if (ok && !met.current.has(c.kin ?? c.id) && missedBefore(l, c.id, placeOf(l, c.id, { v: c.v, kind: c.kind ?? (say ? 'say' : 'hear') }), say ? 'say' : 'ear', dayNo(Date.now()))) better.current.push(c); met.current.add(c.kin ?? c.id); update((l) => answer(l, c.id, { ok, how: say ? 'self' : 'pick', ...(c.kind ? { kind: c.kind } : {}), ...(c.v === undefined ? {} : { v: c.v }), ...(say ? { ja: c.p.ja } : {}), pace: l.prefs.pace }, Date.now())); keep(); };
  // 没过的，还考这一种，换个说法
  const again = (c: Card, used: Card[]): Card => (say || c.kin ? c : make(wayTo(getLearn(), unit, c.id.slice(2), c.kind as Kind, [...used.filter((x) => x !== c), c].map((x) => x.v!), seed), `r${used.length}`) ?? c);
  if (!cards.length) return <Task title={thing(unit.id).name} closeIcon="back" onClose={close}><Failed retry={reload} /></Task>;
  return (
    <Walk key={seed} unit={unit.id} cards={cards} again={again} onAnswer={onAnswer} onClose={close}>{(r) => {
      // 这一组里没答上来过的，今天不说它开了：下面正列着它
      const slipped = new Set(r.missed.map((c) => c.id)), blooms = unit.asks.filter((a) => !knew.has(a.id) && !slipped.has(askKey(a.id)) && askKnown(getLearn(), a.id)).map((a) => ({ id: a.id, name: askName(a.intent) })), lists = pilesOf(r, better.current);
      return { body: <End title={r.title} blooms={blooms} lists={lists}><Fine unit={unit.id} few={!!blooms.length || lists.some((x) => x.xs.length)} /></End>, foot: <EndFoot onAgain={() => { better.current = []; met.current.clear(); setN(n + 1); }} onLeave={close} /> };
    }}</Walk>
  );
}
