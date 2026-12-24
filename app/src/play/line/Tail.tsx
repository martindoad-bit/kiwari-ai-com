/** 原文最后：标题，可以记的几条，这段里问了什么，讲一遍，接着聊 */
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, MessagesSquare, NotebookText, Volume2 } from 'lucide-react';
import { getAsks, type AskHead } from '../../content';
import { calm } from '../../quiet';
import { askName, common, lines as copy, phrases } from '../../copy';
import { cut, noteOf, picksOf } from '../../study/cut';
import { cx } from '../../steps/practice';
import type { Clip } from '../../types';
import { Btn, Ja, Link, Zh } from '../../ui';
import { KeepMark } from '../../ui/Keep';
import { picking } from '../../ui/pick';
import { aside } from './aside';

const words = copy.tail;
/** 先看几条 */
const FEW = 4;

export default function Tail({ clip, loud, onHear }: { clip: Clip; /** 正在放第几句 */ loud: number | null; onHear(line: number): void }) {
  const [all, setAll] = useState(false), picks = picksOf(clip), few = !all && picks.length > FEW + 1 ? picks.slice(0, FEW) : picks, asks = useAsked(clip);
  return (
    <section className="ln-tail">
      {clip.todo ? <p className="ln-todo"><b>{words.todo}</b><Zh>{clip.todo}</Zh></p> : null}
      {picks.length ? (
        <div className="ln-box">
          <h3>{words.picks}</h3>
          <ul>{few.map((p, i) => {
            const l = clip.lines[p.line], x = cut(l, p.s, p.s + p.ja.length);
            return (
              <li key={i} onClick={(e) => { if (!picking(e)) onHear(p.line); }}>
                <button type="button" className={cx('ln-spk', loud === p.line && 'on')} aria-label={common.hear(l.ja)} onClick={(e) => { e.stopPropagation(); onHear(p.line); }}><span><Volume2 size={18} /></span></button>
                <div><Ja p={x} kana /><p className="ln-mean"><Zh>{p.zh}</Zh></p><p className="muted">{p.base !== p.ja ? <b lang="ja">{p.base}</b> : null}<Zh>{p.why}</Zh></p></div>
                <KeepMark note={noteOf(clip, p)} />
              </li>
            );
          })}</ul>
          {few.length < picks.length ? <Btn kind="text" wide onClick={() => setAll(true)}>{words.more(picks.length - few.length)}<ChevronDown size={18} aria-hidden="true" /></Btn> : null}
        </div>
      ) : null}
      {asks.length ? (
        <div className="ln-box">
          <h3>{words.asks}</h3>
          <ul>{asks.map((a) => <li key={a.id}><button type="button" className="ln-ask" onClick={() => aside(`ask/${a.id}`)}><Zh>{askName(a.intent)}</Zh><small>{phrases.ways(a.n, a.intent)}</small><ChevronRight size={18} aria-hidden="true" /></button></li>)}</ul>
        </div>
      ) : null}
      <div className="ln-pair">
        <Link className="btn secondary small" to={`/tell/${clip.id}`}><NotebookText size={18} aria-hidden="true" />{words.tell}</Link>
        {clip.lines.some((l) => l.isMe) ? <Link className="btn secondary small" to={`/talk/${clip.id}`}><MessagesSquare size={18} aria-hidden="true" />{words.talk}</Link> : null}
      </div>
    </section>
  );
}
/** 这段里对方在问的几件事，照先后。只有一种问法的，没什么可听 */
function useAsked(clip: Clip): AskHead[] {
  const [xs, set] = useState<AskHead[]>([]);
  useEffect(() => {
    const ids = [...new Set(clip.lines.flatMap((l) => (l.isMe ? [] : [l.q ?? []].flat())))]; if (!ids.length) return;
    let on = true;
    calm(getAsks).then((all) => { const m = new Map(all.map((a) => [a.id, a])); if (on) set(ids.flatMap((id) => m.get(id) ?? []).filter((a) => a.n > 1)); }, () => {});
    return () => { on = false; };
  }, [clip]);
  return xs;
}
