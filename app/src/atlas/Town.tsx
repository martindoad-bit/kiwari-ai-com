// 【系统：页·图鉴】只读练习时间；自己只记一样小事：哪几栋看过了。先读 docs/系统.md。
/**
 * 图鉴的两条新街：练习的时间攒够了，一栋一栋盖出来。盖到第几栋、还差多久是 progress/ 算的；摆在哪、哪张图听 world/atlas.ts 的 TOWNS；字在 copy/towns.ts。
 * 跟老三条街是两回事：没有雾、没有星，点了不进对话。时间换不来星，听懂了也换不来房子。
 * 没盖的是空地，底图上本来就画着，这里不另外摆东西。正在盖的那块地上，房子从下往上长：练了多少，长到多高；屋顶留到最后，没盖好的不会看着像盖好了。
 * 新盖好的一栋，头一回看见它的那次有记号。看过没有记在这台设备上（kiwari.towns），丢了、坏了，也就是再新一回。
 */
import { Hammer, Sparkles } from 'lucide-react';
import type { CSSProperties, ReactNode, SyntheticEvent } from 'react';
import { progress, towns } from '../copy';
import { BUILD, HOUSES, type Built, type Progress } from '../progress';
import { Sheet, Zh } from '../ui';
import { picUrl, type House, type Spot, type Town } from '../world/atlas';

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
/** 图取不到：不留破图标，地方照样占着 */
export const gone = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.hidden = true; };
/** 一处在底图上占的那一块：照 world/atlas.ts 写的摆法 */
export const boxOf = (s: Pick<Spot, 'x' | 'base' | 'width'>): CSSProperties => ({ width: `${s.width}%`, left: `${s.x}%`, bottom: `${100 - s.base}%` });

/* ---------- 哪几栋看过了 ---------- */
const KEY = 'kiwari.towns';
let had: readonly string[] | null = null;
/** 看过的几栋。读不出来当一栋都没看过 */
export const seenHouses = (): readonly string[] => {
  if (!had) try { const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); had = HOUSES.filter((h) => Array.isArray(x) && x.includes(h)); } catch { had = []; }
  return had;
};
/** 又看见了 ids 这几栋。没盖的不记，记过的房子没了（清空了记录）也跟着去掉：重新盖好还是新的。没变就不写 */
export function seeHouses(built: readonly string[], ids: readonly string[]): void {
  const was = seenHouses(), now = HOUSES.filter((h) => built.includes(h) && (was.includes(h) || ids.includes(h)));
  if (now.length === was.length && now.every((h) => was.includes(h))) return;
  had = now;
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* 存不了，下次打开再新一回 */ }
}

/* ---------- 盖到哪了 ---------- */
/** 这条街上盖好的几栋 */
export const upOn = (town: Town, built: Built): House[] => town.spots.filter((h) => built.houses.includes(h.id));
/** 正在盖的是不是这条街 */
const isGoing = (town: Town, built: Built): boolean => town.spots.some((h) => h.id === built.next?.id);
/** 下一栋的时间攒了几成，0 到 1 */
export const partOf = ({ n, next }: Built): number => { if (!next) return 1; const from = (BUILD[n - 1] ?? 0) * 60, to = BUILD[n] * 60; return Math.min(1, Math.max(0, (to - next.secs - from) / (to - from))); };
/** 房子的图下边空一成，最矮的一栋（电车站）上边空两成四。长到最高也停在它的屋顶下面 */
const FOOT = 10, HEAD = 30;
const cut = (part: number): CSSProperties => ({ clipPath: `inset(${100 - FOOT - (100 - FOOT - HEAD) * part}% 0 0)` });
/** 盖了一半的房子：淡的是盖好以后的样子，实的是已经盖的 */
const Going = ({ house, part }: { house: House; part: number }) => <><img className="plan" src={picUrl(house.pic)} alt="" draggable={false} onError={gone} /><img className="part" style={cut(part)} src={picUrl(house.pic)} alt="" draggable={false} onError={gone} /></>;

/* ---------- 地图 ---------- */
/** 几个名字连成一串：「旅馆和咖啡店」 */
const listed = (names: string[]) => new Intl.ListFormat('zh', { type: 'conjunction' }).format(names);
/**
 * 一条新街：底图，五块地，底下一块木牌。
 * fresh：这一栋是新盖好的，还没看过。first：新街上的房子，他一栋都还没看过
 */
