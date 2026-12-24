import { useEffect, useLayoutEffect, useState } from 'react';
import { History, Map, NotebookPen, Search, Settings2, X } from 'lucide-react';
import { common } from './copy';
import { replace, usePath } from './router';
import { stopOthers } from './audio';
import { useLearn, useLost } from './store';
import { titleOf } from './title';
import { IconBtn, Link, Toaster } from './ui';
import { Missing } from './pages/ca-kit';
import { deck } from './play/deck';
import MiniBar from './play/MiniBar';
import { ErrorBoundary } from './ui/ErrorBoundary';
import Home from './pages/Home';
import Play from './pages/Play';
import PlacePage from './pages/Place';
import { tabs, work } from './pages/packs';
import { lazyPage } from './ui/lazy';

// 首页、地方页、播放页一打开就有；别的几页晚一点读，第一次打开快些
const Find = lazyPage(tabs, 'Find'), Book = lazyPage(tabs, 'Book'), Records = lazyPage(tabs, 'Records'), SettingsPage = lazyPage(tabs, 'Settings');
const Tell = lazyPage(work, 'Tell'), Talk = lazyPage(work, 'Talk'), Phrases = lazyPage(work, 'Phrases'), QuickPage = lazyPage(work, 'Quick'), TestPage = lazyPage(work, 'Test'), BankPage = lazyPage(work, 'Bank');

const TABS = [
  { to: '/', name: common.tabs.home, icon: Map, on: (p: string) => p === '/' || /^\/(scene|unit)\//.test(p) },
  { to: '/find', name: common.tabs.find, icon: Search, on: (p: string) => p.startsWith('/find') },
  { to: '/book', name: common.tabs.book, icon: NotebookPen, on: (p: string) => p.startsWith('/book') },
];
/** 旧版的地址，有人存过书签 */
function moved(p: string[], query: string): string | null {
  if (p[0] === 'saved') return '/book';
  if (p[0] === 'go' || p[0] === 'listen' || p[0] === 'stream') return '/play';
  if (p[0] === 'scenes') return `/find${query ? `?${query}` : ''}`;
  if (p[0] === 'play' && p[2] === 'say') return `/tell/${p[1]}`;
  return null;
}

/** 占满整屏、不显示导航的页面 */
function full(p: string[]) {
  if (p[0] === 'play') return <Play id={p[1]} line={p[2]} />;
  if (p[0] === 'tell' && p[1]) return <Tell key={p[1]} id={p[1]} />;
  if (p[0] === 'talk' && p[1]) return <Talk key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'phrases') return <Phrases key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'quick') return <QuickPage key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'test') return <TestPage key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'bank') return <BankPage key={p[1]} id={p[1]} />;
  return null;
}
function normal(p: string[]) {
  if (p[0] === 'find') return <Find />;
  if (p[0] === 'scene' && p[1]) return <PlacePage key={p[1]} scene={Number(p[1])} />;
  if (p[0] === 'unit' && p[1]) return <PlacePage key={p[1]} unit={p[1]} />;
  if (p[0] === 'book') return <Book />;
  if (p[0] === 'records') return <Records />;
  if (p[0] === 'settings') return <SettingsPage />;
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

export default function App() {
  const { size } = useLearn().prefs, path = usePath();
  useEffect(() => { document.documentElement.dataset.size = String(size); }, [size]);
  return <><ErrorBoundary at={path} onHome={() => { deck.clear(); replace('/'); }}><Pages /></ErrorBoundary><LostNote /></>;
}

function Pages() {
  const path = usePath(), [where, query = ''] = path.split('?'), parts = where.split('/').filter(Boolean), old = moved(parts, query);
  useEffect(() => { if (old) replace(old); else document.title = titleOf(path); }, [path, old]);
  // 用 layout：要赶在新页面自动放音之前停掉旧的。播放页的对话不停，下面有小播放条
  useLayoutEffect(() => { stopOthers(); scrollTo(0, 0); }, [path]);
  if (old) return null;
  const task = full(parts);
  if (task) return <>{task}<Toaster /></>;
  const nav = (icon: number) => TABS.map((t) => (
    <Link key={t.to} to={t.to} aria-current={t.on(path) ? 'page' : undefined}><t.icon size={icon} /><span>{t.name}</span></Link>
  ));
  return (
    <div className="app">
      <header className="mast"><div>
        <Link className="brand" to="/" aria-label={common.brand}><img src="./mark.svg" alt="" />{common.app}</Link>
        <nav aria-label={common.nav}>{nav(20)}</nav>
        <span className="grow" />
        <Link className="iconbtn" to="/records" aria-current={path === '/records' ? 'page' : undefined} aria-label={common.records} title={common.records}><History size={22} /></Link>
        <Link className="iconbtn" to="/settings" aria-current={path === '/settings' ? 'page' : undefined} aria-label={common.settings} title={common.settings}><Settings2 size={22} /></Link>
      </div></header>
      {normal(parts)}
      <div className="bottom"><MiniBar /><nav className="tabbar" aria-label={common.nav}>{nav(24)}</nav></div>
      <Toaster />
    </div>
  );
}
