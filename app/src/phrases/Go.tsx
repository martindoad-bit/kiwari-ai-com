// 【系统：页·句子】先读 docs/系统.md。
/** 复习句子 /lines/go：200 句里到日子的，和他自己收来的，最可能忘了的在前，一组二十个。题的样子、一组怎么走是【答题】的；这里只排好、记下来。叉、「结束练习」，从哪来回哪去 */
import { useEffect, useState } from 'react';
import { common, sentences as words } from '../copy';
import { daysOf, mark } from '../memory';
import { Empty } from '../pages/ca-kit';
import { GROUP, isQuiet, Run, today } from '../quiz';
import { back } from '../router';
import { getLearn, getMem, useLearn, useMem } from '../store';
import { useSpend } from '../time';
import { Loading, Task } from '../ui';
import { again, ask, getOwn, type All, type Phrases, type Q } from '.';
import { queue, useLines } from './parts';

const close = () => back('/lines');
export function LinesGo() {
  const { all, wait } = useLines();
  return all ? <Walk base={all} /> : <Task title={words.run.review} onClose={close}>{wait}</Task>;
}

function Walk({ base }: { base: Phrases }) {
  const [round, setRound] = useState<{ qs: Q[]; all: All; seed: string; away: boolean } | null>(null), mem = useMem(), { kana } = useLearn().prefs, left = round ? queue(mem, round.all, today()).length : 0;
  /** 排一组。他自己收来的，题要现备。先点了「不方便出声」的，说的题直接出成拼句，题目也写着拼；答到一半才点的，由【答题】换 */
  const deal = async () => {
    const day = today(), own = await getOwn(getLearn(), getMem(), day, base), all = { ...base, own }, b = getMem(), seed = Math.random().toString(36).slice(2);
    setRound({ qs: queue(b, all, day).slice(0, GROUP).flatMap((id) => ask(id, all, b, seed, { quiet: isQuiet() }) ?? []), all, seed, away: own.away.length > 0 });
  };
  useEffect(() => { void deal(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useSpend(round?.qs.length ? 'quiz' : null);
  if (!round?.qs.length) return <Task title={words.run.review} onClose={close}>{round ? <Empty to="/lines" label={common.back} onGo={close} title>{round.away ? words.off : words.none}</Empty> : <Loading />}</Task>;
  return <Run title={words.run.review} qs={round.qs} kana={kana} left={left} onClose={close} onMore={left ? () => void deal() : undefined}
    gap={(q, g) => daysOf(q.id, g)} again={(q) => again(q, round.all, `${round.seed}/${q.k}`) ?? q} onGrade={(q, g) => mark(q.id, g, q.k)} />;
}
