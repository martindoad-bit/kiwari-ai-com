/** 一个地方 /scene/1：一张画，从哪件开始，这里的每件事一格，混着听，下载。没有别的 */
import { useEffect } from 'react';
import { Check } from 'lucide-react';
import { SCENES, soloIn, getUnit } from '../content';
import { common, grade, place as words } from '../copy';
import { headOf } from '../engine';
import { gradeOf, type Step } from '../grade';
import { useSavedClips } from '../offline';
import { deck } from '../play/deck';
import { stepOf } from '../play/level';
import { playMix, playUnit } from '../play/open';
import { Download } from './Download';
import { unitState } from '../review';
import { go } from '../router';
import { useLearn } from '../store';
import { Btn, Link, Pix, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Settle } from '../ui/settle';
import { signOf } from '../world';
import { Blossom } from '../world/Blossom';
import { useOnline } from '../world/saved';
import { thing } from '../world/things';
import { cx, Missing, useKeepScroll } from './ca-kit';
import { beginOf, farOf, heardIn, playable, quizPath, shapeOf, tilesOf, type Begin } from './place-kit';
import { PlaceTop } from './PlaceTop';
import UnitPage from './Unit';
import './Place.css';

export default function PlacePage({ scene }: { scene: number }) { const solo = soloIn(scene); return solo ? <UnitPage unit={solo} /> : SCENES.some((s) => s.no === scene) ? <Page no={scene} /> : <Missing />; }

function Page({ no }: { no: number }) {
  useKeepScroll();
  const learn = useLearn(), units = tilesOf(no), shape = shapeOf(units.length), online = useOnline(), have = useSavedClips();
  // 没网，又放不出来的：那一格暗下去；一格都没有，混着听点了也没声音，不摆出来
  const off = new Set(online ? [] : units.filter((u) => !playable(u, have, learn))), dead = off.size === units.length, begin = beginOf(learn, units, online ? null : have), step = stepOf(learn.prefs), farMix = farOf(`s${no}`, step);
  return (
    <main className="page wide pc">
      <PlaceTop scene={no} name={signOf(no)} up="/" />
      {begin ? <Settle on={`${begin.unit}/${begin.way}`}><Start b={begin} step={step} /></Settle> : null}
      <ul className={cx('tiles', shape)}>{units.map((u) => { const t = thing(u), done = unitState(learn, u).done, far = farOf(u, step); return (
        <li key={u}><Link className={cx('btn secondary tile', off.has(u) && 'off')} to={`/unit/${u}`} aria-label={done ? [words.doneOf(t.name), far && grade.name(far)].filter(Boolean).join(' ') : undefined} onPointerDown={() => void getUnit(u).catch(() => {})}>
          <Pix name={t.icon} size={shape ? 64 : 48} /><span><Zh>{t.name}</Zh></span>{far ? <small className="pc-far">{grade.name(far)}</small> : null}{done ? <Blossom id={u} size={28} className="bloom" /> : heardIn(learn, u) ? <i className="pc-heard"><Check size={13} strokeWidth={3.6} aria-hidden="true" /><span className="vh">{words.heard}</span></i> : null}
        </Link></li>
      ); })}</ul>
      <div className="pc-foot">
        {dead ? <p className="pc-off" role="status">{words.off}</p> : <Btn wide className="pc-mix" onClick={() => playMix(no)}><Pix name="headphones" size={34} />{common.names.mix}{farMix ? <small className="pc-far">{grade.name(farMix)}</small> : null}</Btn>}
        <Download place={String(no)} />
      </div>
    </main>
  );
}

const GO = { start: common.names.start, resume: common.names.resume, drill: words.start };
/** 画下面那一条：从哪件事开始，点了会听到几档。整条都能点，点了在点击里直接放，跟首页的大卡一样；只有题的，去做题，没有几档 */
function Start({ b, step }: { b: Begin; /** 他拨在几档 */ step: Step }) {
  const { unit, way, clip } = b, t = thing(unit), at = way === 'resume' && clip ? headOf(clip)?.s : undefined, start = () => { if (way === 'drill') go(quizPath(unit)); else playUnit(unit); };
  useKeys({ Enter: start });
  // 点了马上出声：要放的那段先读好
  useEffect(() => { if (!clip) return; const x = setTimeout(() => deck.warm(clip), 250); return () => clearTimeout(x); }, [clip]);
  return (
    <button type="button" className="box pc-go" onClick={start} data-main>
      <Pix key={t.icon} name={t.icon} size={48} />
      <span className="pc-tx">{at ? null : <small>{words.begin}</small>}<b><Zh>{t.name}</Zh></b>{at ? <small><Zh>{at}</Zh></small> : null}{clip ? <small className={farOf(unit, step) ? 'pc-far' : undefined}>{grade.name(gradeOf(clip))}</small> : null}</span>
      <span className="btn primary">{GO[way]}</span>
    </button>
  );
}
