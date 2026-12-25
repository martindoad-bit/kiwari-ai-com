// 【系统：页·图鉴】只读学习记录；除了给星（store/awards 的 award），这一页什么都不写。先读 docs/系统.md。
/**
 * 图鉴 /atlas：从「我的」进来的一张竖着的地图。三片街区，每片六处；没来过的盖着雾，来过了露出房子，便利店有三个样子。
 * 看了地图不算学过：这一页不改学习记录、不碰复习，不催、不锁。
 * 几颗星是 atlas/stars.ts 算的；得过的另存在 store/awards.ts，只升不降。画出来的永远是得过的，不是现算的。
 * 摆在哪、用哪张图只听 world/atlas.ts 的；图按地址取（picUrl），不 import。字都在 copy/atlas.ts。
 * 图取不到：那一处照样占着地方、有名字、点得动；底图取不到，六块地还在。
 * 一处都没来过的时候，地图下面有一句小字（atlas.hint）：全是雾，看不出云点得动。
 */
import { useEffect, useMemo, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { atlas } from '../copy';
import { Top, useKept } from '../pages/ca-kit';
import { useLearn } from '../store';
import { award, getAwards, useAwards, type Awards } from '../store/awards';
import type { Learn } from '../types';
import { Link, Seg, Sheet, Zh } from '../ui';
import { pathOf, signOf } from '../world';
import { AREAS, FOG, lookOf, picUrl, spotOf, type Area, type Spot } from '../world/atlas';
import { RULE, starsOf } from './stars';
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
  /** 刚听完就进来的：星要等上面那一步才给，可是停在哪一片、要不要那句小字现在就要定，所以两边都看 */
  const been = useMemo(() => new Set(SPOTS.filter((s) => gotOf(awards, s.place) > 0 || starsOf(learn, s.place).been).map((s) => s.place)), [learn, awards]);
  const first = startAt((p) => been.has(p)), none = been.size === 0;
  // 自己挑过的记在这一条返回记录里：从地方页回来，还是刚才那一片
  const [picked, pick] = useKept<Area['id'] | null>('atArea', null), [open, setOpen] = useState<string | null>(null);
  const area = AREAS.find((a) => a.id === picked) ?? AREAS.find((a) => a.id === first)!;
  return (
    <main className={cx('page atlas', none && 'hinted')}>
      <Top title={atlas.title} to="/me" />
      <div className="at-in">
        <Seg<Area['id']> label={atlas.pick} value={area.id} options={AREAS.map((a) => ({ v: a.id, name: atlas.areas[a.id] }))} onPick={pick} />
        <Land key={area.id} area={area} got={(p) => gotOf(awards, p)} seen={(p) => seen[p] ?? 0} onShown={shown} onOpen={setOpen} />
        {/* 三片加起来一处都没来过：整张图全是雾，说一句雾怎么散。来过任何一处就不出 */}
        {none ? <p className="at-hint muted small"><Zh>{atlas.hint}</Zh></p> : null}
      </div>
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
      {/* 没来过的盖着雾；刚来过的，雾还在，正在散。一团一团错开朝向（flip），不是一个模子印的；朝哪边只看它是第几处，旁边的散了它不跟着翻 */}
      <Haze fogs={area.spots.flatMap((spot, i) => (!got(spot.place) || !seen(spot.place) ? [{ spot, lift: got(spot.place) > 0, flip: (i + (i >> 1)) % 2 === 1 }] : []))} onEnd={onShown} />
      {area.spots.map((s) => {
        const lv = got(s.place), was = seen(s.place), fresh = lv > was, sign = signOf(Number(s.place)), pic = lookOf(s, lv);
        return (
          <button key={s.place} type="button" className={cx('at-spot', !lv && 'fog')} style={boxOf(s)} aria-label={atlas.spot(sign, lv > 0, lookName(s.place, lv))} aria-haspopup="dialog" onClick={() => onOpen(s.place)}>
            {lv ? <img key={pic} className={cx(fresh && 'new')} src={picUrl(pic)} alt="" draggable={false} onError={gone} /> : null}
            {/* 换了样子的：旧的那张盖在上面，慢慢淡掉 */}
            {was && fresh ? <img key={`was${was}`} className="old" src={picUrl(lookOf(s, was))} alt="" draggable={false} onError={gone} onAnimationEnd={() => onShown(s.place)} /> : null}
            {lv ? <b>{sign}</b> : null}
          </button>
        );
      })}
    </section>
  );
}

