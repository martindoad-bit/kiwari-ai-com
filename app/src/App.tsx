import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ComponentType, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { common } from './copy';
import { FLAGS } from './flags';
import { moveOnce } from './memory/move';
import { pageOf, type Page, type PageName, type Tab } from './moved';
import { replace, up, usePath } from './router';
import { stopOthers, usePlaying } from './audio';
import { soon } from './quiet';
import { fixForms, fixMem, fixTime, getBase, getForms, getLearn, getMem, getTime, joinBackup, joinForms, joinMem, updateForms, updateMem, useBase, useForms, useLearn, useLost, useMem } from './store';
import { fixAwards, getAwards, joinAwards, useAwards } from './store/awards';
import { fixBase, joinBase } from './store/base';
import { takeTime } from './store/time';
import type { Learn } from './types';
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
import { lazyPage, packOf, type Pack } from './ui/lazy';
import './App.css';

/** 首页上点一下就到的几样，和寺子屋里的变形（formPages），各自一包：并进 packs.ts 那两包的话，头一回点开要多下好几倍。什么时候先读好看 main.tsx */
export const words = packOf(() => import('./vocab/pages')), lines = packOf(() => import('./phrases/pages')), speaking = packOf(() => import('./pages/Speak')), start = packOf(() => import('./grade/pages')), formPages = packOf(() => import('./forms/pages'));

type Any = ComponentType<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
interface Screen { draw(at: Page): ReactNode; /** 晚读的：在哪一包里 */ from?: Pack<unknown> }
/** 一打开就有的 */
const now = (draw: Screen['draw']): Screen => ({ draw });
/** 晚一点读的，第一次打开快些。换了哪件事、哪一本，从头画 */
function late<M extends Record<K, Any>, K extends string>(from: Pack<M>, name: K, props?: (at: Page) => ComponentProps<M[K]>): Screen {
  const C: Any = lazyPage(from, name);
  return { from, draw: (at) => <C key={`${at.page}/${at.id}`} {...props?.(at)} /> };
}
const id = (at: Page) => ({ id: at.id! }), unit = (at: Page) => ({ unit: at.id! }), of = (at: Page) => ({ of: at.id! });
/** 哪一页画什么。地址认成哪一页、占不占满屏、返回去哪，都在 moved.ts */
export const SCREENS: Record<PageName, Screen> = {
  home: now(() => <Home />), scene: now((at) => <PlacePage key={at.id} scene={Number(at.id)} />), unit: now((at) => <UnitPage key={at.id} unit={at.id!} />), play: now((at) => <Play id={at.id} line={at.line} />),
  missing: now(() => <Missing what={common.noPage} to="/" label={common.toHome} />),
  words: late(words, 'Words'), wordsLearn: late(words, 'WordsLearn'), wordsGo: late(words, 'WordsGo'), wordsBook: late(words, 'WordsBook', id),
  lines: late(lines, 'Lines'), linesLearn: late(lines, 'LinesLearn'), linesGo: late(lines, 'LinesGo'), linesGroup: late(lines, 'LinesGroup', id),
  forms: late(formPages, 'Forms', of), formsGo: late(formPages, 'FormsGo', of), formsSay: late(formPages, 'FormsSay', of), formsWords: late(formPages, 'FormsWords', of), form: late(formPages, 'FormOne', id), formGo: late(formPages, 'FormGo', id),
  speak: late(speaking, 'default'), reply: late(speaking, 'default', () => ({ part: 'reply' })), topic: late(speaking, 'default', () => ({ part: 'topic' })), start: late(start, 'Start'),
  search: late(tabs, 'Search'), review: late(tabs, 'Review'), reviewGo: late(tabs, 'ReviewGo'), atlas: late(tabs, 'Atlas'), me: late(tabs, 'Me'), known: late(tabs, 'Known'), records: late(tabs, 'Records'), downloads: late(tabs, 'Downloads'), settings: late(tabs, 'Settings'),
  tell: late(work, 'Tell', id), detail: late(work, 'Detail', id), talk: late(work, 'Talk', id), ask: late(work, 'Ask', id), say: late(work, 'Say', unit), drill: late(work, 'Drill', unit), try: late(work, 'Try', unit), bank: late(work, 'Bank', id),
};

