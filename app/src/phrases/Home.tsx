// 【系统：页·句子】先读 docs/系统.md。
/**
 * 句子 /lines。跟单词那页一个样子、一个走法。最上面一张卡是今天：几句新的、几句要复习的，有到日子的，绿的键是复习，学新的在它下面；复习完了，绿的换成学新的（裁决 140）；都做完了没有绿的。
 * 往下：学到哪了（点开写着对方说的、他说的各到什么样算会，怎么算掌握）、每天学几句、二十一个场合。返回：从哪来回哪去，直接打开的回首页。
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Info } from 'lucide-react';
import { preload, readyToSay } from '../audio';
import { common, due as dueCopy, progress, quiz, sentences as words } from '../copy';
import { cx, Top, useKeepScroll } from '../pages/ca-kit';
import { Bar, GROUP, QuietBtn, SetTag, useDay, useQuiet } from '../quiz';
import { go } from '../router';
import { updateMem, useMem, type MemBox } from '../store';
import { Btn, Link, Pix, Seg, Sheet, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { learned, news, shelves, type Phrases, type Shelf, type Tally } from '.';
import { extraFor, resume, unseen } from './group';
import { SideLine, useCount, useLines } from './parts';

const { study } = common;
export const seenOf = (t: Tally): number => t.learning + t.mastered;

export function Lines() {
  const { all, wait } = useLines();
  return <main className="page sen-page"><Top title={words.title} to="/" />{all ? <Page all={all} /> : wait}</main>;
}

function Page({ all }: { all: Phrases }) {
  useKeepScroll();
  const b = useMem(), day = useDay(), { groups, them, me } = useMemo(() => shelves(b, all), [b, all]), { due: old, over, next: later, cant } = useCount(all, b, day), [daily, setDaily] = useState(false);
  const total = them.all + me.all, seen = seenOf(them) + seenOf(me), half = resume(b, all, day);
  // 点了马上就有：头几句的声音先读好
  const next = useMemo(() => unseen(b, all, day).slice(0, 3).join(), [b, all, day]);
  useEffect(() => { const t = setTimeout(() => preload(next.split(',').flatMap((id) => all.lines[id]?.recording ?? [])), 250); return () => clearTimeout(t); }, [next]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Today later={later} groups={groups} at={half ? groups.find((g) => g.lines.some((l) => l.id === half.ids[0])) : groups.find((g) => g.now)} fresh={news(b, all, day).length} old={old} over={over} half={!!half} extra={half && half.goal <= learned(b, day) ? 0 : extraFor(b, all, day).n}
      onLearn={(more) => go(more ? '/lines/learn?more=1' : '/lines/learn')} onReview={(more) => { readyToSay(); go(more ? '/lines/go?more=1' : '/lines/go'); }} />
    {cant ? <p className="sen-cant"><Zh>{words.cant(cant)}</Zh></p> : null}
    <div className="box sen-far"><Far them={them} me={me} />{total > seen ? <button type="button" className="li" onClick={() => setDaily(true)}><span className="grow"><b>{words.daily.title}</b></span><span className="n">{words.daily.each(b.set.lines)}</span><ChevronRight size={20} aria-hidden="true" /></button> : null}</div>
    <h2 className="sen-h2">{words.sets}</h2>
    <div className="box">{groups.map((g) => <SetLi key={g.id} g={g} />)}</div>
    {daily ? <Daily b={b} left={total - seen} onClose={() => setDaily(false)} /> : null}
  </>;
}

/**
 * 今天。有到日子的先复习。上次一组学到一半的，学新的那个键写「继续学」。几个新的跟首页一个数：今天的份额里，没考过的都算。
 * 份额学完了就写学完了，不管加学的那几句：加学到一半的，还剩几个写在键上，不是绿的，接不接着学随他
 */
