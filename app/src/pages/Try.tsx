/** 没听过的，试 5 句 /try/1.1：从没做过的题里拿。只放一遍，能再听一遍，平常速度。过了，这件事就熟了；没过，七天以后那一行才再出来（review/group.ts 的 unitState） */
import { useEffect, useMemo, useRef, useState } from 'react';
import { UNITS } from '../content';
import { common, practice } from '../copy';
import { dayNo } from '../engine/day';
import { answer, lineKey, pass } from '../review';
import { back, replace } from '../router';
import { did, failing, passed, triesFor, type Card } from '../steps/cards';
import { End } from '../steps/End';
import { useMates, type Mate } from '../steps/mates';
import { pilesOf, Walk } from '../steps/Trip';
import { getLearn, keep, update } from '../store';
import type { Learn, Unit } from '../types';
import { Btn, Failed, Loading, Pix, Task, Zh } from '../ui';
import { Settle } from '../ui/settle';
import { useUnit } from '../useUnit';
import { thing } from '../world/things';
import { Missing } from './ca-kit';

export default function Try({ unit: id }: { unit: string }) {
  const { unit, failed, retry } = useUnit(UNITS[id] ? id : null), { mates } = useMates(id), close = () => back(`/unit/${id}`);
  // 一天一次：今天试过没过的，从别的地方点回来，也不再来一回
  const [late] = useState(() => { const { tries, done } = getLearn(); return !done[id] && tries[id] !== undefined && dayNo(tries[id]) === dayNo(Date.now()); });
  useEffect(() => { if (late) replace(`/unit/${id}`); }, [late, id]);
  if (late) return null;
  if (!UNITS[id] || (unit && !unit.tests.length && !unit.bank.length)) return <Missing />;
  return unit && mates ? <Five unit={unit} mates={mates} close={close} /> : <Task title={thing(id).name} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

function Five({ unit, mates, close }: { unit: Unit; mates: Mate[]; close: () => void }) {
  const cards = useMemo(() => triesFor(getLearn(), unit, String(Math.random()), mates), [unit, mates]), oks = useRef<boolean[]>([]);
  const onAnswer = (c: Card, ok: boolean) => {
    const now = Date.now(), right = oks.current.push(ok) && oks.current.filter(Boolean).length, all = cards.length;
    // 做过就算见过，中途走了也不会再拿来试；没过的进复习。补的几句是对方会怎么说里的，记在那一问上
    // 过不了了，今天就到这儿：剩下的照样做完，出去再进来也不算新的一回。还说不准就走了的（来电话了），不算
    const mark = (l: Learn): Learn => { if (c.id.startsWith('q:')) return answer(l, c.id, { ok, how: 'pick', kind: c.kind, v: c.v, pace: 'normal' }, now); const n = did(l, c.id, ok, now); return ok ? n : answer(n, lineKey(c.id, 0), { ok, how: 'pick', pace: 'normal' }, now); };
    const won = oks.current.length === all && passed(right, all), out = !won && failing(oks.current.length - right, all);
    update((l) => { const n = mark(l); return out ? { ...n, tries: { ...n.tries, [unit.id]: now } } : n; });
    if (won) win(unit.id, now);
    keep();
  };
  return <Walk strict unit={unit.id} cards={cards} onAnswer={onAnswer} onClose={close}>{(r) => ({
    body: <End lists={pilesOf(r)}>{passed(r.right, r.all) ? <Won unit={unit.id} /> : null}</End>,
    foot: <Settle><Btn wide kind="primary" data-main onClick={close}>{passed(r.right, r.all) ? practice.done : common.names.leave}</Btn></Settle>,
  })}</Walk>;
}

/**
 * 这件事熟了。learn.done 记下哪天过的，以后不收回。
 * 图鉴卡以后从这里发：发哪张（unit）、哪天（now），要的数据都在 learn.done、learn.cards 里。
 */
function win(unit: string, now: number) { update((l) => pass(l, unit, now)); }
/** 这件事的小图，樱花盖上去 */
const Won = ({ unit }: { unit: string }) => { const t = thing(unit); return <div className="wk-won" role="status"><span><Pix name={t.icon} size={148} /><Pix name="spring" size={84} className="wk-seal" /></span><h1><Zh>{t.name}</Zh></h1><p>{practice.passed}</p></div>; };
