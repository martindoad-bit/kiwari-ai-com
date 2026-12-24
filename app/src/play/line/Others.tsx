/** 换个说法：同一问，别的人还会怎么问。跟刚才那句答法一边的在前，答「はい」正好反过来的另起一堆。点哪句放哪句，能收藏；最后是可以怎么答 */
import { LoaderCircle, Volume2 } from 'lucide-react';
import { playOne, stopAll, useLoading, usePlaying, whyFailed } from '../../audio';
import { askName, common, lines as copy } from '../../copy';
import { phraseNote } from '../../pages/ca-kit';
import { usualReplies, type Item } from '../../steps/ask';
import { heapName, Yes } from '../../steps/Bits';
import { useLearn } from '../../store';
import type { Variant } from '../../types';
import { Ja, Sheet, toast, Zh } from '../../ui';
import { KeepMark } from '../../ui/Keep';
import type { Ways } from './asks';

const words = copy.others;
export default function Others({ xs, onClose }: { xs: Ways[]; onClose(): void }) {
  return (
    <Sheet title={words.title} onClose={() => { stopAll(); onClose(); }}>
      <div className="lo">{xs.map(({ ask, heaps }) => {
        const replies = usualReplies(ask).filter((x) => x.p.recording);
        return (
          <section key={ask.id}>
            <h3><Zh>{askName(ask.intent)}</Zh></h3>
            {heaps.map((h) => { const name = heapName(h); return <div key={h.ways[0].id} className="lo-heap">{name ? <h4>{name}</h4> : null}<Rows xs={h.ways} each={!name} /></div>; })}
            {replies.length ? <><h3>{words.answers}</h3><Rows xs={replies} /></> : null}
          </section>
        );
      })}</div>
    </Sheet>
  );
}
/** each：没有小标题的，答「はい」等于什么写在每句后面 */
function Rows({ xs, each }: { xs: Item<Variant | Item['p']>[]; each?: boolean }) {
  const { prefs } = useLearn(), playing = usePlaying(), loading = useLoading();
  const hear = (x: Item) => { if (playing === x.id) { stopAll(); return; } void playOne(x.p.recording!, { key: x.id }).then((ok) => { const why = whyFailed(); if (!ok && why) toast(why); }); };
  return (
    <ul>{xs.map((x) => {
      const on = playing === x.id, yes = each && 'yes' in x.p ? x.p.yes : undefined;
      return (
        <li key={x.id} className={on ? 'on' : undefined} onClick={() => hear(x)}>
          <button type="button" className="ln-spk" aria-label={(on ? common.stopHear : common.hear)(x.p.ja)} onClick={(e) => { e.stopPropagation(); hear(x); }}>{on && loading ? <LoaderCircle size={20} className="ln-spin" /> : <Volume2 size={20} />}</button>
          <div><Ja p={x.p} kana={prefs.kana} /><p className="muted"><Zh>{x.p.zh}</Zh></p>{yes ? <Yes means={yes} /> : null}</div>
          <KeepMark note={phraseNote(x.key, x.i, x.p)} />
        </li>
      );
    })}</ul>
  );
}
