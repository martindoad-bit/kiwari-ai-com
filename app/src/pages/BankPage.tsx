/** 价格、日期、片假名这些 /unit/编号/bank：选一类，或者混着来。带着 ?of= 的直接开始 */
import { useState } from 'react';
import { UNITS } from '../content';
import { common, practice } from '../copy';
import { answered, bankItems } from '../engine';
import { back, go, usePath } from '../router';
import BankStep from '../steps/BankStep';
import { shuffle } from '../steps/options';
import { MainBtn } from '../steps/qz';
import { getLearn, update, useLearn } from '../store';
import type { Unit } from '../types';
import { Failed, Loading, Task } from '../ui';
import { useUnit } from '../useUnit';
import { BankGroups, bankPath, SIZE } from './BankGroups';
import { Empty, Missing } from './ca-kit';

const words = practice.quiz;
export default function BankPage({ id }: { id: string }) {
  const { unit, failed, retry } = useUnit(UNITS[id] ? id : null), close = () => back(`/unit/${id}`);
  const of = new URLSearchParams(usePath().split('?')[1] ?? '').get('of');
  if (!UNITS[id]) return <Missing />;
  if (!unit) return <Task title={words.title} sub={UNITS[id].name} onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
  if (of && (of === '*' ? unit.bank.length : unit.bank.some((b) => b.group === of))) return <Run key={of} unit={unit} of={of} close={close} />;
  return (
    <Task title={words.title} sub={unit.name} closeIcon="back" onClose={close} foot={unit.bank.length ? <MainBtn onClick={() => go(bankPath(id))}>{words.some(Math.min(SIZE, unit.bank.length))}</MainBtn> : undefined}>
      {unit.bank.length ? <section><h1 className="ca-h2 first">{words.orGroup}</h1><BankGroups unit={unit} /></section>
        : <Empty to={`/unit/${id}`} label={common.back} onGo={close}>{words.none}</Empty>}
    </Task>
  );
}

function Run({ unit, of, close }: { unit: Unit; of: string; close: () => void }) {
  const learn = useLearn();
  // 不分类的先打乱：同一类挨着出，答案一猜就中。没做过的、做错的先，这个由 bankItems 管
  const draw = () => { const now = Date.now(), some = of === '*' ? shuffle(unit.bank, String(now)) : unit.bank.filter((b) => b.group === of); return bankItems(getLearn(), some, unit.id, now, SIZE); };
  const [{ step, n }, set] = useState(() => ({ step: draw(), n: 0 }));
  if (!step) return null;
  return <BankStep key={n} step={step} unit={unit} learn={learn} title={of === '*' ? unit.name : of} onClose={close}
    onAnswer={(a) => update((l) => answered(l, { kind: 'bank', answers: [a] }, Date.now()))}
    again={() => ({ label: practice.result.more(step.items.length), run: () => set({ step: draw(), n: n + 1 }) })} />;
}