const TABS: { tab: Tab; to: string; name: string; icon: string }[] = [
  { tab: 'home', to: '/', name: common.tabs.home, icon: FLAGS.atlas ? 'house' : 'map' },
  { tab: 'review', to: '/review', name: common.tabs.review, icon: 'notebook' },
  ...(FLAGS.atlas ? [{ tab: 'atlas' as const, to: '/atlas', name: common.names.atlas, icon: 'map' }] : []),
  { tab: 'me', to: '/me', name: common.tabs.me, icon: 'satchel' },
];

/** 占满屏的页自己画顶栏上的叉。它那一包还没读到、没网读不到的时候，叉由这里先给，走得掉 */
function Out({ from, to }: { from: Pack<unknown>; to: string }) {
  const [got, set] = useState(!!from.got);
  useEffect(() => { if (got) return; let on = true; from.get().then(() => { if (on) set(true); }, () => {}); return () => { on = false; }; }, [from, got]);
  return got ? null : <header className="taskbar"><div><IconBtn up label={common.exit} onClick={() => up(to)}><X size={22} /></IconBtn></div></header>;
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
  const at = pageOf(path), busy = playing || loading || !!one || (at.to === undefined && at.full);
  useEffect(() => {
    if (!wide || busy) return;
    const look = () => { if (wide.matches && !document.querySelector('[role=dialog]') && !document.activeElement?.matches('input,textarea')) location.reload(); };
    const t = setTimeout(look, 400);
    wide.addEventListener('change', look);
    return () => { clearTimeout(t); wide.removeEventListener('change', look); };
  }, [wide, busy, path]);
  return null;
}

/**
 * 老课程的词搬进单词。打开时 main.tsx 先搬过一回，再画页面；这里管后来的：恢复了备份、别的设备同步过来、还开着的旧版又学了几个，底子一变就再搬。
 * 用 layout：赶在画出来之前，不会先看见 0 再跳
 */
function useMoved() { const base = useBase(); useLayoutEffect(moveOnce, [base]); }

/* ---------- 云：FLAGS.cloud 开着才有。怎么对、什么时候对，看 cloud/sync.ts；它不认识记录里有什么，拿、合由这里给 ---------- */
/** 这台设备上的整份，跟备份一个写法。练习时间里「我是哪台」不带：各台不一样，带上就永远对不齐，你推我我推你 */
function whole() { const { me: _, ...time } = getTime(); return { app: 'kiwari', version: 17, learn: getLearn(), awards: getAwards(), base: getBase(), mem: getMem(), time, forms: getForms() }; }
type Whole = ReturnType<typeof whole>;
let mine: Whole | null = null;
export const pack = () => (mine = whole());
/**
 * 把云上的并进这台，再把这台现在的样子交回去。合的规矩都是 store 的，跟恢复备份一样：谁也不丢。
 * readBackup 要等一下，这里不能等（一等，刚答的那题就没了），所以几样各自并。时间要在记录前面：反过来，别的设备听的会按这台以前听的再记一遍
 */
