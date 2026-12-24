/** 记录打不开了：打开时说一次。坏的那份留着，能导出来；有备份的，去恢复 */
import { useState } from 'react';
import { brokenRecord, tellDone, untold } from '../broken';
import { settings } from '../copy';
import { go } from '../router';
import { Btn, Sheet, Zh } from '../ui';
import { saveAs } from './save-as';
import './BrokenNote.css';

const words = settings.broken;
export function saveBroken() {
  const s = brokenRecord(), d = new Date(), two = (n: number) => String(n).padStart(2, '0'); if (s === null) return;
  void saveAs(new Blob([s], { type: 'text/plain' }), words.file(d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())));
}
export default function BrokenNote() {
  const [on, set] = useState(untold), close = () => { tellDone(); set(false); };
  return on ? (
    <Sheet title={words.title} onClose={close}>
      <div className="bn"><p><Zh>{words.about}</Zh></p><div><Btn onClick={saveBroken}>{words.save}</Btn><Btn kind="primary" onClick={() => { close(); go('/settings'); }}>{settings.restore}</Btn></div></div>
    </Sheet>
  ) : null;
}
