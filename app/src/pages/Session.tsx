/** 一组练习：引擎说下一步做什么，这里负责换步骤、存进度、最后给小结。 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Volume2 } from 'lucide-react';
import { type Half, type Line, type Pending, type Session as Run, type Step, type StepResult, type Talk, type Unit } from '../types';
import { UNITS, getUnit, sceneOf, unitOf } from '../content';
import { LACK } from '../engine/pick';
import { applyResult, nextStep, progress, startSession, suggest, summary, where, type Summary, type Where } from '../engine';
import { chooseUnit, endSession, getLearn, loadSession, saveSession, update, useLearn } from '../store';
import { playOne, preload, rateOf, stopAll, usePlaying } from '../audio';
import { Btn, Failed, IconBtn, Loading, Task, UnitIcon, Words, Zh } from '../ui';
import { back, replace } from '../router';
import ListenStep, { type After } from '../steps/ListenStep';
import SpeakStep from '../steps/SpeakStep';
import QuickStep from '../steps/QuickStep';
import CheckStep from '../steps/CheckStep';
import BankStep from '../steps/BankStep';
import { ClipRows, Main, cx, enough } from '../steps/practice';
import { halfFits, levelText, nothingDone, sumText, talkFits } from '../steps/practice-rules';
import { useKept } from './ca-kit';
import './Session.css';

/** 上次没做完的接着做；换了小节，或没有存着的，就新开一组 */
function begin(): Run | null {
  const l = getLearn(); const saved = loadSession();
  if (saved && UNITS[saved.unit] && (!l.unit || saved.unit === l.unit)) return saved;
  return l.unit && UNITS[l.unit] ? startSession(l, l.unit, Date.now()) : null;
}
/** 这一步没法做（内容读不出来、录音坏了）时的空结果，只往下走，不记进学习记录 */
const blank = (s: Step): StepResult => {
  switch (s.kind) {
    case 'listen': return { kind: 'listen', clip: s.clip, feel: 1, aided: true, skipped: true };
    case 'speak': return { kind: 'speak', clip: s.clip, spoke: 0, said: [], skipped: true };
    default: return { kind: s.kind, answers: [] };
  }
};
/** 这一步一进来就要放的录音，提前读好 */
const soundsOf = (s: Step, u: Unit): string[] => {
  const said = (rs: (string | undefined)[]) => rs.filter((r): r is string => !!r);
  if (s.kind === 'quick') return said(s.items.slice(0, 2).map((q) => u.asks.find((a) => a.id === q.ask)?.variants[q.variant]?.recording));
  if (s.kind === 'check') return said(s.tests.slice(0, 1).map((id) => u.tests.find((t) => t.id === id)?.listen.recording));
  if (s.kind === 'bank') return [];
  const c = u.clips.find((x) => x.id === s.clip);
  return !c ? [] : s.kind === 'listen' ? [c.track.path] : c.lines.slice(0, 2).map((l) => l.recording);
};

interface Now { step: Step; unit: Unit; home: Unit; n: number; at: Where; /** 答题答到一半的，接着做 */ half?: Half; /** 说到一半的，接着说 */ talk?: Talk }
interface Ended { run: Run; sum: Summary }

export default function Session() {
  const [n, setN] = useState(0);
  const [first] = useState(begin);
  const [run, setRun] = useState<Run | null>(first);
  /** 小结记在这一条浏览记录里：从小结点进一段再返回，还是小结，不会自己又开一组 */
  const [ended, setEnded] = useKept<Ended | null>('prEnd', null);
  useEffect(() => { if (!first && !ended) replace('/'); }, [first]); // eslint-disable-line react-hooks/exhaustive-deps
  const again = () => { const l = getLearn(); if (!l.unit) { replace('/'); return; } const s = startSession(l, l.unit, Date.now()); setEnded(null); setRun(s); setN(n + 1); };
  if (ended) return <Done {...ended} again={again} />;
  return run ? <Running key={n} from={run} onEnd={setEnded} /> : null;
}

