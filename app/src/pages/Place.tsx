/**
 * 一个地方 /scene/1：一张画，从哪件开始，这里的每件事一格，混着听，下载。没有别的。
 * 寺子屋（/scene/0）多两样：画下面先是动词变形、形容词变形两条；每件事分组摆，哪件在哪一组看 place-kit 的 groupsOf（裁决 147）。
 * 「从哪件开始」那一条在寺子屋挪到最下面（小标题换成 words.low），跟随机播放挨着，两个都是去听的：夹在变形和数字中间，读着像变形的第一课。变形关了（FLAGS.forms），它还在画下面。
 */
import { useEffect } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { SCENES, soloIn, getUnit } from '../content';
import { common, forms, grade, place as words } from '../copy';
import { headOf } from '../engine';
import { FLAGS } from '../flags';
import { formsLine } from '../forms';
import { useSavedClips } from '../offline';
import { deck } from '../play/deck';
import { stepOf } from '../play/level';
import { playMix, playUnit } from '../play/open';
import { Download } from './Download';
import { unitState } from '../review';
import { go } from '../router';
import { useForms, useLearn } from '../store';
import { Btn, Link, Pix, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Settle } from '../ui/settle';
import { signOf } from '../world';
import { Blossom } from '../world/Blossom';
import { useOnline } from '../world/saved';
import { thing } from '../world/things';
import { cx, Missing, useKeepScroll } from './ca-kit';
import { beginOf, farOf, FORMS, formsPath, groupsOf, heardIn, playable, quizPath, shapeOf, tilesOf, type Begin } from './place-kit';
import { PlaceTop } from './PlaceTop';
import UnitPage from './Unit';
import './Place.css';

export default function PlacePage({ scene }: { scene: number }) { const solo = soloIn(scene); return solo ? <UnitPage unit={solo} /> : SCENES.some((s) => s.no === scene) ? <Page no={scene} /> : <Missing />; }

function Page({ no }: { no: number }) {
  useKeepScroll();
  const learn = useLearn(), units = tilesOf(no), groups = groupsOf(no), online = useOnline(), have = useSavedClips();
  // 没网，又放不出来的：那一格暗下去；一格都没有，混着听点了也没声音，不摆出来
  const off = new Set(online ? [] : units.filter((u) => !playable(u, have, learn))), dead = off.size === units.length, begin = beginOf(learn, units, online ? null : have), step = stepOf(learn.prefs), farMix = farOf(`s${no}`, step);
  const top = !!groups && FLAGS.forms, start = begin ? <Settle on={`${begin.unit}/${begin.way}`}><Start b={begin} low={top} /></Settle> : null;
  const tiles = (us: string[], shape = shapeOf(us.length)) => <ul className={cx('tiles', shape)}>{us.map((u) => { const t = thing(u), done = unitState(learn, u).done, far = farOf(u, step); return (
    <li key={u}><Link className={cx('btn secondary tile', off.has(u) && 'off')} to={`/unit/${u}`} aria-label={done ? [words.doneOf(t.name), far && grade.from(far)].filter(Boolean).join(' ') : undefined} onPointerDown={() => void getUnit(u).catch(() => {})}>
      <Pix name={t.icon} size={shape ? 64 : 48} /><span><Zh>{t.name}</Zh></span>{far ? <small className="pc-far">{grade.from(far)}</small> : null}{done ? <Blossom id={u} size={28} className="bloom" /> : heardIn(learn, u) ? <i className="pc-heard"><Check size={13} strokeWidth={3.6} aria-hidden="true" /><span className="vh">{words.heard}</span></i> : null}
    </Link></li>
  ); })}</ul>;
  return (
    <main className="page wide pc">
      <PlaceTop scene={no} name={signOf(no)} up="/" />
      {top ? <Forms /> : start}
      {groups ? <div className="pc-groups">{groups.map((g) => <section key={g.id} aria-labelledby={`pc-${g.id}`}><h2 id={`pc-${g.id}`}>{words.groups[g.id]}</h2>{tiles(g.units)}</section>)}</div> : tiles(units)}
      <div className="pc-foot">
        {top ? start : null}
        {dead ? <p className="pc-off" role="status">{words.off}</p> : <Btn wide className="pc-mix" onClick={() => playMix(no)}><Pix name="headphones" size={34} />{common.names.mix}{farMix ? <small className="pc-far">{grade.name(farMix)}</small> : null}</Btn>}
        <Download place={String(no)} />
      </div>
    </main>
  );
}

/** 寺子屋最上面：动词变形、形容词变形，一行写着现在学到哪种形。只看记录，不等变形的内容下来 */
function Forms() {
  const box = useForms();
  return (
    <section className="pc-forms" aria-labelledby="pc-forms">
      <h2 id="pc-forms">{words.groups.forms}</h2>
      {FORMS.map(({ of, icon }) => <Link key={of} className="box pc-go pc-form" to={formsPath(of)}><Pix name={icon} size={56} /><span className="pc-tx"><b><Zh>{forms.title[of]}</Zh></b><small><Zh>{forms.line(of, formsLine(box, of))}</Zh></small></span><ChevronRight size={22} aria-hidden="true" /></Link>)}
    </section>
  );
}

const GO = { start: common.names.start, resume: common.names.resume, drill: words.start };
/** 画下面那一条：从哪件事开始，点了会听到几档。整条都能点，点了在点击里直接放，跟首页的大卡一样；只有题的，去做题，没有几档 */
function Start({ b, low }: { b: Begin; /** 摆在最下面（寺子屋）：不写「先学这个」，听的写先听，只有题的写先练 */ low?: boolean }) {
  const { unit, way, clip, step, far } = b, t = thing(unit), at = way === 'resume' && clip ? headOf(clip)?.s : undefined, start = () => { if (way === 'drill') go(quizPath(unit)); else playUnit(unit); };
  useKeys({ Enter: start });
  // 点了马上出声：要放的那段先读好
  useEffect(() => { if (!clip) return; const x = setTimeout(() => deck.warm(clip), 250); return () => clearTimeout(x); }, [clip]);
  return (
    <button type="button" className="box pc-go" onClick={start} data-main>
      <Pix key={t.icon} name={t.icon} size={48} />
      <span className="pc-tx">{at ? null : <small>{low ? words.low[way === 'drill' ? 'drill' : 'hear'] : words.begin}</small>}<b><Zh>{t.name}</Zh></b>{at ? <small><Zh>{at}</Zh></small> : null}{step ? <small className={far ? 'pc-far' : undefined}>{grade.name(step)}</small> : null}</span>
      <span className="btn primary">{GO[way]}</span>
    </button>
  );
}
