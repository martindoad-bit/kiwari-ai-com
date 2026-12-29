// 【系统：页·单词】先读 docs/系统.md。
/**
 * 单词 /words。最上面一张卡是今天：几个新的、几个要复习的，有到日子的，绿的键是复习，学新的在它下面；复习完了，绿的换成学新的（裁决 140）；都做完了没有绿的。
 * 往下：学到哪了（点开写着怎么算掌握）、每天学几个、十八本词书。返回：从哪来回哪去，直接打开的回首页。
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Info } from 'lucide-react';
import { preload, useCanSay } from '../audio';
import { due as dueCopy, progress, vocab as words } from '../copy';
import { stateOf } from '../memory';
import { Top, useKeepScroll } from '../pages/ca-kit';
import { useProgress } from '../progress';
import { Bar, QuietBtn, SetTag, useDay, useQuiet } from '../quiz';
import { go } from '../router';
import { updateMem, useMem, type MemBox } from '../store';
import { Btn, Link, Pix, Seg, Sheet, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { books, learned, news, type BookRow, type Vocab } from '.';
import { extraFor, resume, unseen, waiting } from './group';
import { cx, useVocab, wake } from './parts';

export function Words() {
  const { all, wait } = useVocab();
  return <main className="page vc-page"><Top title={words.title} to="/" />{all ? <Page all={all} /> : wait}</main>;
}

function Page({ all }: { all: Vocab }) {
  useKeepScroll();
  const b = useMem(), day = useDay(), rows = useMemo(() => books(b, all, stateOf), [b, all]), [daily, setDaily] = useState(false);
  const next = useMemo(() => unseen(b, all, day).slice(0, 3).map((id) => all.words[id]), [b, all, day]), learn = (more?: boolean) => { wake(next); go(more ? '/words/learn?more=1' : '/words/learn'); };
  // 点了马上就有：头几个词的声音先读好
  useEffect(() => { const t = setTimeout(() => preload(next.flatMap((w) => w.recording ?? [])), 250); return () => clearTimeout(t); }, [next]);
  const core = rows.filter((r) => r.core), rest = rows.filter((r) => !r.core), sum = (f: (r: BookRow) => number) => rows.reduce((n, r) => n + f(r), 0), total = sum((r) => r.all), seen = sum((r) => r.seen);
  /** 今天复习几个、几个排在后面，听【进度】的，几页一个数。soon：单词往后最早的哪天来，离今天几天 */
  const { due } = useProgress(), half = resume(b, all, day), extra = extraFor(b, all, day), fresh = news(b, all, day).length, soon = useMemo(() => Math.min(...Object.entries(b.items).flatMap(([k, m]) => (k.startsWith('w:') && !m.off && m.due > day ? [m.due - day] : []))), [b, day]);
  /** 份额都学过一回了，手上那组还有几个没考完。没有的是 0，再学就是加学 */
  const [quiet] = useQuiet(), phone = useCanSay(), wait = half && half.goal <= learned(b, day) ? waiting(half, all, { can: (p) => !quiet && (!!p.recording || phone) }) : 0;
  return <>
    <Today soon={soon} later={due.later} rows={rows} fresh={fresh} old={due.words} half={!!half} wait={wait} extra={wait ? 0 : extra.n} onLearn={learn} onReview={() => { wake(next); go('/words/go'); }} />
    <div className="box vc-far"><Far seen={seen} mastered={sum((r) => r.mastered)} all={total} />{total > seen ? <button type="button" className="li" onClick={() => setDaily(true)}><span className="grow"><b>{words.daily.title}</b></span><span className="n">{words.daily.each(b.set.words)}</span><ChevronRight size={20} aria-hidden="true" /></button> : null}</div>
    <h2 className="vc-h2 big">{words.books.title}</h2>
    {([[words.books.core, core], [words.books.rest, rest]] as const).map(([name, xs]) => (xs.length ? <section key={name} className="vc-books"><h3>{name}</h3><div className="box">{xs.map((r) => <BookLi key={r.id} r={r} />)}</div></section> : null))}
    {daily ? <Daily b={b} left={total - seen} onClose={() => setDaily(false)} /> : null}
  </>;
}

/**
 * 今天。有到日子的先复习。上次一组学到一半的，学新的那个键写「继续学」。几个新的跟首页一个数：今天的份额里，没考过的都算。
 * 份额学完了就写学完了，不管加学的那几个：加学到一半的，还剩几个写在键上，不是绿的，接不接着学随他
 */