export function TownLand({ town, built, fresh, first, onOpen }: { town: Town; built: Built; fresh(id: string): boolean; first: boolean; onOpen(id: string): void }) {
  const { next } = built, up = upOn(town, built), news = up.filter((h) => fresh(h.id)), going = isGoing(town, built), full = up.length === town.spots.length, later = !going && !full;
  // 新的有一两栋，念出名字；再多就不念了，每一栋的名牌上都有记号
  const named = news.length > 0 && news.length < 3;
  const say = [
    named && towns.fresh(listed(news.map((h) => towns.houses[h.id].name))),
    !next ? towns.done : full ? towns.full : later ? towns.later : towns.next(next.secs),
    // 怎么盖：正在盖的这条街上写；报新房子的那一回让开，头一回见到新街的除外
    (named ? first : going || (first && news.length > 0)) && towns.how,
  ].filter((x) => x !== false);
  /** 最底下那块地上有东西：小屏上木牌只留一行，不压着它的名牌 */
  const low = up.length > 4 || next?.id === town.spots[4].id;
  return (
    <section className={cx('at-map at-town', later && 'later', low && 'low')} aria-label={towns.names[town.id]}>
      {town.spots.map((h) => <i key={h.id} className="at-plot" style={boxOf(h)} />)}
      <img className="at-land" src={picUrl(town.pic)} alt="" draggable={false} onError={gone} />
      {town.spots.map((h) => {
        const { name } = towns.houses[h.id], done = up.includes(h), now = h.id === next?.id, isNew = done && fresh(h.id);
        return (
          <button key={h.id} type="button" className="at-spot" style={boxOf(h)} aria-label={done ? name : now ? `${name} ${towns.next(next.secs)}` : towns.lot} aria-haspopup="dialog" onClick={() => onOpen(h.id)}>
            {done ? <img className={cx(isNew && 'risen')} style={isNew ? { animationDelay: `${.25 + news.indexOf(h) * .22}s` } : undefined} src={picUrl(h.pic)} alt="" draggable={false} onError={gone} /> : now ? <Going house={h} part={partOf(built)} /> : null}
            {done || now ? <span className={cx('at-sign', isNew && 'fresh', now && 'going')}>{isNew ? <Sparkles aria-hidden="true" /> : now ? <Hammer aria-hidden="true" /> : null}<b>{name}</b></span> : null}
          </button>
        );
      })}
      <div className="at-board">{say.map((x, i) => <p key={x} className={cx(i > 0 && 'sub')}><Zh>{x}</Zh></p>)}</div>
    </section>
  );
}

/* ---------- 卡 ---------- */
/** 卡上的画：街上那一块地，近看。几个数都是占这张小画的百分比：小画横着露出底图的 VIEW */
const VIEW = 36;
function Plot({ town, house, children }: { town: Town; house: House; children?: ReactNode }) {
  const wide = 100 / VIEW, middle = house.base - house.width / 3;
  return (
    <span className="at-pic plot">
      <img className="ground" style={{ width: `${wide * 100}%`, left: `${50 - house.x * wide}%`, top: `${50 - middle * wide * 1.5}%` }} src={picUrl(town.pic)} alt="" draggable={false} onError={gone} />
      <span className="on" style={{ inset: `${(50 - house.width * wide / 2)}%` }}>{children}</span>
    </span>
  );
}
/** 一栋的卡：盖好的，名字和画里的样子；正在盖的，还差多久、哪些时间算；空地，这块地的样子和怎么盖。都不进对话，没有按钮 */
export function TownCard({ town, id, built, time, onClose }: { town: Town; id: string; built: Built; time: Progress['time']; onClose(): void }) {
  const house = town.spots.find((h) => h.id === id);
  if (!house) return null;
  const { name, scene } = towns.houses[id], done = built.houses.includes(id), next = built.next?.id === id ? built.next : null, { what } = progress.time;
  return (
    <Sheet title={done || next ? name : towns.lot} onClose={onClose}>
      <div className="at-card">
        <Plot town={town} house={house}>{done ? <img src={picUrl(house.pic)} alt="" draggable={false} onError={gone} /> : next ? <Going house={house} part={partOf(built)} /> : null}</Plot>
        <p className={cx('at-say', next && 'at-level')}><Zh>{done ? scene : next ? towns.soon(next.secs) : towns.hint[town.id]}</Zh></p>
        {done ? null : <div className="at-next">
          <p><Zh>{isGoing(town, built) ? towns.how : towns.later}</Zh></p>
          {next ? <dl className="at-spent">{(['hear', 'say', 'quiz'] as const).map((w) => <div key={w}><dt>{what[w]}</dt><dd>{progress.spent(time.total[w])}</dd></div>)}</dl> : null}
        </div>}
      </div>
    </Sheet>
  );
}
