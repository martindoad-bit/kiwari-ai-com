/** 题库页 /unit/编号/bank：选一个主题练 10 题，或者混着练 */
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { BankItem, Learn, Level, StepResult } from '../types';
import { UNITS } from '../content';
import { back } from '../router';
import { useUnit } from '../useUnit';
import { update, useLearn } from '../store';
import { applyFree } from '../engine';
import { Failed, LevelTag, Loading, Task } from '../ui';
import BankStep from '../steps/BankStep';
import { MainBtn } from '../steps/qz';
import { bankText, Empty, Missing } from './ca-kit';
import './BankPage.css';

type R = Extract<StepResult, { kind: 'bank' }>;
const SIZE = 10;

/** 先挑上次错的和没做过的（错的最多占一半，免得一直是老题），不够再拿最久没做的补 */
function pick(items: BankItem[], learn: Learn, mixed: boolean): string[] {
  const mix = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const st = (b: BankItem) => learn.bank[b.id];
  const oldest = (a: BankItem[]) => [...a].sort((x, y) => st(x).at - st(y).at);
  const fresh = items.filter((b) => !st(b)); const wrong = oldest(items.filter((b) => st(b) && !st(b).last)); const right = oldest(items.filter((b) => st(b)?.last));
  const some = wrong.slice(0, SIZE / 2);
  const list = [...some, ...(mixed ? mix(fresh) : fresh), ...wrong.slice(SIZE / 2), ...right].slice(0, SIZE);
  return mix(list).map((b) => b.id);
}

export default function BankPage({ id }: { id: string }) {
  const { unit, failed, retry } = useUnit(UNITS[id] ? id : null);
  const learn = useLearn();
  const [run, setRun] = useState<{ ids: string[]; n: number } | null>(null);
  const leave = () => back(`/unit/${id}`);
  if (!UNITS[id]) return <Missing what="没有这一节" />;
  if (!unit) return <Task title="题库" closeIcon="back" onClose={leave}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;

  const start = (items: BankItem[], mixed: boolean) => setRun({ ids: pick(items, learn, mixed), n: Date.now() });
  const save = (r: R) => { if (r.answers.length) update((l) => applyFree(l, id, r, unit, Date.now())); };
  if (run) return (
    <BankStep key={run.n} free unit={unit} learn={learn} step={{ kind: 'bank', unit: id, items: run.ids, why: '' }}
      onDone={(r) => { save(r); setRun(null); }} onPartial={save} onClose={() => setRun(null)} />
  );

  const groups = [...new Set(unit.bank.map((b) => b.group))].map((name) => {
    const items = unit.bank.filter((b) => b.group === name);
    const done = items.filter((b) => learn.bank[b.id]);
    return { name, items, done: done.length, right: done.filter((b) => learn.bank[b.id].last).length, lv: items[0].lv as Level };
  });
  const many = unit.bank.length > SIZE;
  return (
    <Task title="题库" sub={unit.name} closeIcon="back" onClose={leave}
      foot={unit.bank.length ? <MainBtn onClick={() => start(unit.bank, true)}>{many ? `混着练 ${SIZE} 题` : `练这 ${unit.bank.length} 题`}</MainBtn> : undefined}>
      {!unit.bank.length ? <Empty to={`/unit/${id}`} label="回到这一节" onGo={leave}>这一节没有题库</Empty> : <>
        <p className="muted">{unit.bank.length} 题{many ? `，一次练 ${SIZE} 题` : ''}，也可以只练一类</p>
        <ul className="bp-list">{groups.map((g) => (
          <li key={g.name}><button type="button" className="card bp-group" onClick={() => start(g.items, false)}>
            <span className="bp-tx">
              <b>{g.name}</b>
              <span className="muted small">{g.items.length} 题，{g.done ? bankText(g) : '还没做过'}</span>
            </span>
            <LevelTag lv={g.lv} /><ChevronRight size={20} aria-hidden="true" />
          </button></li>
        ))}</ul>
      </>}
    </Task>
  );
}
