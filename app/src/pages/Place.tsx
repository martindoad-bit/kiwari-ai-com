/** 一个地方 /scene/1：一张画，这里的每件事一格，混着听，下载。没有别的 */
import { SCENES, soloIn, getUnit } from '../content';
import { common, place as words } from '../copy';
import { useSavedClips } from '../offline';
import { playMix } from '../play/open';
import { Download } from './Download';
import { unitState } from '../review';
import { useLearn } from '../store';
import { Btn, Link, Pix, Zh } from '../ui';
import { signOf } from '../world';
import { Blossom } from '../world/Blossom';
import { useOnline } from '../world/saved';
import { thing } from '../world/things';
import { cx, Missing, useKeepScroll } from './ca-kit';
import { playable, shapeOf, tilesOf } from './place-kit';
import { PlaceTop } from './PlaceTop';
import UnitPage from './Unit';
import './Place.css';

export default function PlacePage({ scene }: { scene: number }) { const solo = soloIn(scene); return solo ? <UnitPage unit={solo} /> : SCENES.some((s) => s.no === scene) ? <Page no={scene} /> : <Missing />; }

function Page({ no }: { no: number }) {
  useKeepScroll();
  const learn = useLearn(), units = tilesOf(no), shape = shapeOf(units.length), online = useOnline(), have = useSavedClips();
  // 没网，又放不出来的：那一格暗下去；一格都没有，混着听点了也没声音，不摆出来
  const off = new Set(online ? [] : units.filter((u) => !playable(u, have, learn))), dead = off.size === units.length;
  return (
    <main className="page wide pc">
      <PlaceTop scene={no} name={signOf(no)} up="/" />
      <ul className={cx('tiles', shape)}>{units.map((u) => { const t = thing(u), done = unitState(learn, u).done; return (
        <li key={u}><Link className={cx('btn secondary tile', off.has(u) && 'off')} to={`/unit/${u}`} aria-label={done ? words.doneOf(t.name) : undefined} onPointerDown={() => void getUnit(u).catch(() => {})}>
          <Pix name={t.icon} size={shape ? 64 : 48} /><span><Zh>{t.name}</Zh></span>{done ? <Blossom id={u} size={28} className="bloom" /> : null}
        </Link></li>
      ); })}</ul>
      <div className="pc-foot">
        {dead ? <p className="pc-off" role="status">{words.off}</p> : <Btn wide className="pc-mix" onClick={() => playMix(no)}><Pix name="headphones" size={34} />{common.names.mix}</Btn>}
        <Download place={String(no)} />
      </div>
    </main>
  );
}
