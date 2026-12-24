/** 街区地图：房子就是按钮，门口挂着名牌。图没加载出来，名牌还在原地，照样能点 */
import { useEffect, useRef, useState } from 'react';
import { home } from '../copy';
import { letGo } from '../quiet';
import type { Bloom } from '../review/home';
import { Link } from '../ui';
import { Blossom } from './Blossom';
import { signOf } from './names';
import { TOWN } from './town';
import './Town.css';

/** 门口挂的招牌。光看它想不到里面有什么的，下面有一行小字。bloom：角上落着一朵、开着一枝，都熟了的两边各一枝 */
export const Sign = ({ no, bloom }: { no: number; bloom?: Bloom }) => (
  <span className="tw-sign">{signOf(no)}{home.subs[no] ? <small>{home.subs[no]}</small> : null}
    {bloom ? <Blossom key={bloom} id={`s${no}-${bloom}`} size={bloom === 'petal' ? 19 : 27} petal={bloom === 'petal'} className={`tw-bl ${bloom}`} /> : null}
    {bloom === 'full' ? <Blossom id={`s${no}-both`} size={27} className="tw-bl left" /> : null}
  </span>
);
/** 读屏念的：「寺子屋，基本功」 */
export const spotName = (no: number) => home.spot(signOf(no), home.subs[no]);

/** blooms：哪几处的名牌上有花。lit：没网时放得出来的几处，别的暗下去（照样点得进去）。有网是 null */
export function Town({ lit, blooms }: { lit: number[] | null; blooms: Record<number, Bloom> }) {
  const [bad, setBad] = useState(false), img = useRef<HTMLImageElement>(null);
  useEffect(() => { const x = img.current; return () => letGo(x); }, []);
  return (
    <nav className={bad ? 'tw bad' : 'tw'} aria-label={home.map}><div>
      {bad ? null : (
        <picture>
          <source srcSet="./art/town.avif" type="image/avif" />
          <img ref={img} src="./art/town.webp" alt="" width={1024} height={1536} fetchPriority="high" decoding="async" onError={() => setBad(true)} />
        </picture>
      )}
      {TOWN.map(({ no, box: [x, y, w, h], sign: [sx, sy] }) => (
        <Link key={no} className={`tw-spot${lit && !lit.includes(no) ? ' off' : ''}`} to={`/scene/${no}`} aria-label={spotName(no)} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
          <span className="tw-hang" style={{ left: `${(sx - x) / w * 100}%`, top: `${(sy - y) / h * 100}%` }}><Sign no={no} bloom={blooms[no]} /></span>
        </Link>
      ))}
    </div></nav>
  );
}
