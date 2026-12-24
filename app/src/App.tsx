import { useEffect, useLayoutEffect, useState } from 'react';
import { AudioLines, BarChart3, LibraryBig, NotebookPen, Settings2, X } from 'lucide-react';
import { common } from './copy';
import { replace, usePath } from './router';
import { stopAll } from './audio';
import { useLost } from './store';
import { titleOf } from './title';
import { IconBtn, Link, Toaster } from './ui';
import { Missing } from './pages/ca-kit';
import Home from './pages/Home';
import Listen from './pages/Listen';
import Say from './pages/Say';
import Stream from './pages/Stream';
import Scenes from './pages/Scenes';
import Scene from './pages/Scene';
import UnitPage from './pages/UnitPage';
import Phrases from './pages/Phrases';
import QuickPage from './pages/QuickPage';
import TestPage from './pages/TestPage';
import BankPage from './pages/BankPage';
import Book from './pages/Book';
import Records from './pages/Records';
import SettingsPage from './pages/Settings';

const TABS = [
  { to: '/', name: common.tabs.listen, icon: AudioLines, on: (p: string) => p === '/' },
  { to: '/scenes', name: common.tabs.scenes, icon: LibraryBig, on: (p: string) => /^\/(scenes|scene|unit)/.test(p) },
  { to: '/book', name: common.tabs.book, icon: NotebookPen, on: (p: string) => p.startsWith('/book') },
];
/** 旧版的地址，有人存过书签 */
const MOVED: Record<string, string> = { saved: '/book', go: '/listen' };

/** 占满整屏、不显示导航的页面 */
function full(p: string[]) {
  if (p[0] === 'listen') return <Listen />;
  if (p[0] === 'stream') return <Stream />;
  if (p[0] === 'play' && p[1]) return p[2] === 'say' ? <Say key={p[1]} id={p[1]} /> : <Listen key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'phrases') return <Phrases key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'quick') return <QuickPage key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'test') return <TestPage key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'bank') return <BankPage key={p[1]} id={p[1]} />;
  return null;
}
function normal(p: string[]) {
  if (p[0] === 'scenes') return <Scenes />;
  if (p[0] === 'scene' && p[1]) return <Scene key={p[1]} no={Number(p[1])} />;
  if (p[0] === 'unit' && p[1]) return <UnitPage key={p[1]} id={p[1]} />;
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

export default function App() { return <><Pages /><LostNote /></>; }

function Pages() {
  const path = usePath(), parts = path.split('?')[0].split('/').filter(Boolean), moved = MOVED[parts[0]];
  useEffect(() => { if (moved) replace(moved); else document.title = titleOf(path); }, [path, moved]);
  // 用 layout：要赶在新页面自动放音之前停掉旧的
  useLayoutEffect(() => { stopAll(); scrollTo(0, 0); }, [path]);
  if (moved) return null;
  const task = full(parts);
  if (task) return <>{task}<Toaster /></>;
  const nav = (icon: number) => TABS.map((t) => (
    <Link key={t.to} to={t.to} aria-current={t.on(path) ? 'page' : undefined}><t.icon size={icon} /><span>{t.name}</span></Link>
  ));
  return (
    <div className="app">
      <header className="mast"><div>
        <Link className="brand" to="/" aria-label={common.brand}><img src="./mark.svg" alt="" />Kiwari</Link>
        <nav aria-label={common.nav}>{nav(20)}</nav>
        <span className="grow" />
        <Link className="iconbtn" to="/records" aria-current={path === '/records' ? 'page' : undefined} aria-label={common.records} title={common.records}><BarChart3 size={22} /></Link>
        <Link className="iconbtn" to="/settings" aria-current={path === '/settings' ? 'page' : undefined} aria-label={common.settings} title={common.settings}><Settings2 size={22} /></Link>
      </div></header>
      {normal(parts)}
      <nav className="tabbar" aria-label={common.nav}>{nav(24)}</nav>
      <Toaster />
    </div>
  );
}
