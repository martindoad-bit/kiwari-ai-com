/** 「加到主屏幕」：iPhone / iPad 的 Safari 会清掉久没打开的网站的记录。首页放小卡片，设置页放说明。 */
import { useState } from 'react';
import { common } from '../copy';
import { closeHint, heardCount, hintSeen } from '../store';
import { Btn, Zh } from '.';
import './InstallHint.css';

/** iPhone / iPad 上的 Safari。别的浏览器、微信里的网页加法不一样，不算。iPad 的 Safari 自称是 Mac，靠触屏认 */
export const iosSafari = (ua: string, touch: number): 'iPhone' | 'iPad' | null =>
  !/Version\/[\d.]+ (Mobile\/\w+ )?Safari\/[\d.]+$/.test(ua) ? null : /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'iPad' : null;
/** 能加、还没加：返回叫什么设备。从主屏幕打开的不算 */
const device = () => ((navigator as { standalone?: boolean }).standalone ? null : iosSafari(navigator.userAgent, navigator.maxTouchPoints));
/** 听过这么多段，记录才值得留 */
const SOME = 5;

/** 为什么要加、怎么加。不需要时什么都不显示 */
export function InstallHelp() {
  const name = device();
  return name ? (
    <div className="ih-help">
      <p><Zh>{common.install.why(name)}</Zh></p>
      <ol>{common.install.steps.map((s) => <li key={s}><Zh>{s}</Zh></li>)}</ol>
    </div>
  ) : null;
}

/** 首页的小卡片：听过几段才出，点过「知道了」不再出 */
export default function InstallHint() {
  const [on, set] = useState(() => !!device() && heardCount() >= SOME && !hintSeen());
  return on ? (
    <section className="card ih-card" aria-label={common.install.title}>
      <h2 className="h3">{common.install.title}</h2>
      <InstallHelp />
      <Btn small onClick={() => { closeHint(); set(false); }}>{common.ok}</Btn>
    </section>
  ) : null;
}
