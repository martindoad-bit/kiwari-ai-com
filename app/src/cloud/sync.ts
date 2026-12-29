/**
 * 同步：取下来，跟这边的合，推上去；撞上了（别的设备先推了）再来一遍。
 * 这里不认识学习记录里有什么。怎么拿出来、怎么合、怎么放回去，三个函数由外面给：
 *   pack()      这台设备上现在的整份（能写成 JSON 的）
 *   join(a, b)  两份合一份，两边有的都留。只能留一个的（比如速度拨在哪），留 a 的
 *   open(x)     合好的放回这台设备
 * 三个都要当场做完，不能等：合的时候他还在练，中间一等，刚答的那题就没了。join 要经得起重复：join(x, x) 就是 x，合过的再合一遍不变。
 */
import { call } from './call';
import { getCloud, me, setDoing, setMe, sub, type State } from './me';
import { markOf, pack as zip, unpack } from './zip';
import { where } from './where';

export type Pack = () => unknown;
export type Open = (x: unknown) => void;
export type Join = (a: unknown, b: unknown) => unknown;
interface Box { v: number; data?: string }

let running: Promise<State> | null = null, more = false;
/** 对一次。从不抛错，回来的是对完的状态。正在对的时候又叫，对完这次接着再对一次 */
export function sync(pack: Pack, open: Open, join: Join): Promise<State> {
  if (running) { more = true; return running; }
  if (!where() || !me().token) return Promise.resolve(getCloud().state);
  running = (async () => {
    let ok = false, left = 4;   // 他一直在动，就先到这儿，下一回再来
    try {
      do {
        more = false; setDoing('busy'); const { token } = me(); ok = await once(pack, open, join);
        // 中间退出了：到此为止，不算没对上。换了号：给新的这个从头对一次
        if (me().token !== token) { ok = true; more = !!me().token; }
      } while (ok && more && --left);
    } catch { ok = false; }
    running = null;
    setDoing(ok ? null : 'waiting');
    return getCloud().state;
  })();
  return running;
}

/**
 * 这边动过，就把云上的整份取下来合，不图省事直接盖：哪天这边的记录读坏了、被清掉了，盖上去云上的也没了。云上的只会变多。
 * 每等过一回，都要再看一眼还是不是原来那个人登录着：退出以后可能已经把记录清掉了，不能又放回来；换了号，不能推到别人那份里。
 */
async function once(pack: Pack, open: Open, join: Join): Promise<boolean> {
  const { token, v, mark } = me(), left = () => me().token !== token, still = mark !== '' && markOf(pack()) === mark;
  const got = await call<Box>(still ? `/box?have=${v}` : '/box', { method: 'GET', mine: true, secs: 30 });
  if (!got.ok) return false;
  if (still && got.x.v === v && got.x.data === undefined) { more ||= markOf(pack()) !== mark; return keep(token, v, mark); }
  let box = got.x;
  for (let n = 0; n < 5; n++) {
    const theirs = box.data === undefined ? null : await unpack(box.data);
    if (left()) return false;
    // 从这里到 open，中间不等
    const mine = pack(), was = markOf(mine);
    // 设置听谁的：这台刚登录，或者上次对完就没动过，听云上的；动过，听这台的
    const both = theirs === null ? mine : mark === '' || was === mark ? join(theirs, mine) : join(mine, theirs), now = markOf(both);
    if (now !== was) open(both);
    /** 放回去再拿出来，才是这边真的样子：放的时候可能理过一遍 */
    const here = now !== was ? markOf(pack()) : was;
    if (theirs !== null && now === markOf(theirs)) return keep(token, box.v, here);
    const data = await zip(both); if (left()) return false;
    const sent = await call<Box>('/box', { method: 'PUT', json: { base: box.v, data }, mine: true, secs: 40 });
    if (sent.ok) return keep(token, sent.x.v, here);
    if (sent.status !== 409) return false;
    box = { v: Number(sent.x.v) || 0, data: typeof sent.x.data === 'string' ? sent.x.data : undefined };
  }
  return false;
}
/** 记下对到哪了。中间退出过、换过人的，不记 */
function keep(token: string | undefined, v: number, mark: string): boolean {
  const x = me(); if (!token || x.token !== token) return false;
  setMe({ ...x, v, mark, at: Date.now() });
  return true;
}

/** 开着的时候隔多久看一次；切回来，离上次不到这么久就不看；练完了等一下再推，连着几题并成一次 */
const EVERY = 5 * 60_000, FRESH = 20_000, SOON = 3_000;
let hand: { soon(): void; now(): Promise<State> } | null = null;
/** 练完一组、听完一段、改了设置，叫一声。没接上、没登录，什么都不做 */
export const poke = () => hand?.soon();
/** 他自己点了「现在同步」：马上对，回来的是对完的状态。正在对的，对完再对一次。没接上、没登录，只说现在是什么状态 */
export const syncNow = (): Promise<State> => hand?.now() ?? Promise.resolve(getCloud().state);
/** 接上，以后自己看着办：打开、切回来、切走、有网了、登录上了、练完、隔几分钟。返回的函数用来断开。整个 App 叫一次 */
export function follow(pack: Pack, open: Open, join: Join): () => void {
  let soon: ReturnType<typeof setTimeout> | undefined, last = 0;
  const go = () => { clearTimeout(soon); soon = undefined; last = Date.now(); return sync(pack, open, join); };
  const seen = () => { if (document.visibilityState === 'hidden') { if (me().token && markOf(pack()) !== me().mark) go(); } else if (getCloud().state === 'waiting' || Date.now() - last > FRESH) go(); };
  const every = setInterval(() => { if (document.visibilityState !== 'hidden') go(); }, EVERY);
  hand = { soon: () => { clearTimeout(soon); soon = setTimeout(go, SOON); }, now: go };
  document.addEventListener('visibilitychange', seen); window.addEventListener('online', go);
  // 登录上了，马上对一次
  let was = getCloud().state;
  const off = sub(() => { const x = getCloud().state, came = was === 'out' && x !== 'out'; was = x; if (came) void go(); });
  void go();
  return () => { off(); clearInterval(every); clearTimeout(soon); hand = null; document.removeEventListener('visibilitychange', seen); window.removeEventListener('online', go); };
}
