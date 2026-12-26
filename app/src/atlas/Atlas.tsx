// 【系统：页·图鉴】只读学习记录；除了给星（store/awards 的 award），这一页什么都不写。先读 docs/系统.md。
/**
 * 图鉴 /atlas：独立入口，竖着的地图。三片街区，每片六处；没来过的盖着雾，来过了露出房子，便利店有三个样子。
 * 看了地图不算学过：这一页不改学习记录、不碰复习，不催、不锁。
 * 几颗星是 atlas/stars.ts 算的；得过的另存在 store/awards.ts，只升不降。画出来的永远是得过的，不是现算的。
 * 摆在哪、用哪张图只听 world/atlas.ts 的；图按地址取（picUrl），不 import。字都在 copy/atlas.ts。
 * 图取不到：那一处仍能点，已到访的保留名字；底图取不到，六块地还在。
 * 一处都没来过的时候，地图下面有一句小字（atlas.hint）：全是雾，看不出云点得动。
 */
import { CircleHelp, Star } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { atlas } from '../copy';
import { useKept } from '../pages/ca-kit';
import { useLearn } from '../store';
import { award, getAwards, useAwards, type Awards } from '../store/awards';
import type { Learn } from '../types';
import { Link, Seg, Sheet, Zh } from '../ui';
import { pathOf, signOf } from '../world';
import { AREAS, FOG, lookOf, picUrl, spotOf, type Area, type Spot } from '../world/atlas';
import { RULE, STARRED, starsOf } from './stars';
import './Atlas.css';

type Lv = 0 | 1 | 2 | 3;
const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
const SPOTS = AREAS.flatMap((a) => a.spots);
/** 这个地方得过几星。没得过是 0：雾 */
const gotOf = (awards: Awards, place: string): Lv => (Object.hasOwn(awards, place) ? awards[place].lv : 0);
/** 图取不到：不留破图标，地方照样占着 */
const gone = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.hidden = true; };
/** 一处在底图上占的那一块：照 world/atlas.ts 写的摆法 */
const boxOf = (s: Spot): CSSProperties => ({ width: `${s.width}%`, left: `${s.x}%`, bottom: `${100 - s.base}%` });
/** 有几个样子的地方，现在这个样子叫什么 */
const lookName = (place: string, got: Lv): string | undefined => (got ? atlas.levels[place]?.[got - 1] : undefined);

/** 照现在的记录算一遍：比得过的高，就给到那一级。只给星，不动学习记录 */
export function settle(learn: Learn, now: number): void {
  for (const s of SPOTS) {
    const { lv } = starsOf(learn, s.place);
    if (lv > gotOf(getAwards(), s.place)) award(s.place, lv as 1 | 2 | 3, RULE, now);
  }
}
/** 一进来停在哪一片：有来过的地方的第一片；都没来过，第一片。been：这个地方来过没有 */
export const startAt = (been: (place: string) => boolean): Area['id'] => (AREAS.find((a) => a.spots.some((s) => been(s.place))) ?? AREAS[0]).id;

// 只在本次打开 App 期间记住上次看哪一片。浏览器后退时优先还原那一页的选择。
let lastArea: Area['id'] | undefined;

export default function Atlas() {
  const learn = useLearn(), awards = useAwards();
  // award() 会马上通知页面，不能在画的当中调
  useEffect(() => { settle(learn, Date.now()); }, [learn]);
  /**
   * 每一处在这一页上已经露出来的样子（几星）：进来那一刻得过的。后来升上来的，等雾当面散完才记上。
   * 比它高的就是刚升的：从得过的星直接看得出来，不另外记，给星和散雾是同一回画
   */
  const [seen, setSeen] = useState<Record<string, Lv>>(() => Object.fromEntries(SPOTS.map((s) => [s.place, gotOf(awards, s.place)])));
  const shown = (place: string) => setSeen((m) => ({ ...m, [place]: gotOf(getAwards(), place) }));
  // 只在进入页面时选一次。新解雾或升星优先，结算后不能跳回第一片。
  const [kept, keep] = useKept<Area['id'] | undefined>('atArea', lastArea);
  const [area, choose] = useState(() => {
    const pending = (a: Area) => a.spots.some(({ place }) => starsOf(learn, place).lv > gotOf(awards, place));
    const prior = AREAS.find((a) => a.id === kept);
    const first = startAt((p) => gotOf(awards, p) > 0);
    return (prior && pending(prior) ? prior : AREAS.find(pending)) ?? prior ?? AREAS.find((a) => a.id === first)!;
  });
  useEffect(() => { lastArea = area.id; if (kept !== area.id) keep(area.id); }, [area, kept, keep]);
  const none = useMemo(() => !SPOTS.some(({ place }) => gotOf(awards, place) || starsOf(learn, place).been), [learn, awards]);
  const [open, setOpen] = useState<string | null>(null);
  const pick = (id: Area['id']) => {
    if (area.id === id) return;
    // 动画没播完就离开，再回来也不重播。其他街区还没看过的变化留着。
    setSeen((prev) => ({ ...prev, ...Object.fromEntries(area.spots.map(({ place }) => [place, gotOf(awards, place)])) }));
    choose(AREAS.find((a) => a.id === id)!);
  };
  const start = useRef<{ x: number; y: number } | null>(null);
  return (
    <main className={cx('page atlas', none && 'hinted')}>
      <header className="ca-top"><h1>{atlas.title}</h1></header>
      <div className="at-in">
        <Seg<Area['id']> label={atlas.pick} value={area.id} options={AREAS.map((a) => ({ v: a.id, name: atlas.areas[a.id] }))} onPick={pick} />
        <div className="at-swipe"
          onTouchStart={({ touches: t }) => { start.current = t.length === 1 ? { x: t[0].clientX, y: t[0].clientY } : null; }}
          onTouchCancel={() => { start.current = null; }}
          onTouchEnd={({ changedTouches: t }) => {
            const from = start.current; start.current = null;
            if (!from || !t.length) return;
            const dx = t[0].clientX - from.x, dy = t[0].clientY - from.y;
            if (Math.abs(dx) < Math.max(44, 1.5 * Math.abs(dy))) return;
            const next = AREAS[AREAS.indexOf(area) - Math.sign(dx)];
            if (next) pick(next.id);
          }}>
          <Land key={area.id} area={area} got={(p) => gotOf(awards, p)} seen={(p) => seen[p] ?? 0} onShown={shown} onOpen={setOpen} />
        </div>
      </div>
      {/* 三片加起来一处都没来过：整张图全是雾，说一句雾怎么散。来过任何一处就不出 */}
      {none ? <p className="at-hint muted small"><Zh>{atlas.hint}</Zh></p> : null}
      {open ? <Card place={open} got={gotOf(awards, open)} learn={learn} onClose={() => setOpen(null)} /> : null}
    </main>
  );
}

