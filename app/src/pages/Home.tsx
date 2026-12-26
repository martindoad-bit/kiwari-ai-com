/** 首页：地图上七处，地图下面十二处，练过的多一条「接着听」。不问问题，不替他挑 */
import { useLayoutEffect, useMemo, useRef } from 'react';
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
      <TopHint />
      <div className="hm-map">
        <Town lit={lit} blooms={blooms} />
        {lit ? <p className="hm-off" role="status">{lit.length ? home.lit : home.off}</p> : null}
        <Last />
      </div>
      <div className="hm-rest">
        <ul className="hm-cards" aria-label={home.others}>{OTHERS.map((no) => (
          <li key={no}><Link className={lit && !lit.includes(no) ? 'off' : undefined} to={pathOf(no)} aria-label={spotName(no)}><ScenePic scene={no} className="pic" lazy /><Sign no={no} bloom={blooms[no]} /></Link></li>
        ))}</ul>
      </div>
    </main>
  );
}

/** 「添加到主屏幕」的卡片，头一次打开就在地图上面。字有长有短、能调大，所以量出它多高，写进 --hint-h，地图照着矮下去（Home.css）；没有卡片就是 0 */
function TopHint() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!, main = el.parentElement!;
    const ro = new ResizeObserver(() => { const h = el.offsetHeight; if (h) main.style.setProperty('--hint-h', `${h}px`); else main.style.removeProperty('--hint-h'); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className="hm-hint"><InstallHint /></div>;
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
