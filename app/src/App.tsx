import { useEffect, useLayoutEffect, useState } from 'react';
import { BarChart3, Bookmark, LibraryBig, AudioLines, Settings2, X } from 'lucide-react';
import { usePath } from './router';
import { stopAll } from './audio';
import { LOST, useLearn, useLost } from './store';
import { titleOf } from './title';
import { IconBtn, Link, Toaster } from './ui';
import { Missing } from './pages/ca-kit';
import Home from './pages/Home';
import Session from './pages/Session';
import Scenes from './pages/Scenes';
import Scene from './pages/Scene';
import UnitPage from './pages/UnitPage';
import Phrases from './pages/Phrases';
import TestPage from './pages/TestPage';
import BankPage from './pages/BankPage';
import Play from './pages/Play';
import Saved from './pages/Saved';
import Records from './pages/Records';
import SettingsPage from './pages/Settings';

const TABS = [
  { to: '/', name: '练习', icon: AudioLines, on: (p: string) => p === '/' },
  { to: '/scenes', name: '场景', icon: LibraryBig, on: (p: string) => /^\/(scenes|scene|unit)/.test(p) },
  { to: '/saved', name: '收藏', icon: Bookmark, on: (p: string) => p.startsWith('/saved') },
];

/** 占满整屏、不显示导航的页面 */
function full(p: string[]) {
  if (p[0] === 'go') return <Session />;
  if (p[0] === 'play' && p[1]) return <Play key={p[1]} clip={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'phrases') return <Phrases key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'test') return <TestPage key={p[1]} id={p[1]} />;
  if (p[0] === 'unit' && p[1] && p[2] === 'bank') return <BankPage key={p[1]} id={p[1]} />;
  return null;
}
function normal(p: string[]) {
  if (p[0] === 'scenes') return <Scenes />;
  if (p[0] === 'scene' && p[1]) return <Scene key={p[1]} no={Number(p[1])} />;
  if (p[0] === 'unit' && p[1]) return <UnitPage key={p[1]} id={p[1]} />;
  if (p[0] === 'saved') return <Saved />;
  if (p[0] === 'records') return <Records />;
  if (p[0] === 'settings') return <SettingsPage />;
  return p.length ? <Missing what="没有这个页面" to="/" label="回首页" /> : <Home />;
}

/** 记录存不进去：说一次，过一会儿自己收起来。设置页里本来就写着，不用再盖住导出按钮 */
function LostNote() {
  const lost = useLost(), path = usePath();
  const [shut, setShut] = useState(false);
  useEffect(() => { if (!lost) return; const t = setTimeout(() => setShut(true), 10000); return () => clearTimeout(t); }, [lost]);
  return <div role="status">{lost && !shut && path !== '/settings' ? (
    <div className="toast" style={{ display: 'flex', alignItems: 'center', gap: 6, width: 'min(100% - 32px, 480px)', paddingRight: 4 }}>
      <span>{LOST}</span><IconBtn label="关闭" style={{ color: 'inherit', background: 'none' }} onClick={() => setShut(true)}><X size={20} /></IconBtn>
    </div>
  ) : null}</div>;
}

export default function App() { return <><Pages /><LostNote /></>; }

function Pages() {
  const path = usePath(), unit = useLearn().unit;
  useEffect(() => { document.title = titleOf(path, unit); }, [path, unit]);
  const parts = path.split('?')[0].split('/').filter(Boolean);
  // 用 layout：要赶在新页面自动放音之前停掉旧的
  useLayoutEffect(() => { stopAll(); scrollTo(0, 0); }, [path]);
  const task = full(parts);
  if (task) return <>{task}<Toaster /></>;
  const nav = (icon: number) => TABS.map((t) => (
    <Link key={t.to} to={t.to} aria-current={t.on(path) ? 'page' : undefined}><t.icon size={icon} /><span>{t.name}</span></Link>
  ));
  return (
    <div className="app">
      <header className="mast"><div>
        <Link className="brand" to="/" aria-label="Kiwari 首页"><img src="./mark.svg" alt="" />Kiwari</Link>
        <nav aria-label="主导航">{nav(20)}</nav>
        <span className="grow" />
        <Link className="iconbtn" to="/records" aria-current={path === '/records' ? 'page' : undefined} aria-label="练习记录" title="练习记录"><BarChart3 size={22} /></Link>
        <Link className="iconbtn" to="/settings" aria-current={path === '/settings' ? 'page' : undefined} aria-label="设置" title="设置"><Settings2 size={22} /></Link>
      </div></header>
      {normal(parts)}
      <nav className="tabbar" aria-label="主导航">{nav(24)}</nav>
      <Toaster />
    </div>
  );
}
