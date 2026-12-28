/** 列表：接下来放什么，全看得见。按事情分开，都是拨着的那一堆；正放着的这件事，简单、稍难、长对话都摆出来。点哪段放哪段 */
import { useLayoutEffect, useRef } from 'react';
import { AudioLines } from 'lucide-react';
import { common, play } from '../copy';
import { headOf } from '../engine';
import { groupsOf, type Group } from '../pages/PlayPiles';
import { useLearn } from '../store';
import { Sheet, Zh } from '../ui';
import { thing } from '../world/things';
import { deck, nowId } from './deck';
import { unitAt } from './list';
import { playUnit } from './open';
import './ListSheet.css';

export default function ListSheet({ onClose }: { onClose(): void }) {
  const { clips } = useLearn(), { ids, src } = deck.list(), v = deck.view, id = nowId(v), now = useRef<HTMLButtonElement>(null);
  // 打开时，正在放的那一行在看得见的地方。不用 offsetTop：每一行都写着 content-visibility，它是从自己那一行算起的，总是 0
  useLayoutEffect(() => { const b = now.current, box = b?.closest('.sheet'); if (b && box) box.scrollTop += b.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3; }, []);
  // 混着听的一件事只放一段，不分开写。点出去听的那一段，不展开它那件事
  const heads = src?.by !== 'mix', groups = heads ? groupsOf(src, ids, v.before ? null : unitAt(v.src, v.ids, v.at)) : [{ unit: '', pile: null, ids }];
  // 别的堆里的一段：只放这一段，开关不动，跟从那件事的单子里点是一样的
  const pick = (g: Group, x: string) => { if (x !== id) { const i = ids.indexOf(x); if (i >= 0) deck.jump(i); else playUnit(g.unit, { clip: x }); } onClose(); };
  return (
    <Sheet title={play.menu.list} onClose={onClose}>
      <ol className="pq">{groups.flatMap((g) => g.ids.map((x, i) => (
        <li key={`${g.unit}/${x}`}>
          {heads && !i ? <h3>{g.pile ? play.pile(thing(g.unit).name, common.names[g.pile]) : thing(g.unit).name}</h3> : null}
          <button type="button" ref={x === id ? now : undefined} className={`li${x === id ? ' now' : clips[x]?.heard ? ' heard' : ''}`} aria-current={x === id ? 'true' : undefined} onClick={() => pick(g, x)}>
            <b className="grow"><Zh>{headOf(x)?.s ?? ''}</Zh></b>{x === id ? <AudioLines size={20} aria-hidden="true" /> : null}
          </button>
        </li>
      )))}</ol>
    </Sheet>
  );
}
