/** 地方、一件事最上面：一张画贴着边，左上角返回，名牌挂在左下角 */
import { ChevronLeft } from 'lucide-react';
import { common } from '../copy';
import { back } from '../router';
import { Link } from '../ui';
import { ScenePic } from '../world';
import { Blossom } from '../world/Blossom';
import './Place.css';

export function PlaceTop({ scene, unit, name, up, bloom }: { scene: number; unit?: string; name: string; /** 直接打开的，返回去哪 */ up: string; /** 熟了：名牌角上一朵樱花 */ bloom?: boolean }) {
  return (
    <header className="pt">
      <ScenePic scene={scene} unit={unit} />
      <Link className="iconbtn up" to={up} onGo={() => back(up)} aria-label={common.back} title={common.back}><ChevronLeft size={24} aria-hidden="true" /></Link>
      <h1>{name}{bloom && unit ? <Blossom id={`${unit}-top`} size={34} /> : null}</h1>
    </header>
  );
}
