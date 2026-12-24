/** 寺子屋的题 /unit/0.3/bank：价格、日期、片假名这些只有题的。跟练一练一样走一趟，八句。?of= 只做一种（* 和不写是混着来），?at=001 从那一题开头 */
import { useMemo, useState } from 'react';
import { UNITS } from '../content';
import { back, usePath } from '../router';
import { bankCard, did, dueFirst, type Card } from '../steps/cards';
import { End, EndFoot } from '../steps/End';
import { Fine, pilesOf, Walk } from '../steps/Trip';
import { SIZE } from '../steps/walk';
import { getLearn, keep, update } from '../store';
import type { Level, Unit } from '../types';
import { Failed, Loading, Task } from '../ui';
import { useUnit } from '../useUnit';
import { thing } from '../world/things';
import { Missing } from './ca-kit';

export default function BankPage({ id }: { id: string }) {
  const { unit, failed, retry } = useUnit(UNITS[id] ? id : null), q = new URLSearchParams(usePath().split('?')[1] ?? ''), of = q.get('of'), at = q.get('at'), close = () => back(`/unit/${id}`);
  if (!UNITS[id] || (unit && !unit.bank.length)) return <Missing />;
  return unit ? <Eight key={`${of}/${at}`} unit={unit} of={of} at={at} close={close} /> : <Task title={thing(id).name} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

function Eight({ unit, of, at, close }: { unit: Unit; of: string | null; at: string | null; close: () => void }) {
  const [n, setN] = useState(0), seed = useMemo(() => String(Math.random()), [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const cards = useMemo(() => {
    const first = n ? undefined : unit.bank.find((b) => b.id === `${unit.id}-${at}`), kind = first ? first.group : of, mine = unit.bank.filter((b) => b.group === kind), some = mine.length ? mine : unit.bank;
    const xs = dueFirst<{ id: string; lv: Level }>(getLearn(), some, seed).map((x) => some.find((b) => b.id === x.id)!), all = first ? [first, ...xs.filter((b) => b !== first)] : xs;
    return all.slice(0, SIZE).map((b) => bankCard(b, seed));
  }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Walk key={seed} unit={unit.id} cards={cards} again={(c: Card) => c} onAnswer={(c, ok) => { update((l) => did(l, c.id, ok, Date.now())); keep(); }} onClose={close}>{(r) => ({
      body: <End title={r.title} lists={pilesOf(r)}>{r.title ? <Fine unit={unit.id} /> : null}</End>,
      foot: <EndFoot onAgain={() => setN(n + 1)} onLeave={close} />,
    })}</Walk>
  );
}
