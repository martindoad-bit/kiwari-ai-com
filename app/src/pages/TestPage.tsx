/** 自测页 /unit/编号/test：开始 → 答题 → 结果 */
import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { LEVEL_NAME, type Level, type StepResult, type Test, type Unit } from '../types';
import { UNITS } from '../content';
import { back, usePath } from '../router';
import { useUnit } from '../useUnit';
import { update, useLearn } from '../store';
import { applyFree, easedTo } from '../engine';
import { Btn, Failed, Loading, Task } from '../ui';
import CheckStep from '../steps/CheckStep';
import { Choice, MainBtn, MiniPlay, Said, useVoice } from '../steps/qz';
import { Empty, Missing } from './ca-kit';
import { practiceDay } from './qzDate';
import './TestPage.css';

type R = Extract<StepResult, { kind: 'check' }>;
type View = { at: 'start' } | { at: 'run'; ids: string[]; n: number } | { at: 'end'; result: R };

export default function TestPage({ id }: { id: string }) {
  const { unit, failed, retry } = useUnit(UNITS[id] ? id : null);
  const learn = useLearn();
  /** 从搜索点了哪一题进来的：直接做这一题 */
  const from = new URLSearchParams(usePath().split('?')[1] ?? '').get('at');
  const [view, setView] = useState<View>(from ? { at: 'run', ids: [`${id}-${from}`], n: 0 } : { at: 'start' });
  const leave = () => back(`/unit/${id}`);
  if (!UNITS[id]) return <Missing what="没有这一节" />;
  if (!unit) return <Task title="自测" closeIcon="back" onClose={leave}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;

  const save = (r: R) => update((l) => applyFree(l, id, r, unit, Date.now()));
  const run = (ids: string[]) => setView({ at: 'run', ids, n: Date.now() });
  if (view.at === 'run' && view.ids.some((x) => unit.tests.some((t) => t.id === x))) return (
    <CheckStep key={view.n} free unit={unit} learn={learn} step={{ kind: 'check', unit: id, tests: view.ids, why: '' }}
      onDone={(r) => { save(r); setView({ at: 'end', result: r }); }} onPartial={save} onClose={from && !view.n ? leave : () => setView({ at: 'start' })} />
  );
  if (view.at === 'end') return <Result unit={unit} result={view.result} eased={easedTo(learn, id)} speed={learn.prefs.speed} kana={learn.prefs.kana} onAgain={run} onLeave={leave} />;

  const seen = unit.tests.filter((t) => learn.tests[t.id]);
  const bad = seen.filter((t) => !learn.tests[t.id].last), left = unit.tests.filter((t) => !learn.tests[t.id]);
  const at = Math.max(0, ...seen.map((t) => learn.tests[t.id].at));
  return (
    <Task title="自测" sub={unit.name} closeIcon="back" onClose={leave} foot={unit.tests.length ? <>
      {seen.length && left.length ? <MainBtn onClick={() => run(left.map((t) => t.id))}>接着做剩下的 {left.length} 题</MainBtn> : <MainBtn onClick={() => run(unit.tests.map((t) => t.id))}>{seen.length ? '全部再做一遍' : '全部做一遍'}</MainBtn>}
      {bad.length ? <Btn wide onClick={() => run(bad.map((t) => t.id))}>只做错的 {bad.length} 题</Btn> : null}
    </> : undefined}>
      {unit.tests.length ? (
        <div className="qz-intro">
          <h1 className="h1">听一句，选怎么答</h1>
          <p>{unit.tests.length} 题，都是对话里没有的说法</p>
          {seen.length ? (
            <div className="card pad ts-last">
              <h2 className="h3">做过的</h2>
              <p>{seen.length} 题，对 {seen.length - bad.length} 题{seen.length < unit.tests.length ? `，还剩 ${unit.tests.length - seen.length} 题` : ''}</p>
              {at ? <p className="muted small">{practiceDay(at)}</p> : null}
            </div>
          ) : null}
        </div>
      ) : <Empty to={`/unit/${id}`} label="回到这一节" onGo={leave}>这一节没有自测题</Empty>}
    </Task>
  );
}

function Result({ unit, result, eased, speed, kana, onAgain, onLeave }: { unit: Unit; result: R; /** 错得多，退到了哪一档 */ eased: Level | null; speed: number; kana: boolean; onAgain: (ids: string[]) => void; onLeave: () => void }) {
  const voice = useVoice(speed);
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, []);
  const rows = result.answers.flatMap((a) => { const t = unit.tests.find((x) => x.id === a.test); return t ? [{ t, ok: a.ok }] : []; });
  const bad = rows.filter((r) => !r.ok); const good = rows.filter((r) => r.ok);
  return (
    <Task title="自测" sub={unit.name} closeIcon="back" onClose={onLeave} foot={bad.length ? <>
      <MainBtn r={main} onClick={() => onAgain(bad.map((r) => r.t.id))}>再做错的 {bad.length} 题</MainBtn>
      <Btn wide onClick={onLeave}>返回</Btn>
    </> : <MainBtn r={main} onClick={onLeave}>返回</MainBtn>}>
      <h1 className="h1">{rows.length ? `${rows.length} 题，对 ${good.length} 题` : '都看了原文，这次不算'}</h1>
      {eased && bad.length ? <p className="muted">错得多，接下来先听「{LEVEL_NAME[eased]}」的</p> : null}
      {bad.length ? <Group title="没答对的" rows={bad} voice={voice} kana={kana} /> : null}
      {good.length ? <Group title="答对的" rows={good} voice={voice} kana={kana} /> : null}
    </Task>
  );
}

const Group = ({ title, rows, voice, kana }: { title: string; rows: { t: Test; ok: boolean }[]; voice: ReturnType<typeof useVoice>; kana: boolean }) => (
  <section className="qz-info">
    <h2 className="h3">{title}</h2>
    <ul className="card pad qz-list">{rows.map(({ t, ok }) => (
      <li key={t.id} className="qz-item" data-ok={ok}>
        {ok ? <Check size={20} aria-label="对" /> : <X size={20} aria-label="不对" />}
        <Said p={t.listen} kana={kana} zh>{ok ? null : <span className="qz-ans">该选：<b><Choice text={t.correct.ja} ruby={t.correct.ruby} kana={kana} /></b></span>}</Said>
        {t.listen.recording ? <MiniPlay state={voice.stateOf(t.id)} label="听这一句" onPlay={() => void voice.play(t.listen.recording!, t.id)} /> : null}
      </li>
    ))}</ul>
  </section>
);
