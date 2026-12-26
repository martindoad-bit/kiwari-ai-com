/** 添加到主屏幕：首页的卡片，「我的」里的一行，和点开以后的步骤。怎么加、加了没有、关过没有，都问 src/install.ts */
import { useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { common, settings } from '../copy';
import { install } from '../copy/install';
import { askInstall, closeInstall, useInstall, type Device, type Way } from '../install';
import { go } from '../router';
import { getLearn } from '../store';
import { Btn, IconBtn, Link, Pix, Sheet, Zh } from '.';
import './InstallHint.css';

/** 步骤。有记录、又要搬到另一份存储的，第一步就是备份，底下给去设置的按钮：安卓浏览器里添加的还是同一份，不用搬。本来就在设置里的，点了只是收起来 */
export function InstallSteps({ way, device, onClose }: { way: Way; device: Device; onClose: () => void }) {
  const has = Object.keys(getLearn().days).length > 0, move = has && (!!device || way === 'browser');
  return (
    <Sheet title={install.title} onClose={onClose}>
      <ol className="ih-steps">{install.steps(way, device, has).map((s, i) => <li key={s}><Zh>{s}</Zh>{move && !i ? <Link className="btn secondary small" to="/settings" onGo={() => { go('/settings'); onClose(); }}>{settings.title}</Link> : null}</li>)}</ol>
      {device && !has ? <p className="ih-note"><Zh>{install.note}</Zh></p> : null}
    </Sheet>
  );
}

/** 点了以后：浏览器给了安装框的直接弹（前面不能等别的），别的看步骤。打开时是哪种就一直是哪种，看到一半不换；中途加好了就收起来 */
function useAdd() {
  const now = useInstall(), [open, set] = useState<Way | null>(null);
  return {
    ...now,
    tap: () => { if (now.way === 'prompt') void askInstall(); else set(now.way); },
    steps: open && now.way ? <InstallSteps way={open} device={now.device} onClose={() => set(null)} /> : null,
  };
}

/** 「我的」里的一行，放在 .box 里。没添加就一直在，关过首页的卡片也在 */
export function InstallHelp() {
  const { way, tap, steps } = useAdd();
  return way ? <><button type="button" className="li" onClick={tap}><Pix name="phone" size={42} /><span className="grow"><b>{install.title}</b></span><ChevronRight size={20} aria-hidden="true" /></button>{steps}</> : null;
}

/** 首页的卡片：没添加、没关过就出 */
export default function InstallHint() {
  const { way, device, closed, tap, steps } = useAdd();
  return way && !closed ? (
    <>
      <section className="box ih-card" aria-label={install.title}>
        <Pix name="phone" size={40} /><b>{install.title}</b><Btn small onClick={tap}>{install.go(way)}</Btn>
        <IconBtn label={common.close} onClick={closeInstall}><X size={20} /></IconBtn>
        <p>{install.about(way, device).match(/[^，。]+[，。]?/g)?.map((x) => <span key={x}><Zh>{x}</Zh></span>)}</p>
      </section>
      {steps}
    </>
  ) : null;
}
