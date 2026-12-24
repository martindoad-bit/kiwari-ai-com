/** 一问一答 /unit/编号/quick：一次 5 句，想再来就再来 */
import { useState } from 'react';
import { UNITS } from '../content';
import { common, practice } from '../copy';
import { answered, quickItems } from '../engine';
import { back } from '../router';
import { getLearn, update, useLearn } from '../store';
import QuickStep from '../steps/QuickStep';
import type { Unit } from '../types';
import { Failed, Loading, Task } from '../ui';
import { useUnit } from '../useUnit';
import { Empty, Missing } from './ca-kit';

const words = practice.quick;
export default function QuickPage({ id }: { id: string }) {
  const { unit, failed, retry } = useUnit(UNITS[id] ? id : null), close = () => back(`/unit/${id}`);
  if (!UNITS[id]) return <Missing />;
  if (!unit) return <Task title={words.title} sub={UNITS[id].name} onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
  return <Run unit={unit} close={close} />;
}
/** 难度跟着他选的走；出好的题在做完之前不变，记录变了也不重出 */
const draw = (unit: Unit) => { const l = getLearn(); return quickItems(l, unit, l.range?.want ?? 2, Date.now()); };
function Run({ unit, close }: { unit: Unit; close: () => void }) {
  const learn = useLearn(), [{ step, n }, set] = useState(() => ({ step: draw(unit), n: 0 }));
  if (!step) return <Task title={words.title} sub={unit.name} closeIcon="back" onClose={close}><Empty to={`/unit/${unit.id}`} label={common.back} onGo={close}>{words.none}</Empty></Task>;
  return <QuickStep key={n} step={step} unit={unit} learn={learn} title={unit.name} onClose={close}
    onAnswer={(a) => update((l) => answered(l, { kind: 'quick', answers: [a] }, Date.now()))}
    again={() => ({ label: words.more, run: () => set({ step: draw(unit), n: n + 1 }) })} />;
}
