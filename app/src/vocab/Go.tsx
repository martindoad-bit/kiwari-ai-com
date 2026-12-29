// 【系统：页·单词】先读 docs/系统.md。
/** 复习单词 /words/go：只有单词，到日子的，最该复习的在前，一组二十个。题的样子、一组怎么走是【答题】的；这里只排好、记下来。叉、「结束练习」，从哪来回哪去 */
import { useEffect, useState } from 'react';
import { canSay } from '../audio';
import { due as dueWords, vocab as words } from '../copy';
import { daysOf, due, mark } from '../memory';
import { Empty } from '../pages/ca-kit';
import { GROUP, isQuiet, Run, today } from '../quiz';
import { back } from '../router';
import { getMem, useLearn, useMem } from '../store';
import { useSpend } from '../time';
import { Loading, Task } from '../ui';
import { again, ask, dues, type Q, type Saying, type Vocab } from '.';
import { useVocab } from './parts';

const close = () => back('/words');
export function WordsGo() {
  const { all, wait } = useVocab();
  return all ? <Walk all={all} /> : <Task title={words.run.review} onClose={close}>{wait}</Task>;
}

function Walk({ all }: { all: Vocab }) {
  const [round, setRound] = useState<{ qs: Q[]; can(p: Saying): boolean; seed: string } | null>(null), mem = useMem(), { kana } = useLearn().prefs, left = dues(mem, all, today(), due).length;
  /** 排一组。有要靠手机念的，先问清楚手机会不会念日语：不会的不出听音 */
  const deal = async () => {
    const b = getMem(), ids = dues(b, all, today(), due).slice(0, GROUP), quiet = isQuiet(), phone = !quiet && ids.some((id) => !all.words[id].recording) && await canSay();
    const can = (p: Saying) => !quiet && (!!p.recording || phone), seed = Math.random().toString(36).slice(2); setRound({ qs: ids.flatMap((id) => ask(id, all, b, seed, { can }) ?? []), can, seed });
  };
  useEffect(() => { void deal(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useSpend(round?.qs.length ? 'quiz' : null);
  if (!round?.qs.length) return <Task title={words.run.review} onClose={close}>{round ? <Empty to="/words" label={dueWords.go} onGo={close} title>{words.none}</Empty> : <Loading />}</Task>;
  return <Run title={words.run.review} qs={round.qs} kana={kana} left={left} onClose={close} onMore={left ? () => void deal() : undefined}
    gap={(q, g) => daysOf(q.id, g)} again={(q) => again(q, all, `${round.seed}/${q.k}`, { can: round.can }) ?? q} onGrade={(q, g) => mark(q.id, g, q.k)} />;
}
