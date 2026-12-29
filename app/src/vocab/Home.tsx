// 【系统：页·单词】先读 docs/系统.md。
/**
 * 单词 /words。最上面一张卡是今天：几个新的、几个要复习的，绿的键先学新的，新的学完了换成复习，都做完了没有绿的。
 * 往下：学到哪了（点开写着怎么算掌握）、每天学几个、十八本词书。返回：从哪来回哪去，直接打开的回首页。
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Info, Volume2, VolumeX } from 'lucide-react';
import { preload } from '../audio';
import { due as dueCopy, progress, review, vocab as words } from '../copy';
import { due, stateOf } from '../memory';
import { Top, useKeepScroll } from '../pages/ca-kit';
import { go } from '../router';
import { updateMem, useMem, type MemBox } from '../store';
import { Btn, Link, Pix, Seg, Sheet, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { books, dues, news, type BookRow, type Vocab } from '.';
import { extraOf, restOf, resume, unseen } from './group';
import { Bar, BookTag, cx, useDay, useQuiet, useVocab, wake } from './parts';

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
  /** later：往后最早的哪天来，离今天几天 */
  const half = resume(b, all, day), later = useMemo(() => Math.min(...Object.entries(b.items).flatMap(([k, m]) => (k.startsWith('w:') && !m.off && m.due > day ? [m.due - day] : []))), [b, day]);
  return <>
    <Today later={later} rows={rows} fresh={news(b, all, day).length} old={dues(b, all, day, due).length} half={half && restOf(half, b, all, day)} extra={Math.min(extraOf(b), total - seen)} onLearn={learn} onReview={() => { wake(next); go('/words/go'); }} />
    <div className="box vc-far"><Far seen={seen} mastered={sum((r) => r.mastered)} all={total} />{total > seen ? <button type="button" className="li" onClick={() => setDaily(true)}><span className="grow"><b>{words.daily.title}</b></span><span className="n">{words.daily.each(b.set.words)}</span><ChevronRight size={20} aria-hidden="true" /></button> : null}</div>
    <h2 className="vc-h2 big">{words.books.title}</h2>
    {[core, rest].map((xs, i) => (xs.length ? <div key={i} className="box vc-books">{xs.map((r) => <BookLi key={r.id} r={r} />)}</div> : null))}
    {daily ? <Daily b={b} left={total - seen} onClose={() => setDaily(false)} /> : null}
  </>;
}

/** 今天。上次一组学到一半的，绿的是「继续学」 */
export function Today({ later, rows, fresh, old, half, extra, onLearn, onReview }: { /** 离下一个要复习的几天，没有是无穷 */ later: number; rows: BookRow[]; fresh: number; old: number; /** 上次一组学到一半：除了那几个，今天还有几个。没有学到一半的是 null */ half: number | null; /** 再来一份几个，0 是没有没学过的了 */ extra: number; onLearn(more?: boolean): void; onReview(): void }) {
  const at = rows.find((r) => r.on), learning = half !== null || fresh > 0, main = learning ? () => onLearn() : old ? onReview : null, any = rows.some((r) => r.seen), settle = useSettle(`${learning}/${!!old}`), [quiet, turn] = useQuiet();
  useKeys({ Enter: main });
  return (
    <div className="box vc-today" {...settle}>
      <div className="vc-now"><Pix name={learning ? 'wen-read' : 'wen-done'} size={88} /><div>
        {learning && at ? <><small>{words.books.on}</small><h2><Zh>{at.name}</Zh></h2><p>{half ? words.done.part(half) : words.books.seen(at.seen, at.all)}</p></>
          : <><h2><Zh>{!at && any ? words.all(rows.reduce((n, r) => n + r.all, 0)) : old ? words.enough : words.entry(0, 0)}</Zh></h2>{!old && later < Infinity ? <p>{dueCopy.next(later)}</p> : null}</>}
      </div></div>
      {learning ? <Btn big wide kind="primary" data-main onClick={() => onLearn()}>{half !== null ? words.done.more : words.learn(fresh)}</Btn> : null}
      {old ? <Btn big={!learning} wide kind={learning ? 'secondary' : 'primary'} data-main={!learning || undefined} onClick={onReview}>{words.review(old)}</Btn> : null}
      {!learning && extra ? <Btn wide onClick={() => onLearn(true)}>{words.extra(extra)}</Btn> : null}
      {!old && any && learning ? <p className="vc-none">{words.none}</p> : null}
      {main ? <button type="button" className="vc-link" aria-pressed={quiet} onClick={turn}>{quiet ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}{quiet ? review.loud : review.quiet}</button> : null}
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
    <span className="grow"><span className="vc-line"><span><b><Zh>{r.name}</Zh></b><small>{words.books.seen(r.seen, r.all)}</small></span><BookTag r={r} /></span><Bar seen={r.seen} mastered={r.mastered} all={r.all} /></span><ChevronRight size={20} aria-hidden="true" />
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
