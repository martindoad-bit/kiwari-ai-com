/**
 * 做题 /unit/编号/bank：价格、日期、片假名这些，题多，先挑怎么做、做哪一种。
 * ?of= 直接做一种（* 是混着来），?at=001 从那一题开始，?units=0.3,0.4 几件事一起，里面有听力题的也混在一处
 */
import { useMemo, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { UNITS } from '../content';
import { common, phrases, practice } from '../copy';
import { answered } from '../engine';
import { back } from '../router';
import { quizOrder, quizPool, quizzesOf, type Card, type Quiz, type QuizPick } from '../steps/cards';
import { Deal } from '../steps/Deal';
import { Look } from '../steps/Look';
import { shuffle } from '../steps/options';
import { useSalt } from '../steps/qz';
import { StillOn } from '../steps/show';
import { useUnits, withUnits } from '../steps/useUnits';
import { getLearn, update, useLearn } from '../store';
import type { BankItem, Learn, Level } from '../types';
import { Btn, Failed, LevelTag, Link, Loading, Task } from '../ui';
import { Empty, Missing } from './ca-kit';

const words = practice.quiz;
/** 直接开始做：of 是哪一种，「*」是混着来 */
export const bankPath = (id: string, group = '*', ids: string[] = []) => withUnits(`/unit/${id}/bank?of=${encodeURIComponent(group)}`, ids);
/** 以前做过没有。听力题和题库的记录分开存，编号不会撞 */
const was = (l: Learn, id: string) => l.tests[id] ?? l.bank[id];
const record = (c: Card, lv: Level, ok: boolean, ms: number) => update((l) => answered(l, /-T\d+$/.test(c.id) ? { kind: 'check', answers: [{ test: c.id, lv, ok }] } : { kind: 'bank', answers: [{ item: c.id, ok, ms }] }, Date.now()));

/** 做题的两个地址是同一页：只有听力题的直接开始，有题库的先挑。start：从搜索、手帐点进来的那一题 */
export default function QuizPage({ id }: { id: string }) {
  const { ids, units, failed, retry, q } = useUnits(id), of = q.get('of'), at = q.get('at'), all = useMemo(() => units && quizzesOf(units, words.groupOf), [units]);
  if (!ids.length) return <Missing />;
  const close = () => back(`/unit/${id}`), sub = ids.length > 1 ? phrases.several(UNITS[ids[0]].name, ids.length) : UNITS[ids[0]].name;
  if (!all) return <Task title={words.title} sub={sub} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
  if (!all.length) return <Task title={words.title} sub={sub} closeIcon="back" onClose={close}><Empty to={`/unit/${ids[0]}`} label={common.back} onGo={close}>{words.empty}</Empty></Task>;
  const from = all.find((x) => x.id === `${ids[0]}-${at}`)?.id ?? null, tests = units!.every((u) => !u.bank.length);
  if (tests || from || of === '*' || all.some((x) => x.group === of)) return <Look><Run key={`${ids}/${of}/${at}`} all={all} tests={tests} of={tests ? '*' : of ?? '*'} from={from} sub={sub} close={tests || from ? close : () => back(withUnits(`/unit/${id}/bank`, ids))} /></Look>;
  return <Pick id={id} ids={ids} all={all} sub={sub} close={close} />;
}

/** 上次挑的怎么做，存在这台设备上，几处共用 */
const KEY = 'kiwari.quiz', ALL: QuizPick = { modes: [], wrong: false };
const saved = (): QuizPick => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as QuizPick | null; return x ? { modes: Array.isArray(x.modes) ? x.modes : [], wrong: x.wrong === true } : ALL; } catch { return ALL; } };
const save = (p: QuizPick) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 存不了，下次从全部开始 */ } };
const MODES = Object.keys(words.modes) as BankItem['mode'][];
/** 这一处没有他挑过的那种做法时，当没挑 */
const fit = (all: Quiz[], p: QuizPick): QuizPick => ({ ...p, modes: p.modes.filter((m) => all.some((q) => q.mode === m)) });

