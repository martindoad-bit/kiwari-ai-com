/** 列表：接下来放什么，全看得见。只摆拨着的那一堆，按事情分开，点哪段放哪段 */
import { useLayoutEffect, useRef } from 'react';
import { AudioLines } from 'lucide-react';
import { common, play } from '../copy';
import { headOf } from '../engine';
import { useLearn } from '../store';
import { Sheet, Zh } from '../ui';
import { thing } from '../world/things';
import { deck } from './deck';
import { hasBoth, levelOf, unitAt } from './list';
import './ListSheet.css';

export default function ListSheet({ onClose }: { onClose(): void }) {
  const { clips } = useLearn(), { ids, at, src } = deck.list(), now = useRef<HTMLButtonElement>(null);
  // 打开时，正在放的那一行在看得见的地方
  useLayoutEffect(() => { const b = now.current, box = b?.closest('.sheet'); if (b && box) box.scrollTop = Math.max(0, b.offsetTop - box.clientHeight / 3); }, []);
  // 混着听的一件事只放一段，不分开写
  const heads = src?.by !== 'mix', units = ids.map((_, i) => unitAt(src, ids, i));
  return (
    <Sheet title={play.menu.list} onClose={onClose}>
      <ol className="pq">{ids.map((id, i) => (
        <li key={id}>
          {heads && units[i] !== units[i - 1] ? <h3>{hasBoth(units[i]) ? play.pile(thing(units[i]).name, common.names[levelOf(id)]) : thing(units[i]).name}</h3> : null}
          <button type="button" ref={i === at ? now : undefined} className={`li${i === at ? ' now' : clips[id]?.heard ? ' heard' : ''}`} aria-current={i === at ? 'true' : undefined} onClick={() => { if (i !== at) deck.jump(i); onClose(); }}>
            <b className="grow"><Zh>{headOf(id)?.s ?? ''}</Zh></b>{i === at ? <AudioLines size={20} aria-hidden="true" /> : null}
          </button>
        </li>
      ))}</ol>
    </Sheet>
  );
}
