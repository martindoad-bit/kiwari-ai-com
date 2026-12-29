/**
 * 复习的一组 /review/go：单词、200 句、他自己收来的混着排，一组二十个，做完了还有就能接着来。题的样子、一组怎么走是【答题】的，这里只排好、记下来。
 * 答一个记一个：停在哪都算数，回去写的就是剩下的。
 */
import { useEffect, useState } from 'react';
import { canSay } from '../audio';
import { common, due as words, sentences, vocab } from '../copy';
import { dayNo } from '../engine/day';
import { gap, next } from '../memory';
import { Run, type Grade, type Q } from '../quiz';
import { reviewed } from '../review';
import { back } from '../router';
import { getLearn, getMem, update, updateMem, useLearn } from '../store';
import { useSpend } from '../time';
import { Failed, Loading, Task } from '../ui';
import { useOnline } from '../world/saved';
import { Empty } from './ca-kit';
import { againOf, roundOf, stockOf, type Deal, type Round, type Stock } from './ReviewStock';

const today = () => dayNo(Date.now()), close = () => back('/review');
/** 记一回：哪天再来（记忆曲线），和原来那一问（图鉴的花、星，对话里的「没听懂」跟着变） */
function mark(q: Q, g: Grade) {
  const now = Date.now(); updateMem((b) => { const was = b.items[q.id], got = next(was, g, dayNo(now), q.k); return got === was ? b : { ...b, items: { ...b.items, [q.id]: got } }; });
  update((l) => reviewed(l, q, g, now));
}
interface Now extends Round, Pick<Deal, 'seed' | 'can'> { stock: Stock }
async function dealt(): Promise<Now> {
  const learn = getLearn(), mem = getMem(), day = today(), stock = await stockOf(learn, mem, day), seed = Math.random().toString(36).slice(2);
  // 有要靠手机念的，先问清楚手机会不会念日语：不会的，不考听音
  const deal = (phone: boolean) => { const can: Deal['can'] = (p) => !!p.recording || phone; return { ...roundOf(stock, { learn, mem, day, seed, can }), seed, can, stock }; }, round = deal(true);
  return round.qs.some((q) => !(q.hear ?? q.right).recording) && !(await canSay()) ? deal(false) : round;
}

export default function ReviewGo() {
  const [now, set] = useState<Now | null>(null), { kana } = useLearn().prefs, online = useOnline(), some = !!now?.qs.length, off = !!now && !some && now.left > 0;
  const deal = () => { void dealt().then(set); }, retry = () => { set(null); deal(); };
  useEffect(deal, []);
  // 没网读不到的，网回来了自己再读一次
  useEffect(() => { if (online && off) retry(); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  useSpend(some ? 'quiz' : null);
  if (!now || !some) return (
    <Task title={words.run} onClose={close}>
      {!now ? <Loading /> : off ? <Failed retry={retry} text={online ? undefined : now.stock.vocab ? sentences.off : vocab.off} /> : <Empty to="/review" label={common.back} onGo={close} title>{words.none}</Empty>}
    </Task>
  );
  return <Run title={words.run} qs={now.qs} kana={kana} left={now.left} onClose={close} onMore={now.left ? deal : undefined} again={(q) => againOf(now.stock, q, now)} gap={(q, g) => gap(getMem().items[q.id], g, today())} onGrade={mark} />;
}