function Pick({ id, ids, all, sub, close }: { id: string; ids: string[]; all: Quiz[]; sub: string; close: () => void }) {
  const learn = useLearn(), [pick, set] = useState(() => fit(all, saved())), solved = (x: string) => !!was(learn, x)?.last;
  const put = (p: QuizPick) => { set(p); save(p); }, pool = quizPool(all, solved, pick), modes = MODES.filter((m) => all.some((q) => q.mode === m)), wrong = quizPool(all, solved, { ...pick, wrong: true }).length;
  const groups = useMemo(() => { const m = new Map<string, { ids: string[]; lv: Level }>(); for (const q of pool) { const g = m.get(q.group); if (g) g.ids.push(q.id); else m.set(q.group, { ids: [q.id], lv: q.lv }); } return [...m]; }, [pool]);
  return (
    <Task title={words.title} sub={sub} closeIcon="back" onClose={close} foot={pool.length ? <><StillOn /><Link className="btn primary wide" to={bankPath(id, '*', ids)}>{words.start(pool.length)}</Link></> : undefined}>
      <div className="bp">
        <div className="qz-chips" role="group" aria-label={words.modesLabel}>
          {modes.length > 1 ? modes.map((m) => { const on = pick.modes.includes(m); return <button key={m} type="button" className="qz-chip" aria-pressed={on} onClick={() => put({ ...pick, modes: on ? pick.modes.filter((x) => x !== m) : [...pick.modes, m] })}>{on ? <Check size={16} aria-hidden="true" /> : null}{words.modes[m]}</button>; }) : null}
          {pick.wrong || wrong < quizPool(all, solved, { ...pick, wrong: false }).length ? <button type="button" className="qz-chip" aria-pressed={pick.wrong} onClick={() => put({ ...pick, wrong: !pick.wrong })}>{pick.wrong ? <Check size={16} aria-hidden="true" /> : null}{words.unsolved}<small>{wrong}</small></button> : null}
        </div>
        {pool.length ? <><h2 className="qz-h">{words.groups}</h2><div className="bp-list">{groups.map(([name, { ids: xs, lv }]) => { const did = xs.filter((x) => was(learn, x)); return (
          <Link key={name} className="bp-row" to={bankPath(id, name, ids)}><span><strong>{name}</strong><small>{words.count(xs.length, did.length, did.filter(solved).length)}</small></span><LevelTag lv={lv} /><ChevronRight size={20} aria-hidden="true" /></Link>
        ); })}</div></> : <div className="bp-none"><p>{words.none}</p><Btn style={{ marginTop: 14 }} onClick={() => put(ALL)}>{words.everything}</Btn></div>}
      </div>
    </Task>
  );
}

function Run({ all, tests, of, from, sub, close }: { all: Quiz[]; /** 全是听力题：照编好的先后，从没做过的那题开始 */ tests: boolean; of: string; from: string | null; sub: string; close: () => void }) {
  const salt = useSalt(), learn = useLearn();
  // 混着来的先打乱，不然同一种挨着出，答案一猜就中。做的时候记录变了也不重排
  const [{ cards, start }] = useState(() => {
    const l = getLearn(), make = (xs: Quiz[]) => xs.map((q) => { const c = q.card(salt); return of === '*' ? c : { ...c, group: undefined }; });
    if (tests) return { cards: make(all), start: Math.max(0, all.findIndex((q) => (from ? q.id === from : !was(l, q.id)))) };
    const solved = (id: string) => !!was(l, id)?.last, pool = quizPool(all, solved, from ? ALL : fit(all, saved()), of), some = pool.length ? pool : quizPool(all, solved, ALL, of);
    const xs = quizOrder(of === '*' ? shuffle(some, salt) : some, (id) => was(l, id));
    return { cards: make(from ? [...xs.filter((q) => q.id === from), ...xs.filter((q) => q.id !== from)] : xs), start: 0 };
  });
  const lv = useMemo(() => new Map(all.map((q) => [q.id, q.lv])), [all]), main = tests || of === '*';
  return <Deal title={tests ? words.title : main ? sub : of} sub={tests ? sub : words.title} cards={cards} start={start} was={(id) => was(learn, id)?.last} onClose={close} onAnswer={(c, ok, ms) => record(c, lv.get(c.id)!, ok, ms)} />;
}