/** 一团雾里的几朵云，照图块的大小写：盖住那块地，往两边多出去一些 */
const PUFFS: CSSProperties[] = [
  { width: '104%', left: '-58%', top: '2%', transform: 'scaleX(-1)' },
  { width: '100%', left: '52%', top: '-12%' },
  { width: '148%', left: '-24%', top: '-20%' },
];
/** 挨着的两处：左右、上下算，斜对着的不算。数字是占底图宽的百分比（底图 2:3，高要乘 1.5） */
const near = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, (a.base - b.base) * 1.5) < 50;
/**
 * 雾：没来过的每一处一团。挨着的两处都没来过，中间再补一朵，连成一片。
 * fogs：盖着雾的、正在散的（lift：已经来过了，正在散）。只是画，点不到
 */
function Haze({ fogs, onEnd }: { fogs: { spot: Spot; lift: boolean; flip: boolean }[]; onEnd(place: string): void }) {
  const fog = <img src={picUrl(FOG)} alt="" draggable={false} onError={gone} />;
  return (
    <div className="at-haze" aria-hidden="true">
      {fogs.flatMap((a, i) => fogs.slice(i + 1).filter((b) => near(a.spot, b.spot)).map((b) => (
        <span key={`${a.spot.place}+${b.spot.place}`} className={cx('at-fog', 'join', b.flip && 'flip', (a.lift || b.lift) && 'lift')} style={boxOf({ ...a.spot, x: (a.spot.x + b.spot.x) / 2, base: (a.spot.base + b.spot.base) / 2 })}>{fog}</span>
      )))}
      {fogs.map(({ spot, lift, flip }) => (
        <span key={spot.place} className={cx('at-fog', flip && 'flip', lift && 'lift')} style={boxOf(spot)} onAnimationEnd={(e) => { if (e.target === e.currentTarget) onEnd(spot.place); }}>
          {PUFFS.map((p, i) => <img key={i} src={picUrl(FOG)} alt="" draggable={false} style={p} onError={gone} />)}
        </span>
      ))}
    </div>
  );
}

/** 一张画：卡上的大图、那一排样子里的一格。取不到就只剩底下那块浅色 */
const Pic = ({ pic }: { pic: string }) => <span className="at-pic"><img key={pic} src={picUrl(pic)} alt="" draggable={false} onError={gone} /></span>;

/**
 * 点了一处出的卡：这是哪儿、画、下一步怎么来的一句（有才出）、去这里。
 * 有几个样子的地方（便利店），画换成并排的一排：雾和三个样子，到了的亮，没到的暗。
 * got：得过几星，画和亮到哪都按它
 */
export function Card({ place, got, learn, onClose }: { place: string; got: Lv; learn: Learn; onClose(): void }) {
  const spot = spotOf(place), no = Number(place), names = atlas.levels[place];
  const say = useMemo(() => atlas.next(place, starsOf(learn, place), got), [place, learn, got]);
  if (!spot) return null;
  const looks = spot.levels && names ? [{ lv: 0, pic: FOG, name: atlas.fog }, ...spot.levels.map((pic, i) => ({ lv: i + 1, pic, name: names[i] }))] : null;
  return (
    <Sheet title={signOf(no)} onClose={onClose}>
      <div className="at-card">
        {looks ? (
          <ul className="at-looks">
            {looks.map((x) => <li key={x.lv} className={x.lv > got ? 'yet' : undefined} aria-current={x.lv === got ? 'true' : undefined}><Pic pic={x.pic} /><span aria-hidden="true"><Zh>{x.name}</Zh></span><span className="vh">{atlas.look(x.name, x.lv <= got)}</span></li>)}
          </ul>
        ) : <Pic pic={lookOf(spot, got)} />}
        {/* 那一句说的总是下一个样子怎么来：有一排样子的，小尖角指着它 */}
        {say ? <p className={cx('at-next', looks && 'to')} style={looks ? { '--to': Math.min(got + 1, 3) } as CSSProperties : undefined}><Zh>{say}</Zh></p> : null}
        <Link className="btn primary wide" to={pathOf(no)}>{atlas.go}</Link>
      </div>
    </Sheet>
  );
}