export function Today({ soon, later, rows, fresh, old, half, wait, extra, onLearn, onReview }: { /** 离下一个要复习的几天，没有是无穷 */ soon: number; /** 到了日子、排到后面几天的几个 */ later: number; rows: BookRow[]; fresh: number; /** 今天复习几个，封过顶的 */ old: number; /** 上次一组学到一半 */ half: boolean; /** 今天的都学过一回了，还有几个没考完 */ wait: number; /** 加学几个：上回加学剩下的，或者新的一份。没有没学过的、先要考完手上的，是 0 */ extra: number; onLearn(more?: boolean): void; onReview(): void }) {
  const at = rows.find((r) => r.on), learning = fresh > 0, main = old ? onReview : learning ? () => onLearn() : null, any = rows.some((r) => r.seen), settle = useSettle(`${learning}/${!!old}`), [quiet, turn] = useQuiet();
  useKeys({ Enter: main });
  return (
    <div className="box vc-today" {...settle}>
      <div className="vc-now"><Pix name={learning ? 'wen-read' : 'wen-done'} size={88} /><div>
        {learning && at ? <><small>{words.books.on}</small><h2><Zh>{at.name}</Zh></h2><p>{half ? words.done.part(fresh) : words.books.seen(at.seen, at.all)}</p></>
          : <><h2><Zh>{!at && any ? words.all(rows.reduce((n, r) => n + r.all, 0)) : old ? words.enough : words.entry(0, 0)}</Zh></h2>{!old && !later && soon < Infinity ? <p>{dueCopy.next(soon)}</p> : null}</>}
      </div></div>
      {old ? <Btn big wide kind="primary" data-main onClick={onReview}>{words.review(old)}</Btn> : null}
      {later ? <p className="vc-none"><Zh>{dueCopy.later(later)}</Zh></p> : null}
      {learning ? <Btn big={!old} wide kind={old ? 'secondary' : 'primary'} data-main={!old || undefined} onClick={() => onLearn()}>{half ? words.done.more : words.learn(fresh)}</Btn> : null}
      {!learning && (extra || wait) ? <Btn wide onClick={() => onLearn(true)}>{wait ? words.done.more : words.extra(extra)}</Btn> : null}
      {!learning && wait ? <p className="vc-none"><Zh>{words.done.wait(wait)}</Zh></p> : null}
      {!old && !later && any && learning ? <p className="vc-none">{words.none}</p> : null}
      {main ? <QuietBtn on={quiet} turn={turn} /> : null}
    </div>
  );
}

/** 学到哪了：深的是掌握了的，浅的是学过的。点开写着怎么算掌握 */
export function Far({ seen, mastered, all }: { seen: number; mastered: number; all: number }) {
  const [open, set] = useState(false);
  return (
    <button type="button" className="vc-sum" aria-expanded={open} onClick={() => set(!open)}>
      <span className="vc-nums"><span><i data-state="mastered" aria-hidden="true" />{words.known(mastered, all)}</span><span><i data-state="learning" aria-hidden="true" />{words.books.seen(seen, all)}</span></span><Info size={20} aria-hidden="true" />
      <Bar seen={seen} mastered={mastered} all={all} />
      {open ? <span className="vc-about"><Zh>{progress.about}</Zh></span> : null}
    </button>
  );
}

const BookLi = ({ r }: { r: BookRow }) => (
  <Link className={cx('li vc-book', r.on && 'on')} to={`/words/book/${r.id}`}>
    <span className="grow"><span className="vc-line"><span><b><Zh>{r.name}</Zh></b><small>{words.books.seen(r.seen, r.all)}</small></span><SetTag on={r.on} done={r.done} /></span><Bar seen={r.seen} mastered={r.mastered} all={r.all} /></span><ChevronRight size={20} aria-hidden="true" />
  </Link>
);

/** 每天学几个新的。改了今天就算数 */
const EACH = [5, 10, 20, 30, 50];
function Daily({ b, left, onClose }: { b: MemBox; /** 还没学过的几个 */ left: number; onClose(): void }) {
  const n = b.set.words;
  return (
    <Sheet title={words.daily.title} onClose={onClose}>
      <div className="vc-daily"><Seg<number> label={words.daily.title} value={n} options={EACH.map((v) => ({ v, name: words.daily.each(v) }))} onPick={(v) => updateMem((x) => (x.set.words === v ? x : { ...x, set: { ...x.set, words: v } }))} />{n && left ? <p><Zh>{words.daily.days(Math.ceil(left / n))}</Zh></p> : null}</div>
    </Sheet>
  );
}
