/** 首页：岛上。接着听、街区地图、别的地方。不问问题，不替他挑 */
import type { ReactNode } from 'react';
import { Bookmark, ChevronRight, Headphones, History, NotebookPen, Play, WifiOff } from 'lucide-react';
import { SCENES, unitOf, UNITS } from '../content';
import { common, find, home, place } from '../copy';
import { halfClips, heardClips, laterClips, sceneNoOf } from '../engine';
import { deck, useDeck } from '../play/deck';
import { playFilter, playList } from '../play/open';
import { isMade } from '../play/virtual';
import { go } from '../router';
import { useLearn } from '../store';
import { Link } from '../ui';
import InstallHint from '../ui/InstallHint';
import { useKeys } from '../ui/keys';
import { ScenePic } from '../world';
import { useSavedClips } from '../offline';
import { useOnline, useSavedScenes } from '../world/saved';
import { Sign, spotName, Town } from '../world/Town';
import { OTHERS } from '../world/town';
import './Home.css';

export default function Home() {
  const v = useDeck(), learn = useLearn(), heard = heardClips(learn), later = laterClips(learn), n = learn.book.length;
  const online = useOnline(), saved = useSavedScenes(), have = useSavedClips();
  const first = !heard.length && !n && !v.ids.length;
  return (
    <main className="page wide hm">
      <div className="hm-map"><Town saved={saved} dim={!online} /></div>
      <div className="hm-top">
        {first ? <h1 className="hm-first">{home.first}</h1> : <h1 className="vh">{common.tabs.home}</h1>}
        <Resume />
        <Strip />
        {online ? null : <p className="hm-offline" role="status"><WifiOff size={18} aria-hidden="true" /><span>{common.offline.off}{saved.length ? <>{common.offline.can}{saved.map((x) => <Link key={x} to={`/scene/${x}`}>{place.signs[x]}</Link>)}</> : have.size ? <>{common.offline.can}<Link to="/find">{find.picked1(have.size)}</Link></> : common.offline.none}</span></p>}
      </div>
      <div className="hm-rest">
        <Mine>
          {heard.length ? <Link to="/records"><Headphones size={18} aria-hidden="true" />{home.heard(heard.length)}</Link> : null}
          {later.length ? <button type="button" onClick={() => playList({ by: 'later' }, later, later[0])}><Bookmark size={18} aria-hidden="true" />{home.later(later.length)}</button> : null}
          {n ? <Link to="/book"><NotebookPen size={18} aria-hidden="true" />{home.book(n)}</Link> : null}
        </Mine>
        <section aria-labelledby="hm-others">
          <h2 className="h3" id="hm-others">{home.others}</h2>
          <ul className="hm-cards">{OTHERS.map((no) => { const name = SCENES.find((s) => s.no === no)?.name; return name ? (
            <li key={no}><Link className={online || saved.includes(no) ? undefined : 'off'} to={`/scene/${no}`} aria-label={spotName(no, name, saved.includes(no))}>
              <ScenePic scene={no} className="pic" lazy /><Sign no={no} saved={saved.includes(no)} /><small>{name}</small>
            </Link></li>
          ) : null; })}</ul>
        </section>
        <InstallHint />
      </div>
    </main>
  );
}
const Mine = ({ children }: { children: ReactNode[] }) => (children.some(Boolean) ? <nav className="hm-mine" aria-label={home.mine}>{children}</nav> : null);

/** 卡片下面一排，有才出：别的没听完的，和在「找」里存下的几组。横着滑 */
function Strip() {
  const learn = useLearn(), v = useDeck(), now = (v.before ?? v).ids[(v.before ?? v).at], half = halfClips(learn).filter((id) => id !== now).length;
  if (!half && !learn.groups.length) return null;
  return (
    <nav className="hm-strip" aria-label={home.strip}>
      {half ? <Link to="/records"><History size={18} aria-hidden="true" />{home.half(half)}</Link> : null}
      {learn.groups.map((g) => <button key={g.name} type="button" aria-label={home.playGroup(g.name)} onClick={() => playFilter(g.filter, { mix: true })}><Play size={16} fill="currentColor" aria-hidden="true" /><span>{g.name}</span></button>)}
    </nav>
  );
}

/** 上次停在哪儿。中途插进来听别的，写的还是原来那张列表。正在放的时候不出：底下的小播放条已经在说了 */
function Resume() {
  const v = useDeck(), x = v.before ?? { ids: v.ids, at: v.at, line: v.line, end: v.ended }, id = x.ids[x.at], on = !!id && !v.playing;
  // 要在点击里直接放，不然 iPhone 不让出声
  const start = () => { deck.resume(); go('/play'); };
  useKeys({ Enter: on && start });
  if (!on) return null;
  // 手帐里的、各种问法是临时拼起来的，编号写成 say/1.1、asks/1.1、book/last
  const [kind, arg = ''] = id.split('/'), book = kind === 'book', at = book ? common.names.book : place.signs[isMade(id) ? UNITS[unitOf(arg)]?.scene : sceneNoOf(id)] ?? '';
  const text = isMade(id) && !book ? home.made(at, kind === 'say' ? common.names.mine : common.names.phrases) : x.end ? home.ended(at, book) : home.at(at, x.line + 1);
  return (
    <button type="button" className="hm-go" onClick={start} data-main>
      <span className="face" aria-hidden="true"><Play size={24} fill="currentColor" /></span>
      <span className="tx"><small>{home.resume}</small><strong>{text}</strong></span>
      <ChevronRight size={22} aria-hidden="true" />
    </button>
  );
}
