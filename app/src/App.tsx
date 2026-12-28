import { useEffect, useLayoutEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { common } from './copy';
import { FLAGS } from './flags';
import { replace, usePath } from './router';
import { stopOthers, usePlaying } from './audio';
import { useLearn, useLost } from './store';
import { moved } from './moved';
import { titleOf } from './title';
import { IconBtn, Link, Pix, Toaster } from './ui';
import { Missing } from './pages/ca-kit';
import BrokenNote from './pages/BrokenNote';
import { openSearch } from './pages/search-key';
import { deck, useDeck } from './play/deck';
import MiniBar from './play/MiniBar';
import { ErrorBoundary } from './ui/ErrorBoundary';
import Home from './pages/Home';
import Play from './pages/Play';
import PlacePage from './pages/Place';
import UnitPage from './pages/Unit';
import { tabs, work } from './pages/packs';
import { lazyPage, packOf } from './ui/lazy';
import './App.css';

// 首页、地方页、播放页一打开就有；别的几页晚一点读，第一次打开快些
const Search17 = lazyPage(tabs, 'Search'), Review = lazyPage(tabs, 'Review'), Me = lazyPage(tabs, 'Me'), Downloads = lazyPage(tabs, 'Downloads'), Records = lazyPage(tabs, 'Records'), Known = lazyPage(tabs, 'Known'), SettingsPage = lazyPage(tabs, 'Settings'), Atlas = lazyPage(tabs, 'Atlas');
const Tell = lazyPage(work, 'Tell'), Talk = lazyPage(work, 'Talk'), Ask = lazyPage(work, 'Ask'), Say = lazyPage(work, 'Say'), Drill = lazyPage(work, 'Drill'), Try = lazyPage(work, 'Try'), BankPage = lazyPage(work, 'Bank'), ReviewGo = lazyPage(tabs, 'ReviewGo'), Detail = lazyPage(work, 'Detail');
/** 首页上点一下就到的两样，各自一包：并进上面两包的话，头一回点开要多下三四倍。什么时候先读好看 main.tsx */
export const basics = packOf(() => import('./basics')), speaking = packOf(() => import('./pages/Speak'));
const Basics = lazyPage(basics, 'Basics'), BasicsWords = lazyPage(basics, 'BasicsWords'), BasicsLesson = lazyPage(basics, 'BasicsLesson'), BasicsGo = lazyPage(basics, 'BasicsGo'), Speak = lazyPage(speaking, 'default');

const TABS = [
  { to: '/', name: common.tabs.home, icon: FLAGS.atlas ? 'house' : 'map', on: (p: string) => p === '/' || /^\/(scene|unit|search|basics|speak)\b/.test(p) },
  { to: '/review', name: common.tabs.review, icon: 'notebook', on: (p: string) => p.startsWith('/review') },
  ...(FLAGS.atlas ? [{ to: '/atlas', name: common.names.atlas, icon: 'map', on: (p: string) => /^\/atlas(?:[/?]|$)/.test(p) }] : []),
  { to: '/me', name: common.tabs.me, icon: 'satchel', on: (p: string) => /^\/(me|known|records|settings|downloads)/.test(p) },
];
/** 开关（flags.ts）关了的几页：旧书签回到原先放入口的那一页，返回时不再经过失效的地址 */
const shut = (page: string | undefined) => (page === 'atlas' && !FLAGS.atlas ? '/me' : (page === 'basics' || page === 'speak') && !FLAGS.basics ? '/' : null);
/** 占满整屏、不显示导航的页面 */
function full(p: string[]) {
  if (p[0] === 'play') return <Play id={p[1]} line={p[2]} />;
  if (p[0] === 'tell' && p[1]) return <Tell key={p[1]} id={p[1]} />;
  if (p[0] === 'talk' && p[1]) return <Talk key={p[1]} id={p[1]} />;
  if (p[0] === 'ask' && p[1]) return <Ask key={p[1]} id={p[1]} />;
  if (p[0] === 'say' && p[1]) return <Say key={p[1]} unit={p[1]} />;
  if (p[0] === 'drill' && p[1]) return <Drill key={p[1]} unit={p[1]} />;
  if (p[0] === 'try' && p[1]) return <Try key={p[1]} unit={p[1]} />;
  if (p[0] === 'review' && p[1] === 'go') return <ReviewGo />;
  if (p[0] === 'detail' && p[1]) return <Detail key={p[1]} id={p[1]} />;
  if (p[0] === 'speak' && p[1]) return <Speak key={p[1]} part={p[1]} />;
  if (p[0] === 'basics' && p[1] === 'go') return <BasicsGo />;
  if (p[0] === 'basics' && p[1] === 'words' && p[2]) return <BasicsWords key={p[2]} id={p[2]} />;
  if (p[0] === 'basics' && p[1] === 'lesson' && p[2]) return <BasicsLesson key={p[2]} id={p[2]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'bank') return <BankPage key={p[1]} id={p[1]} />;
  return null;
}
function normal(p: string[]) {
  if (p[0] === 'search') return <Search17 />;
  if (p[0] === 'review') return <Review />;
  if (p[0] === 'basics') return <Basics />;
  if (p[0] === 'speak') return <Speak />;
  if (p[0] === 'me') return <Me />;
  if (p[0] === 'downloads') return <Downloads />;
  if (p[0] === 'scene' && p[1]) return <PlacePage key={p[1]} scene={Number(p[1])} />;
  if (p[0] === 'unit' && p[1]) return <UnitPage key={p[1]} unit={p[1]} />;
  if (p[0] === 'known') return <Known />;
  if (p[0] === 'records') return <Records />;
  if (p[0] === 'settings') return <SettingsPage />;
  if (p[0] === 'atlas') return <Atlas />;
  return p.length ? <Missing what={common.noPage} to="/" label={common.toHome} /> : <Home />;
}

/** 记录存不进去：说一次，过一会儿自己收起来。设置页里本来就写着，不用再盖住导出按钮 */
function LostNote() {
  const lost = useLost(), path = usePath();
  const [shut, setShut] = useState(false);
  useEffect(() => { if (!lost) return; const t = setTimeout(() => setShut(true), 10000); return () => clearTimeout(t); }, [lost]);
  return <div role="status">{lost && !shut && path !== '/settings' ? (
    <div className="toast" style={{ display: 'flex', alignItems: 'center', gap: 6, width: 'min(100% - 32px, 480px)', paddingRight: 4 }}>
      <span>{common.lost}</span><IconBtn label={common.close} style={{ color: 'inherit', background: 'none' }} onClick={() => setShut(true)}><X size={20} /></IconBtn>
    </div>
  ) : null}</div>;
}

/**
 * 窄着打开、后来拉宽的窗口：重开一次，换成手机大小的框（index.html 开头那段，宽不宽也是它说了算）。跟刷新一样，记录都在。
 * 手上有事就先不动，等空下来：正在放声音、正在练、开着弹层、正在打字
 */
function Framed({ path }: { path: string }) {
  const wide = (window as { wide?: MediaQueryList }).wide, { playing, loading } = useDeck(), one = usePlaying();
  const busy = playing || loading || !!one || !!full(path.split('?')[0].split('/').filter(Boolean));
  useEffect(() => {
    if (!wide || busy) return;
    const look = () => { if (wide.matches && !document.querySelector('[role=dialog]') && !document.activeElement?.matches('input,textarea')) location.reload(); };
    const t = setTimeout(look, 400);
    wide.addEventListener('change', look);
    return () => { clearTimeout(t); wide.removeEventListener('change', look); };
  }, [wide, busy, path]);
  return null;
}

export default function App() {
  const { size } = useLearn().prefs, path = usePath();
  useEffect(() => { document.documentElement.dataset.size = String(size); }, [size]);
  return <><ErrorBoundary at={path} onHome={() => { deck.clear(); replace('/'); }}><Pages /></ErrorBoundary><LostNote /><BrokenNote /><Framed path={path} /></>;
}

function Pages() {
  const path = usePath(), parts = path.split('?')[0].split('/').filter(Boolean);
  const old = shut(parts[0]) ?? moved(path);
  useEffect(() => { if (old) replace(old); else document.title = titleOf(path); }, [path, old]);
  // 用 layout：要赶在新页面自动放音之前停掉旧的。播放页的对话不停，下面有小播放条
  useLayoutEffect(() => { stopOthers(); scrollTo(0, 0); }, [path]);
  if (old) return null;
  const task = full(parts);
  if (task) return <>{task}<Toaster /></>;
  const nav = (icon: number) => TABS.map((t) => (
    <Link key={t.to} to={t.to} aria-current={t.on(path) ? 'page' : undefined}><Pix name={t.icon} size={icon} /><span>{t.name}</span></Link>
  ));
  return (
    // 手机上只有首页有这一条；别的页自己写标题，画一直画到顶
    <div className={parts.length ? 'app inner' : 'app'}>
      <header className="mast"><div>
        <Link className="brand" to="/" aria-label={common.brand}><Pix name="onigiri" size={34} />{common.app}</Link>
        <nav aria-label={common.nav}>{nav(30)}</nav>
        <span className="grow" />
        <Link className="iconbtn up" to="/search" onGo={openSearch} aria-label={common.names.search} title={common.names.search}><Search size={22} /></Link>
      </div></header>
      {normal(parts)}
      <div className="bottom"><MiniBar /><nav className="tabbar" aria-label={common.nav}>{nav(34)}</nav></div>
      <Toaster />
    </div>
  );
}