export function Today({ later, groups, at, fresh, old, over, half, extra, onLearn, onReview }: { /** 离下一个要复习的几天，没有是 null */ later: number | null; groups: Shelf[]; /** 正学着哪一组：学到一半的，是那一组；不然是头一组还有没学过的 */ at?: Shelf; fresh: number; old: number; /** 也到了日子，今天排不下，往后几天来的 */ over: number; /** 上次一组学到一半 */ half: boolean; /** 加学几句：上回加学剩下的，或者新的一份。0 是没有没学过的，要么只剩几道没考 */ extra: number; onLearn(more?: boolean): void; onReview(more?: boolean): void }) {
  const learning = fresh > 0, main = old ? () => onReview() : learning ? () => onLearn() : null, any = groups.some((g) => seenOf(g) > 0), settle = useSettle(`${learning}/${!!old}`), [quiet, turn] = useQuiet();
  useKeys({ Enter: main });
  return (
    <div className="box sen-today" {...settle}>
      <div className="sen-now"><Pix name={learning ? 'wen-listen' : 'wen-done'} size={88} /><div>
        {learning && at ? <><small>{study.on}</small><h2><Zh>{at.name}</Zh></h2><p>{!half ? study.seen(seenOf(at), at.all) : old ? words.entry(fresh, 0) : quiz.over.left(fresh)}</p></>
          : <><h2><Zh>{any && groups.every((g) => seenOf(g) === g.all) ? words.all(groups.reduce((n, g) => n + g.all, 0)) : old ? words.enough : words.entry(0, 0)}</Zh></h2>{!old && later !== null ? <p>{dueCopy.next(later)}</p> : null}{!old && over ? <p><Zh>{dueCopy.laterOnly(over)}</Zh></p> : null}</>}
      </div></div>
      {old ? <Btn big wide kind="primary" data-main onClick={() => onReview()}>{words.review(old)}</Btn> : null}
      {over && (old || learning) ? <p className="sen-none"><Zh>{(old ? dueCopy.later : dueCopy.laterOnly)(over)}</Zh></p> : null}
      {learning ? <Btn big={!old} wide kind={old ? 'secondary' : 'primary'} data-main={!old || undefined} onClick={() => onLearn()}>{half ? study.more : words.learn(fresh)}</Btn> : null}
      {!learning && !old && over ? <Btn wide onClick={() => onReview(true)}>{words.review(Math.min(over, GROUP))}</Btn> : null}
      {!learning && (extra || half) ? <Btn wide onClick={() => onLearn(true)}>{extra ? words.extra(extra) : study.more}</Btn> : null}
      {!old && !over && any && learning ? <p className="sen-none">{words.none}</p> : null}
      {main ? <QuietBtn on={quiet} turn={turn} /> : null}
      {main && quiet ? <p className="sen-none"><Zh>{words.quiet}</Zh></p> : null}
    </div>
  );
}

/** 学到哪了：深的是掌握了的，浅的是学过的。点开写着怎么才算会：对方说的、他说的各一句，再写怎么算掌握 */
export function Far({ them, me }: { them: Tally; me: Tally }) {
  const [open, set] = useState(false), all = them.all + me.all, seen = seenOf(them) + seenOf(me), mastered = them.mastered + me.mastered;
  return <>
    <button type="button" className="sen-sum" aria-expanded={open} onClick={() => set(!open)}>
      <span className="sen-nums"><span><i data-state="mastered" aria-hidden="true" />{words.known(mastered, all)}</span><span><i data-state="learning" aria-hidden="true" />{study.seen(seen, all)}</span></span><Info size={20} aria-hidden="true" />
      <Bar seen={seen} mastered={mastered} all={all} />
    </button>
    {open ? <div className="sen-about">{([['them', them], ['me', me]] as const).map(([side, t]) => <div key={side}><SideLine side={side} /><small>{words.known(t.mastered, t.all)}</small></div>)}<p><Zh>{progress.about}</Zh></p></div> : null}
  </>;
}

const SetLi = ({ g }: { g: Shelf }) => (
  <Link className={cx('li sen-set', g.now && 'on')} to={`/lines/${g.id}`}>
    <span className="grow"><span className="sen-line"><span><b><Zh>{g.name}</Zh></b><small>{study.seen(seenOf(g), g.all)}</small></span><SetTag on={g.now} done={seenOf(g) === g.all} /></span><Bar seen={seenOf(g)} mastered={g.mastered} all={g.all} /></span><ChevronRight size={20} aria-hidden="true" />
  </Link>
);

/** 每天学几句新的。改了今天就算数 */
const EACH = [3, 5, 10, 15, 20];
function Daily({ b, left, onClose }: { b: MemBox; /** 还没学过的几句 */ left: number; onClose(): void }) {
  const n = b.set.lines;
  return (
    <Sheet title={words.daily.title} onClose={onClose}>
      <div className="sen-daily"><Seg<number> label={words.daily.title} value={n} options={EACH.map((v) => ({ v, name: words.daily.each(v) }))} onPick={(v) => updateMem((x) => (x.set.lines === v ? x : { ...x, set: { ...x.set, lines: v } }))} />{n && left ? <p><Zh>{study.days(Math.ceil(left / n))}</Zh></p> : null}</div>
    </Sheet>
  );
}
