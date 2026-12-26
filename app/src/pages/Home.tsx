/** 首页：最上面一张大卡，只答「现在点哪里」；下面是方图，按生活分六组。不问问题，不替他挑别的 */
import { useEffect, useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { common, home } from '../copy';
import { UNITS } from '../content';
import { useSavedClips } from '../offline';
import { deck, useDeck } from '../play/deck';
import { playUnit, resumeLast } from '../play/open';
import { bloomsOf, homeHint, type Bloom, type Hint } from '../review/home';
import { go } from '../router';
import { useLearn } from '../store';
import { Link, Pix, Zh } from '../ui';
import InstallHint from '../ui/InstallHint';
import { useKeys } from '../ui/keys';
import { Settle } from '../ui/settle';
import { mixOf, nameOf, pathOf, ScenePic } from '../world';
import { useOnline, useSavedScenes } from '../world/saved';
import { thing } from '../world/things';
import { Flowers, Sign, spotName } from '../world/Town';
import { canPlay, cardOf, FIRST_UNIT, GROUPS, lineOf, TEMPLE, type Card } from './HomeCard';
import './Home.css';

export default function Home() {
  const learn = useLearn(), v = useDeck(), online = useOnline(), saved = useSavedScenes(), have = useSavedClips(), lit = online ? null : saved, blooms = useMemo(() => bloomsOf(learn), [learn]);
  // 没网的时候，放不出来的，大卡不出
  const card = cardOf(learn, v), can = online || card.here || canPlay(card.k, have, learn);
  const spot = (no: number) => <Spot key={no} no={no} off={!!lit && !lit.includes(no)} bloom={blooms[no]} />;
  return (
    <main className="page wide hm">
      <h1 className="vh">{common.app}</h1>
      {lit ? <p className="hm-off" role="status">{lit.length || can ? home.lit : home.off}</p> : null}
      <Top card={can ? card : null} />
      <InstallHint />
      <div className="hm-groups">{GROUPS.map(({ id, places }) => (
        <section key={id} aria-labelledby={`hm-${id}`}><h2 id={`hm-${id}`}>{home.groups[id]}</h2><ul>{places.map((no) => <li key={no}>{spot(no)}</li>)}</ul></section>
      ))}</div>
      {spot(TEMPLE)}
    </main>
  );
}

/** 一个地方。寺子屋是横的一条，样子在 Home.css */
const Spot = ({ no, off, bloom }: { no: number; off: boolean; bloom?: Bloom }) => (
  <Link className={`hm-spot${no === TEMPLE ? ' long' : ''}${off ? ' off' : ''}`} to={pathOf(no)} aria-label={spotName(no)}><ScenePic scene={no} lazy /><Sign no={no} /><Flowers no={no} bloom={bloom} /></Link>
);

/** 大卡：这件事的画、名字、一行小字、绿的键，整块都能点。正在放的时候也在，不然页面会跳。底下有时多一行，一次只一行 */
function Top({ card }: { card: Card | null }) {
  const learn = useLearn(), online = useOnline(), have = useSavedClips(), clip = card && !card.here ? card.clip : undefined;
  // 没网的时候，放不出来的不提
  const hint = useMemo(() => homeHint(learn, Date.now(), (u) => online || canPlay(u, have, learn)), [learn, online, have]);
  const start = () => { if (card?.here) go('/play'); else if (card?.way === 'start') playUnit(FIRST_UNIT); else resumeLast(); };
  useKeys({ Enter: !!card && start });
  // 点了马上出声：要放的那段先读好
  useEffect(() => { if (!clip) return; const x = setTimeout(() => deck.warm(clip), 250); return () => clearTimeout(x); }, [clip]);
  if (!card && !hint) return null;
  return (
    <div className="box hm-card">
      {card ? <Settle on={`${card.k}/${card.way}`}><button type="button" className="hm-go" onClick={start} data-main><Inside card={card} /></button></Settle> : null}
      {hint ? <More hint={hint} /> : null}
    </div>
  );
}
const GO = { start: common.names.start, resume: common.names.resume, drill: common.names.drill, again: common.replay };
function Inside({ card }: { card: Card }) {
  const { k, way } = card, unit = UNITS[k], scene = unit?.scene ?? Number(k.slice(1)), line = lineOf(card);
  return <>
    <ScenePic key={k} scene={scene} unit={unit?.id} />
    <span className="hm-in"><strong><Zh>{unit ? nameOf(k) : mixOf(scene)}</Zh></strong>{line ? <small><Zh>{line}</Zh></small> : null}<span className="btn primary wide">{GO[way]}</span></span>
  </>;
}
const More = ({ hint: h }: { hint: Hint }) => (
  <Link className="hm-more" to={h.to === 'try' ? `/try/${h.unit}` : '/review/go'}>
    <Pix name={h.to === 'try' ? thing(h.unit).icon : 'notebook'} size={32} /><b>{h.to === 'try' ? home.tryNew(thing(h.unit).name) : home.last(h.what, h.when)}</b><ChevronRight size={20} aria-hidden="true" />
  </Link>
);