/**
 * 一片街区的地图：底图，雾，六处。
 * got：这一处得过几星，画的就是它。seen：这一处在这一页上已经露出来的样子；got 比它高，就是刚升上来的，雾（旧的样子）还盖着、正在散，散完叫 onShown
 */
export function Land({ area, got, seen, onShown, onOpen }: { area: Area; got(place: string): Lv; seen(place: string): Lv; onShown(place: string): void; onOpen(place: string): void }) {
  return (
    <section className="at-map" aria-label={atlas.areas[area.id]}>
      {/* 垫在最底下的六块地：底图还没到、取不到的时候，位置都在 */}
      {area.spots.map((s) => <i key={s.place} className="at-plot" style={boxOf(s)} />)}
      <img className="at-land" src={picUrl(area.pic)} alt="" draggable={false} onError={gone} />
      {area.spots.map((s, i) => {
        const lv = got(s.place), was = seen(s.place), fresh = lv > was, sign = lv ? signOf(Number(s.place)) : '';
        const label = lv ? atlas.spot(sign, lookName(s.place, lv), STARRED.includes(s.place) ? lv : 0) : atlas.fogAt(i + 1);
        return (
          <button key={s.place} type="button" className={cx('at-spot', !lv && 'fog')} style={boxOf(s)} aria-label={label} aria-haspopup="dialog" onClick={() => onOpen(s.place)}>
            {lv ? <img key={lookOf(s, lv)} className={cx(fresh && 'new')} src={picUrl(lookOf(s, lv))} alt="" draggable={false} onError={gone} /> : null}
            {was && fresh ? <img key={`was${was}`} className="old" src={picUrl(lookOf(s, was))} alt="" draggable={false} onError={gone} onAnimationEnd={() => onShown(s.place)} /> : null}
            {!lv || !was ? (
              <span className={cx('at-fog', (i + (i >> 1)) % 2 === 1 && 'flip', fresh && 'lift')} aria-hidden="true" onAnimationEnd={(e) => { if (e.target === e.currentTarget) onShown(s.place); }}>
                <img src={picUrl(FOG)} alt="" draggable={false} onError={gone} />
                {!lv ? <CircleHelp /> : null}
              </span>
            ) : null}
            {lv ? <span className="at-sign"><b>{sign}</b><Stars place={s.place} got={lv} /></span> : null}
          </button>
        );
      })}
    </section>
  );
}

/** 只显示得过的星。没有多档规则的地方只挂门牌。 */
function Stars({ place, got }: { place: string; got: Lv }) {
  if (!got || !STARRED.includes(place)) return null;
  return <span className="at-stars" aria-hidden="true">{Array.from({ length: got }, (_, i) => <Star key={i} />)}</span>;
}

/**
 * 一处的卡。雾中不展示门牌和外观，只有雾和 mist 两句；点行动按钮才进入该地方。
 * 画面（scenes，写图里看得见的，跟着图居中）和升级（next，怎么到下一个样子，隔一条虚线、靠左）是两回事，分开摆；next 是 null 整块不出。
 */
export function Card({ place, got, learn, onClose }: { place: string; got: Lv; learn: Learn; onClose(): void }) {
  const spot = spotOf(place), no = Number(place), name = lookName(place, got), scene = got ? atlas.scenes[place]?.[got - 1] : undefined;
  if (!spot) return null;
  const next = atlas.next(place, starsOf(learn, place), got);
  return (
    <Sheet title={got ? signOf(no) : atlas.unvisited} onClose={onClose}>
      <div className="at-card">
        <span className={cx('at-pic', !got && 'mist')}><img src={picUrl(lookOf(spot, got))} alt="" draggable={false} onError={gone} /></span>
        {name ? <div className="at-level"><Stars place={place} got={got} /><Zh>{name}</Zh></div> : null}
        {!got ? <div className="at-say">{atlas.mist.map((m) => <p key={m}><Zh>{m}</Zh></p>)}</div> : scene ? <p className="at-say"><Zh>{scene}</Zh></p> : null}
        {next ? <div className="at-next"><p><b><Zh>{next.title}</Zh></b></p><p className="muted small"><Zh>{next.how}</Zh></p></div> : null}
        <Link className="btn primary wide" to={pathOf(no)}>{atlas.go}</Link>
      </div>
    </Sheet>
  );
}