export const join = (a: unknown, b: unknown) => {
  const x = (a === mine ? b : a) as Partial<Whole> | null;
  // 以后的版本写的，这一版读不全：不碰，等这台更新
  if (x?.app !== 'kiwari' || !x.learn || Number(x.version) > 17) throw new Error('box');
  const time = fixTime(x.time), base = fixBase(x.base), stars = fixAwards(x.awards), mem = fixMem(x.mem), forms = fixForms(x.forms);
  if (time) takeTime(time); if (base) joinBase(base); if (stars) joinAwards(stars); if (mem) updateMem((m) => joinMem(m, mem)); if (forms) updateForms((f) => joinForms(f, forms));
  joinBackup(x.learn as Learn); moveOnce();
  return pack();
};
/** join 里已经并进来了 */
const open = () => {};
/** 一趟要把整份取下来再推上去：隔这么久才跑一趟，中间记的并在一起 */
const EACH = 30_000;
function Cloud() {
  const [poke, setPoke] = useState<(() => void) | null>(null), last = useRef(0), l = useLearn(), mem = useMem(), base = useBase(), stars = useAwards(), forms = useForms();
  useEffect(() => {
    let on = true, off = () => {};
    // 眼前这页先画出来
    const t = setTimeout(() => soon(() => { void import('./cloud').then((c) => { if (on) { off = c.follow(pack, open, join); setPoke(() => c.poke); } }, () => {}); }), 1_200);
    return () => { on = false; clearTimeout(t); off(); };
  }, []);
  // 记了东西叫一声。停在哪句、去过哪儿、练了几秒，一段里要变好几回，不为它们跑一趟：切走的时候、隔几分钟，它自己会一起带上
  useEffect(() => {
    if (!poke) return;
    const t = setTimeout(() => { last.current = Date.now(); poke(); }, Math.max(0, last.current + EACH - Date.now()));
    return () => clearTimeout(t);
  }, [poke, mem, base, stars, forms, l.clips, l.cards, l.book, l.packs, l.asks, l.tests, l.bank, l.blooms, l.done, l.tries, l.prefs]);
  return null;
}

export default function App() {
  const { size } = useLearn().prefs, path = usePath();
  useMoved();
  useEffect(() => { document.documentElement.dataset.size = String(size); }, [size]);
  return <><ErrorBoundary at={path} onHome={() => { deck.clear(); replace('/'); }}><Pages /></ErrorBoundary><LostNote /><BrokenNote /><Framed path={path} />{FLAGS.cloud ? <Cloud /> : null}</>;
}

function Pages() {
  const path = usePath(), at = pageOf(path);
  // 旧版的地址、开关关了的：去它现在在的那一页。用 up：上一页正好就是那儿的，退回去，不会按一次返回还在原地
  useEffect(() => { if (at.to !== undefined) up(at.to); else document.title = titleOf(path); }, [path, at.to]);
  // 用 layout：要赶在新页面自动放音之前停掉旧的。播放页的对话不停，下面有小播放条
  useLayoutEffect(() => { stopOthers(); scrollTo(0, 0); }, [path]);
  if (at.to !== undefined) return null;
  const { draw, from } = SCREENS[at.page];
  if (at.full) return <>{from ? <Out key={at.page} from={from} to={at.up ?? '/'} /> : null}{draw(at)}<Toaster /></>;
  const nav = (icon: number) => TABS.map((t) => (
    <Link key={t.to} to={t.to} aria-current={t.tab === at.tab ? 'page' : undefined}><Pix name={t.icon} size={icon} /><span>{t.name}</span></Link>
  ));
  return (
    // 手机上只有首页有这一条；别的页自己写标题，画一直画到顶
    <div className={at.page === 'home' ? 'app' : 'app inner'}>
      <header className="mast"><div>
        <Link className="brand" to="/" aria-label={common.brand}><Pix name="onigiri" size={34} />{common.app}</Link>
        <nav aria-label={common.nav}>{nav(30)}</nav>
        <span className="grow" />
        <Link className="iconbtn up" to="/search" onGo={openSearch} aria-label={common.names.search} title={common.names.search}><Search size={22} /></Link>
      </div></header>
      {draw(at)}
      <div className="bottom"><MiniBar /><nav className="tabbar" aria-label={common.nav}>{nav(34)}</nav></div>
      <Toaster />
    </div>
  );
}
