// 【系统：页·起点】先读 docs/系统.md。
/**
 * 找起点（/start）：先说清要做什么 → 一句一题 → 从难度几开始。
 * 不是考试：答完不判对错、不出答案，也不报答对了几句。知道对错会紧张，后面的题也会漏线索。
 * 接着问哪一句、落在哪一档，都听 src/grade 的；这里只管摆出来、出声、记下来。
 * 回哪去：叉、第一屏的「跳过」，从哪来回哪去；做完了点「开始」，回首页。叉掉的不记，下回还是从头听。
 */
import { useEffect, useMemo, useState } from 'react';
import { hush, preload, stopOthers } from '../audio';
import { stepOf } from '../play/level';
import { back, up } from '../router';
import { getLearn, setPrefs, useLearn } from '../store';
import { useSpend } from '../time';
import { EG, landing, nextStart, shift, startAt, type Answer, type Step } from '.';
import { About } from './About';
import { Hear } from './Hear';
import { Land } from './Land';
import './pages.css';

/** 听到一半点了「跳过」，从几档开始。不到三句看不出什么（对一句可能是蒙的），当没听过，照原来的。连对三句 landing 会往上猜到没问过的那档：没听懂过那么难的，不从那儿开始 */
export function cutAt(answers: Answer[], was: Step): Step {
  if (answers.length < 3) return was;
  const at = landing(answers), got = startAt().filter((q) => answers.some((a) => a.ok && a.id === q.id)).map((q) => q.step);
  return got.length ? Math.min(at, Math.max(...got)) as Step : at;
}
/** 定在这一档，要记什么。口语没定过的，跟着写低一档：听得懂的不一定说得出 */
export const marksOf = (at: Step, sayToo: boolean): { grade: Step; sayGrade?: Step } => (sayToo ? { grade: at, sayGrade: shift(at, -1) } : { grade: at });

export function Start() {
  /** 进来的时候在几档，听、说各自定过没有 */
  const [was] = useState(() => { const p = getLearn().prefs; return { at: stepOf(p), set: p.grade !== undefined, say: p.sayGrade !== undefined }; });
  const [seed] = useState(() => Math.floor(Math.random() * 60)), [answers, setAnswers] = useState<Answer[]>([]), [on, setOn] = useState<'about' | 'hear' | 'land'>('about'), [at, setAt] = useState(was.at);
  const next = useMemo(() => nextStart(answers, seed), [answers, seed]), q = 'q' in next ? next.q : null;
  const { kana } = useLearn().prefs;
  useSpend(on === 'hear' ? 'quiz' : null);
  useEffect(() => () => { hush(); stopOthers(); }, []);
  // 这一句，和答完可能接的那两句，先取好
  useEffect(() => { if (q) preload([q, ...[true, false].flatMap((ok) => { const x = nextStart([...answers, { id: q.id, ok }], seed); return 'q' in x ? [x.q] : []; })].map((x) => x.hear.recording)); }, [q, answers, seed]);
  useEffect(() => { if (on === 'land') preload([EG[at].recording]); }, [on, at]);

  const keep = (step: Step) => { setAt(step); setPrefs(marksOf(step, !was.say)); }, land = (step: Step) => { keep(step); setOn('land'); }, close = () => back('/');
  const answer = (id: string, ok: boolean) => { const xs = [...answers, { id, ok }], x = nextStart(xs, seed); setAnswers(xs); if ('at' in x) land(x.at); };

  if (on === 'about') return <About at={was.at} fresh={!was.set} onGo={() => setOn('hear')} onSkip={() => { if (!was.set) keep(was.at); close(); }} onClose={close} />;
  if (on === 'hear' && q) return <Hear key={q.id} q={q} n={answers.length + 1} onAnswer={(ok) => answer(q.id, ok)} onSkip={() => land(cutAt(answers, was.at))} onClose={close} />;
  return <Land at={at} kana={kana} onPick={keep} onDone={() => up('/')} onClose={close} />;
}
