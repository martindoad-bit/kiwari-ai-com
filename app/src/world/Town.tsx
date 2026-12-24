/** 街区地图：房子就是按钮，门口挂着名牌。图没加载出来，名牌还在原地，照样能点 */
import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { SCENES } from '../content';
import { home, place } from '../copy';
import { letGo } from '../quiet';
import { Link } from '../ui';
import { TOWN } from './town';
import './Town.css';

/** 门口挂的招牌。sub：名牌自己说不清是什么事的，下面补一行；saved：存在手机里，没网也能听 */
export const Sign = ({ no, className, sub, saved }: { no: number; className?: string; sub?: string; saved?: boolean }) => (
  <span className={`tw-sign${className ? ` ${className}` : ''}`}>{place.signs[no]}{sub ? <small>{sub}</small> : null}{saved ? <i aria-hidden="true"><Check size={13} strokeWidth={3.5} /></i> : null}</span>
);
/** 读屏念的：「诊所，看病，没网也能听」 */
export const spotName = (no: number, name: string, saved: boolean) => [home.spot(place.signs[no], name), saved ? home.saved : ''].filter(Boolean).join('，');

/** saved：存过的几处；dim：没网，没存过的暗下去（照样点得进去，里面说清楚） */
export function Town({ saved, dim }: { saved: number[]; dim: boolean }) {
  const [bad, setBad] = useState(false), img = useRef<HTMLImageElement>(null);
  useEffect(() => { const x = img.current; return () => letGo(x); }, []);
  return (
    <nav className="tw" aria-label={home.map}>
      {bad ? null : (
        <picture>
          <source srcSet="./art/town.avif" type="image/avif" />
          <img ref={img} src="./art/town.webp" alt="" width={1024} height={1536} fetchPriority="high" decoding="async" onError={() => setBad(true)} />
        </picture>
      )}
      {TOWN.map(({ no, box: [x, y, w, h], sign: [sx, sy], sub }) => {
        const name = SCENES.find((s) => s.no === no)?.name, on = saved.includes(no);
        return name ? <Link key={no} className={`tw-spot${dim && !on ? ' off' : ''}`} to={`/scene/${no}`} aria-label={spotName(no, name, on)} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}>
          <span className="tw-hang" style={{ left: `${(sx - x) / w * 100}%`, top: `${(sy - y) / h * 100}%` }}><Sign no={no} sub={sub ? name : undefined} saved={on} /></span>
        </Link> : null;
      })}
    </nav>
  );
}
