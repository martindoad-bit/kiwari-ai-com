// 【系统：页·句子】先读 docs/系统.md。
/** 复习句子 /lines/go：今天轮到的，200 句里的和他自己收来的，最可能忘了的在前，一组二十个。今天的做完了还想做（?more=1，或者「再来一组」），往排到后面几天的里头拿。题的样子、一组怎么走是【答题】的；这里只排好、记下来。叉、「结束练习」，从哪来回哪去 */
import { useEffect, useState } from 'react';
import { common, sentences as words } from '../copy';
import { daysOf, mark } from '../memory';
import { Empty } from '../pages/ca-kit';
import { GROUP, Run, today } from '../quiz';
import { back, usePath } from '../router';
import { getLearn, getMem, useLearn, useMem } from '../store';
import { useSpend } from '../time';
import { Loading, Task } from '../ui';
import { again, ask, dues, getOwn, type All, type Phrases, type Q } from '.';
import { queue, useLines } from './parts';

const close = () => back('/lines');
export function LinesGo() {
  const { all, wait } = useLines();
  return all ? <Walk base={all} /> : <Task title={words.run.review} onClose={close}>{wait}</Task>;
}

function Walk({ base }: { base: Phrases }) {
  const [round, setRound] = useState<{ qs: Q[]; all: All; seed: string; away: boolean } | null>(null), extra = new URLSearchParams(usePath().split('?')[1] ?? '').get('more') === '1', mem = useMem(), learn = useLearn();
  /** 今天还剩几句；连排到后面几天的，一共几句 */
  const left = round ? queue(learn, mem, round.all, today()).length : 0, rest = round ? dues(mem, round.all, today()).length : 0;
  /** 排一组：今天的还有，接着今天的；没有了，他还要做，往后面几天的拿。他自己收来的，题要现备。不方便出声的，说的题由【答题】换成拼句，点回来还是说 */
  const deal = async (more = extra) => {
    const day = today(), own = await getOwn(getLearn(), getMem(), day, base), all = { ...base, own }, b = getMem(), seed = Math.random().toString(36).slice(2), now = queue(getLearn(), b, all, day);
    setRound({ qs: (now.length || !more ? now : dues(b, all, day)).slice(0, GROUP).flatMap((id) => ask(id, all, b, seed) ?? []), all, seed, away: own.away.length > 0 });
  };
  useEffect(() => { void deal(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useSpend(round?.qs.length ? 'quiz' : null);
  if (!round?.qs.length) return <Task title={words.run.review} onClose={close}>{round ? <Empty to="/lines" label={common.back} onGo={close} title>{round.away ? words.off : words.none}</Empty> : <Loading />}</Task>;
  return <Run title={words.run.review} qs={round.qs} kana={learn.prefs.kana} left={left} onClose={close} onMore={rest ? () => void deal(true) : undefined}
    gap={(q, g) => daysOf(q.id, g, q.k)} again={(q) => again(q, round.all, `${round.seed}/${q.k}`) ?? q} onGrade={(q, g) => mark(q.id, g, q.k)} />;
}
