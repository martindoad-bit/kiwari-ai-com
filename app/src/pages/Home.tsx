/** 首页：地图上七处，地图下面十二处，练过的多一条「接着听」。不问问题，不替他挑 */
import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { common, home } from '../copy';
import { useSavedClips } from '../offline';
import { useDeck } from '../play/deck';
import { lastStay, lastWay } from '../play/list';
import { resumeLast } from '../play/open';
import { bloomsOf, homeHint, type Hint } from '../review/home';
import { useLearn } from '../store';
import { Link, Pix } from '../ui';
import InstallHint from '../ui/InstallHint';
import { useKeys } from '../ui/keys';
import { mixOf, nameOf, pathOf, ScenePic } from '../world';
import { useOnline, useSavedScenes } from '../world/saved';
import { thing } from '../world/things';
import { Sign, spotName, Town } from '../world/Town';
import { OTHERS } from '../world/town';
import { playable } from './place-kit';
import './Home.css';

export default function Home() {
  const learn = useLearn(), online = useOnline(), saved = useSavedScenes(), lit = online ? null : saved, blooms = useMemo(() => bloomsOf(learn), [learn]);
  return (
    <main className="page wide hm">
      <h1 className="vh">{common.app}</h1>
      <div className="hm-map">
        <Town lit={lit} blooms={blooms} />
        {lit ? <p className="hm-off" role="status">{lit.length ? home.lit : home.off}</p> : null}
        <Last />
      </div>
      <div className="hm-rest">
        <ul className="hm-cards" aria-label={home.others}>{OTHERS.map((no) => (
          <li key={no}><Link className={lit && !lit.includes(no) ? 'off' : undefined} to={pathOf(no)} aria-label={spotName(no)}><ScenePic scene={no} className="pic" lazy /><Sign no={no} bloom={blooms[no]} /></Link></li>
        ))}</ul>
        <InstallHint />
      </div>
    </main>
  );
}

/** 压在地图下沿的木头卡片：上次那件事，接着听；整件听完了的，练一练，练过了就再听一遍。底下有时多一行，一次只一行。正在放的时候上面那行不出，底下的小播放条已经在说了 */
function Last() {
  const learn = useLearn(), { playing } = useDeck(), last = playing ? null : lastStay(learn), online = useOnline(), have = useSavedClips();
  // 没网的时候，放不出来的不提
  const hint = useMemo(() => homeHint(learn, Date.now(), (u) => online || playable(u, have, learn)), [learn, online, have]);
  useKeys({ Enter: !!last && resumeLast });
  if (!last && !hint) return null;
  const mix = last?.[0] === 's', name = !last ? '' : mix ? mixOf(Number(last.slice(1))) : nameOf(last), icon = !last || mix ? 'headphones' : thing(last).icon;
  return (
    <div className="box hm-last">
      {last ? <button type="button" className="hm-go" onClick={resumeLast} data-main>
        <Pix name={icon} size={40} /><strong>{name}</strong><span className="btn primary">{GO[lastWay(learn, last)]}</span>
      </button> : null}
      {hint ? <More hint={hint} /> : null}
    </div>
  );
}
const GO = { resume: common.names.resume, drill: common.names.drill, again: common.replay };
const More = ({ hint: h }: { hint: Hint }) => (
  <Link className="hm-more" to={h.to === 'try' ? `/try/${h.unit}` : '/review/go'}>
    <Pix name={h.to === 'try' ? thing(h.unit).icon : 'notebook'} size={32} /><b>{h.to === 'try' ? home.tryNew(thing(h.unit).name) : home.last(h.what, h.when)}</b><ChevronRight size={20} aria-hidden="true" />
  </Link>
);
