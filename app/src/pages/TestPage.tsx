/** 听一句，选怎么答 /unit/编号/test。没做过就直接开始；做过的先选做哪些 */
import { useState } from 'react';
import { UNITS } from '../content';
import { common, practice } from '../copy';
import { answered } from '../engine';
import { back, usePath } from '../router';
import CheckStep from '../steps/CheckStep';
import { MainBtn } from '../steps/qz';
import { getLearn, update, useLearn } from '../store';
import type { Unit } from '../types';
import { Btn, Failed, Loading, Task } from '../ui';
import { useUnit } from '../useUnit';
import { Empty, Missing } from './ca-kit';

const words = practice.quiz;
export default function TestPage({ id }: { id: string }) {
  const { unit, failed, retry } = useUnit(UNITS[id] ? id : null), close = () => back(`/unit/${id}`);
  /** 从搜索点了哪一题进来的：先做这一题 */
  const from = new URLSearchParams(usePath().split('?')[1] ?? '').get('at');
  if (!UNITS[id]) return <Missing />;
  if (!unit) return <Task title={words.title} sub={UNITS[id].name} onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
  return <Page unit={unit} from={from && `${id}-${from}`} close={close} />;
}

function Page({ unit, from, close }: { unit: Unit; from: string | null; close: () => void }) {
  const learn = useLearn(), all = unit.tests.map((t) => t.id);
  const [run, setRun] = useState<{ ids: string[]; n: number } | null>(() => (from && all.includes(from) ? { ids: [from], n: 0 } : all.length && !all.some((t) => getLearn().tests[t]) ? { ids: all, n: 0 } : null));
  const start = (ids: string[]) => setRun({ ids, n: (run?.n ?? 0) + 1 });
  const seen = all.filter((t) => learn.tests[t]), left = all.filter((t) => !learn.tests[t]), wrong = seen.filter((t) => !learn.tests[t].last);
  if (run) return (
    <CheckStep key={run.n} step={{ kind: 'check', unit: unit.id, tests: run.ids, why: '' }} unit={unit} learn={learn} title={unit.name} onClose={close}
      onAnswer={(a) => update((l) => answered(l, { kind: 'check', answers: [a] }, Date.now()))}
      again={(bad) => (bad.length ? { label: practice.result.again(bad.length), run: () => start(bad) } : left.length ? { label: words.rest(left.length), run: () => start(left) } : null)} />
  );
  return (
    <Task title={words.title} sub={unit.name} closeIcon="back" onClose={close} foot={all.length ? <>
      <MainBtn onClick={() => start(left.length ? left : all)}>{left.length ? words.rest(left.length) : words.all}</MainBtn>
      {wrong.length ? <Btn wide onClick={() => start(wrong)}>{words.wrongOnly(wrong.length)}</Btn> : null}
    </> : undefined}>
      {all.length ? <div className="qz-intro"><h1 className="h1">{words.count(all.length)}</h1><p>{words.before(seen.length, seen.length - wrong.length)}</p></div>
        : <Empty to={`/unit/${unit.id}`} label={common.back} onGo={close}>{words.none}</Empty>}
    </Task>
  );
}