function Running({ from, onEnd }: { from: Run; onEnd: (e: Ended) => void }) {
  const learn = useLearn();
  const [run, setRun] = useState<Run>(() => { const { pending: _, ...rest } = from; return rest; });
  /** 选了懂没懂、还没点下一步的，或者答题、说一段做到一半的。跟着这一组一起存，走到下一步就不要了 */
  const picked = useRef<Pending | Half | Talk | undefined>(from.pending);
  const move = (next: Run) => { picked.current = undefined; saveSession(next); setRun(next); };
  const [now, setNow] = useState<Now | null>(null);
  const [bad, setBad] = useState<Step | 'home' | null>(null);
  const [slow, setSlow] = useState(false);
  const [tries, retry] = useState(0);

  // 组里走一步，就问引擎下一步；内容没读完之前，上一步的画面留着，不闪白
  useEffect(() => {
    let on = true;
    const t = window.setTimeout(() => on && setSlow(true), 400);
    setBad(null);
    void (async () => {
      let home: Unit;
      try { home = await getUnit(run.unit); } catch { if (on) setBad('home'); return; }
      if (!on) return;
      const kept = picked.current, half = kept && 'answers' in kept && halfFits(kept, home) ? kept : undefined, talk = kept && 'marks' in kept && talkFits(kept, home) ? kept : undefined;
      const step = half?.step ?? talk?.step ?? nextStep(getLearn(), run, home, Date.now());
      if (!step) {
        endSession(); onEnd({ run, sum: summary(getLearn(), run, Date.now()) });
        return;
      }
      let unit: Unit;
      try { unit = await getUnit(step.unit); } catch { if (on) setBad(step); return; }
      if (!on) return;
      if (!half && !talk && !(step.kind === 'listen' && kept && 'clip' in kept && kept.clip === step.clip)) picked.current = undefined;
      saveSession({ ...run, pending: picked.current });
      setNow({ step, unit, home, n: run.done.length, half, talk, at: where(getLearn(), run, home, step, Date.now()) });
      preload(soundsOf(step, unit));
    })().finally(() => { clearTimeout(t); if (on) setSlow(false); });
    return () => { on = false; clearTimeout(t); };
  }, [run, tries]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback((cur: Now, result: StepResult) => {
    stopAll();
    let next: Run | null = null;
    update((l) => { const r = applyResult(l, run, cur.step, result, cur.unit, Date.now()); next = r.session; return r.learn; });
    if (next) move(next);
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 跳过：只记「这一步过了」，不动学习记录 */
  const skip = (step: Step) => { stopAll(); move({ ...run, done: [...run.done, { step, result: blank(step) }] }); };

  const close = () => { stopAll(); back('/'); };
  const title = UNITS[run.unit]?.name ?? '练习';

  if (bad) {
    return (
      <Task title={title} onClose={close}>
        <Failed retry={() => { setBad(null); retry(tries + 1); }} />
        {bad !== 'home' ? <Btn kind="text" className="pr-skip" onClick={() => skip(bad)}>跳过</Btn> : null}
      </Task>
    );
  }
  if (!now) return <Task title={title} onClose={close}>{slow ? <Loading /> : null}</Task>;

  const { step, unit, home } = now;
  const common = { unit, learn, progress: now.at, onClose: close, onDone: (r: StepResult) => finish(now, r) };
  const after = (r: StepResult): After => {
    const x = applyResult(learn, run, step, r, unit, Date.now());
    const s = nextStep(x.learn, x.session, home, Date.now());
    if (s && s.unit === home.id) preload(soundsOf(s, home)); // 选完就先读下一步的录音，点过去马上有声音
    return s?.kind === 'listen' ? (r.kind === 'listen' && s.clip === r.clip ? 'slow' : 'listen') : s?.kind === 'speak' && r.kind === 'listen' && s.clip === r.clip ? 'speak' : 'other';
  };
  const key = `${run.startedAt}-${now.n}`;
  const keepIt = (x: Pending | Half | Talk) => { picked.current = x; saveSession({ ...run, pending: x }); };
  const listened = picked.current && 'clip' in picked.current ? picked.current : undefined;
  /** 答到一半的，只有跟这一步是同一种题才给 */
  const halfway = <K extends Half['step']['kind']>(kind: K) => ({ half: now.half?.step.kind === kind ? now.half as unknown as Half<K> : undefined, onHalf: (x: Half<K>) => keepIt(x as unknown as Half) });
  const before = run.done.at(-1), prev = before?.result;
  /** 上一步全说出来了，是自己走到这里的：这一步别一进来就出声 */
  const stop = before?.step.kind === 'speak' && before.step.from === 'review' && prev?.kind === 'speak' && !prev.skipped && prev.said.length === prev.total;
  let body: ReactNode;
  switch (step.kind) {
    case 'listen': body = <ListenStep key={key} step={step} {...common} after={after} onSkip={() => skip(step)} auto={prev?.kind === 'listen' && prev.clip === step.clip}
      picked={listened} onPick={keepIt} />; break;
    case 'speak': body = <SpeakStep key={key} step={step} {...common} talk={now.talk} onTalk={keepIt} />; break;
    case 'quick': body = <QuickStep key={key} step={step} {...common} {...halfway('quick')} stop={stop} />; break;
    case 'check': body = <CheckStep key={key} step={step} {...common} {...halfway('check')} stop={stop} />; break;
    case 'bank': body = <BankStep key={key} step={step} {...common} {...halfway('bank')} />; break;
  }
  return (
    <>
      {body}
      {slow ? <p className="pr-slow" role="status">加载中…</p> : null}
    </>
  );
}

/* ---------- 小结 ---------- */
function Done({ run, sum, again }: { run: Run; sum: Summary; again: () => void }) {
  const learn = useLearn();
  const head = UNITS[run.unit];
  const done = progress(learn, head).done;
  const others = useMemo(() => (done ? suggest(learn, Date.now(), 2).filter((u) => u.id !== run.unit) : []), [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const bad = useLines(sum.unsaid), good = useLines(sum.said);
  // 同一句在别的段落里没说好的，只列在「还没说好的」里；长一点的句子更值得留下来看，放前面
  const said = good.filter((s) => !bad.some((x) => x.line.ja === s.line.ja)).sort((a, b) => b.line.ja.length - a.line.ja.length);
  const box = useRef<HTMLHeadingElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  /** 主按钮正好出现在上一步按钮的位置，连点的第二下不算 */
  const [born] = useState(() => performance.now());
  const calm = (f: () => void) => () => { if (performance.now() - born > 400) { stopAll(); f(); } };

  const home = () => { stopAll(); replace('/'); };
  const facts: [string, string][] = [];
  if (sum.alone[1]) facts.push(['不看中文说', `${sum.alone[1]} 句，说得出 ${sum.alone[0]} 句`]);
  if (sum.quick[1]) facts.push(['一问一答', `${sum.quick[1]} 句，对 ${sum.quick[0]} 句`]);
  if (sum.check[1]) facts.push(['自测', `${sum.check[1]} 题，对 ${sum.check[0]} 题`]);
  if (sum.bank[1]) facts.push(['题库', `${sum.bank[1]} 题，对 ${sum.bank[0]} 题`]);
  /** 能听更难的一档了，是第一眼看到的；往下退了，放到最后说一句 */
  const level = head.clips.length ? levelText(sum.from, sum.to) : null, up = sum.up ? level : null;
  const rows = (ids: string[]) => ids.map((id) => ({ id }));
  const change = (id: string) => { stopAll(); chooseUnit(id); again(); };

  const plain = <div className="pair"><Btn onClick={home}>回首页</Btn><Main onClick={calm(again)}>再来一组</Main></div>;
  const foot = done && others.length
    ? <><Main className="wide" onClick={calm(() => change(others[0].id))}>去练「{others[0].name}」</Main><div className="pair"><Btn onClick={home}>回首页</Btn><Btn onClick={() => { stopAll(); again(); }}>再来一组</Btn></div></>
    : plain;
  if (nothingDone(sum)) return (
    <Task title={head.name} onClose={home} foot={plain}>
      <div className="pr-sum"><h1 className="h1" tabIndex={-1} ref={box}>这次没练成</h1><p className="muted">录音没放出来，看看网络再试</p></div>
    </Task>
  );
  return (
    <Task title={head.name} onClose={home} foot={foot}>
      <div className="pr-sum">
        <h1 className="h1" tabIndex={-1} ref={box}>这一组练完了</h1>
        {up ? <p className="pr-up">{up}</p> : null}
        <p className="muted">{sumText(sum).map((x, i, all) => <span key={x}>{x}{i < all.length - 1 ? '，' : ''}</span>)}</p>
      </div>
      {sum.won.length ? <section className="stack" style={{ gap: 8 }}><h2 className="h3">以前没全懂，今天全懂了</h2><ClipRows rows={rows(sum.won)} /></section> : null}
      {done ? <p className="pr-level">{enough(head.type)}</p> : null}
      <Lines title="还没说好的" rows={bad} />
      <Lines title="今天说过的" rows={said} />
      {sum.next ? <section className="stack" style={{ gap: 8 }}><h2 className="h3">明天先听这一段</h2><ClipRows rows={[{ id: sum.next.clip, sub: LACK[sum.next.lack] }]} /></section> : null}
      {facts.length ? <dl className="card pr-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null}
      {level && sum.to < sum.from && !done ? <p className="pr-level">{level}</p> : null}
      {done && others.length > 1 ? (
        <section className="stack" style={{ gap: 8 }}>
          <h2 className="h3">也可以练这些</h2>
          {others.slice(1).map((u) => <button key={u.id} type="button" className="card pr-pick" onClick={() => change(u.id)}><UnitIcon head={u} /><span><small>{sceneOf(u.id)?.name}</small><strong><Zh>{u.name}</Zh></strong></span></button>)}
        </section>
      ) : null}
    </Task>
  );
}

interface Said { key: string; line: Line; rate: (speed: number) => number }
/** 按段落和第几句，找到台词。一样的只留一句 */
function useLines(list: Summary['said']): Said[] {
  const [out, set] = useState<Said[]>([]);
  useEffect(() => {
    let on = true;
    void Promise.all(list.map(async ({ clip, line }): Promise<Said | null> => {
      try {
        const c = (await getUnit(unitOf(clip))).clips.find((x) => x.id === clip); const l = c?.lines[line];
        return c && l ? { key: `said-${clip}-${line}`, line: l, rate: (s) => rateOf(c, true, s) } : null;
      } catch { return null; }
    })).then((all) => {
      if (!on) return;
      const uniq = new Map<string, Said>();
      for (const s of all) if (s && !uniq.has(s.line.ja)) uniq.set(s.line.ja, s);
      set([...uniq.values()]);
    });
    return () => { on = false; };
  }, [list]);
  return out;
}
/** 小结里的一列句子：先列 3 句，多的点开再看 */
const FEW = 3;
function Lines({ title, rows }: { title: string; rows: Said[] }) {
  const { kana, speed } = useLearn().prefs, playing = usePlaying();
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <section className="stack" style={{ gap: 8 }}>
      <h2 className="h3">{title}</h2>
      <ul className="card pr-said">{rows.slice(0, all ? undefined : FEW).map(({ key, line, rate }) => (
        <li key={key}><Words p={line} kana={kana} zh /><IconBtn label={`听示范：${line.ja}`} className={cx(playing === key && 'on')} onClick={() => void playOne(line.recording, { key, rate: rate(speed) })}><Volume2 size={20} /></IconBtn></li>
      ))}
        {!all && rows.length > FEW ? <li className="more"><Btn kind="text" onClick={() => setAll(true)}>再看 {rows.length - FEW} 句</Btn></li> : null}
      </ul>
    </section>
  );
}
