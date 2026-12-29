// 【系统：页·单词】先读 docs/系统.md。
/** 复习单词 /words/go：只有单词，今天轮到的，最该复习的在前，一组二十个。今天哪些、最多几个，听【进度】的 todays；今天的做完了还想做，接着做排在后面几天的。题的样子、一组怎么走是【答题】的；这里只排好、记下来。叉、「结束练习」，从哪来回哪去 */
import { useEffect, useState } from 'react';
import { canSay } from '../audio';
import { due as dueWords, vocab as words } from '../copy';
import { daysOf, mark } from '../memory';
import { Empty } from '../pages/ca-kit';
import { todays, useProgress } from '../progress';
import { GROUP, isQuiet, Run, today } from '../quiz';
import { back } from '../router';
import { getLearn, getMem, useLearn, useMem } from '../store';
import { useSpend } from '../time';
import { Loading, Task } from '../ui';
import { again, ask, idOf, type Q, type Saying, type Vocab } from '.';
import { useVocab } from './parts';

const close = () => back('/words');
export function WordsGo() {
  const { all, wait } = useVocab();
  return all ? <Walk all={all} /> : <Task title={words.run.review} onClose={close}>{wait}</Task>;
}

function Walk({ all }: { all: Vocab }) {
  const [round, setRound] = useState<{ qs: Q[]; can(p: Saying): boolean; seed: string } | null>(null), learn = useLearn(), mem = useMem(), left = useProgress().due.words, behind = todays(learn, mem, today(), Infinity).words.length;
  /** 排一组。more：今天的做完了，拿排在后面的。有要靠手机念的，先问清楚手机会不会念日语：不会的不出听音 */
  const deal = async (more = false) => {
    const b = getMem(), ids = todays(getLearn(), b, today(), more ? Infinity : 0).words.map(idOf).filter((id) => Object.hasOwn(all.words, id)).slice(0, GROUP), quiet = isQuiet(), phone = !quiet && ids.some((id) => !all.words[id].recording) && await canSay();
    const can = (p: Saying) => !quiet && (!!p.recording || phone), seed = Math.random().toString(36).slice(2); setRound({ qs: ids.flatMap((id) => ask(id, all, b, seed, { can }) ?? []), can, seed });
  };
  useEffect(() => { void deal(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useSpend(round?.qs.length ? 'quiz' : null);
  if (!round?.qs.length) return <Task title={words.run.review} onClose={close}>{round ? <Empty to="/words" label={dueWords.go} onGo={close} title>{words.none}</Empty> : <Loading />}</Task>;
  return <Run title={words.run.review} qs={round.qs} kana={learn.prefs.kana} left={left} onClose={close} onMore={behind ? () => void deal(!left) : undefined}
    gap={(q, g) => daysOf(q.id, g, q.k)} again={(q) => again(q, all, `${round.seed}/${q.k}`, { can: round.can }) ?? q} onGrade={(q, g) => mark(q.id, g, q.k)} />;
}
