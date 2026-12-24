/** 「加到主屏幕」：iPhone / iPad 的 Safari 会清掉久没打开的网站的记录。首页放一条小卡片，设置里也有。 */
import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { common, settings } from '../copy';
import { usePath } from '../router';
import { closeHint, getLearn, hintSeen } from '../store';
import { IconBtn, Link, Pix, Zh } from '.';
import './InstallHint.css';

/** iPhone / iPad 上的 Safari。别的浏览器、微信里的网页加法不一样，不算。iPad 的 Safari 自称是 Mac，靠触屏认 */
export const iosSafari = (ua: string, touch: number): 'iPhone' | 'iPad' | null =>
  !/Version\/[\d.]+ (Mobile\/\w+ )?Safari\/[\d.]+$/.test(ua) ? null : /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'iPad' : null;
/** 能加、还没加：返回叫什么设备。从主屏幕打开的不算 */
const device = () => ((navigator as { standalone?: boolean }).standalone ? null : iosSafari(navigator.userAgent, navigator.maxTouchPoints));
const words = settings.install;

/** 设置里的一行，点开才有步骤；从首页的小卡片来的，直接开着。不需要时什么都不显示 */
export function InstallHelp() {
  const name = device(), open = usePath().includes('install');
  return name ? <details className="ih-help" open={open}><summary className="li"><b className="grow">{words.title}</b><ChevronDown size={20} aria-hidden="true" /></summary><p><Zh>{words.why(name)}</Zh></p><ol>{words.steps.map((s) => <li key={s}><Zh>{s}</Zh></li>)}</ol></details> : null;
}

/** 首页的小卡片：第二天再来才出，关了不再出 */
export default function InstallHint() {
  const [on, set] = useState(() => !!device() && Object.keys(getLearn().days).length > 1 && !hintSeen()), name = device();
  return on && name ? (
    <section className="box ih-card">
      <Link to="/settings?install=1"><Pix name="phone" size={40} /><span><b>{words.title}</b><small><Zh>{words.soon(name)}</Zh></small></span></Link>
      <IconBtn label={common.close} onClick={() => { closeHint(); set(false); }}><X size={20} /></IconBtn>
    </section>
  ) : null;
}
