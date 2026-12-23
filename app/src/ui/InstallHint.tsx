/** 「加到主屏幕」：iPhone / iPad 的 Safari 会清掉久没打开的网站的记录。首页放小卡片，设置页放说明。 */
import { useState } from 'react';
import { closeHint, groups, hintSeen } from '../store';
import { Btn } from '.';
import './InstallHint.css';

/** iPhone / iPad 上的 Safari。别的浏览器、微信里的网页加法不一样，不算。iPad 的 Safari 自称是 Mac，靠触屏认 */
export const iosSafari = (ua: string, touch: number): 'iPhone' | 'iPad' | null =>
  !/Version\/[\d.]+ (Mobile\/\w+ )?Safari\/[\d.]+$/.test(ua) ? null : /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'iPad' : null;
/** 能加、还没加：返回叫什么设备。从主屏幕打开的不算 */
const device = () => ((navigator as { standalone?: boolean }).standalone ? null : iosSafari(navigator.userAgent, navigator.maxTouchPoints));

/** 为什么要加、怎么加。不需要时什么都不显示 */
export function InstallHelp() {
  const name = device();
  return name ? (
    <div className="ih-help">
      <p>一周没打开，{name} 会清掉练习记录。加到主屏幕就不会了。</p>
      <ol>
        <li>先在设置里导出备份。</li>
        <li>点 Safari 的分享按钮，选「添加到主屏幕」。</li>
        <li>从主屏幕打开，在设置里点「从备份恢复」。</li>
      </ol>
    </div>
  ) : null;
}

/** 首页的小卡片：练过 3 组以上才出，点过「知道了」不再出 */
export default function InstallHint() {
  const [on, set] = useState(() => !!device() && groups() >= 3 && !hintSeen());
  return on ? (
    <section className="card ih-card" aria-label="把 Kiwari 加到主屏幕">
      <h2 className="h3">把 Kiwari 加到主屏幕</h2>
      <InstallHelp />
      <Btn small onClick={() => { closeHint(); set(false); }}>知道了</Btn>
    </section>
  ) : null;
}
