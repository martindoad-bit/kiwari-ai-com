/** 原文最后：听完要做什么（只听的才有），和这段常用的几个说法 */
import { Volume2 } from 'lucide-react';
import { common, lines as copy } from '../../copy';
import { cut, noteOf, picksOf } from '../../study/cut';
import { useLearn } from '../../store';
import type { Clip } from '../../types';
import { Ja, Zh } from '../../ui';
import { KeepMark } from '../../ui/Keep';
import { picking } from '../../ui/pick';

const FEW = 4;
export default function Tail({ clip, loud, onHear }: { clip: Clip; /** 正在放第几句 */ loud: number | null; onHear(line: number): void }) {
  const { kana } = useLearn().prefs, picks = picksOf(clip).slice(0, FEW); if (!picks.length && !clip.todo) return null;
  return (
    <section className="ln-tail">
      {clip.todo ? <p className="ln-todo"><Zh>{clip.todo}</Zh></p> : null}
      {picks.length ? (
        <div className="box ln-picks">
          <h3>{copy.tail.picks}</h3>
          <ul>{picks.map((p, i) => {
            const l = clip.lines[p.line], x = cut(l, p.s, p.s + p.ja.length);
            return (
              <li key={i} className={loud === p.line ? 'on' : undefined} onClick={(e) => { if (!picking(e)) onHear(p.line); }}>
                <button type="button" className="ln-spk" aria-label={common.hear(l.ja)} onClick={(e) => { e.stopPropagation(); onHear(p.line); }}><Volume2 size={20} /></button>
                <div><Ja p={x} kana={kana} /><p className="muted"><Zh>{p.zh}</Zh></p></div>
                <KeepMark note={noteOf(clip, p)} />
              </li>
            );
          })}</ul>
        </div>
      ) : null}
    </section>
  );
}
