/** 对完以后怎么画：原句里没听到的几处、打的字里多出来的几处 */
import { lines as copy } from '../../copy';
import { cx } from '../../steps/practice';
import { Zh } from '../../ui';
import type { Match } from './match';

/** 一样的只写一次，最多写几处 */
const few = (xs: string[]) => { const s = [...new Set(xs)]; return s.slice(0, 6).join('、') + (s.length > 6 ? '…' : ''); };
/** 原句，没听到的垫一块颜色。读音都标出来：比的就是音 */
export const Marked = ({ m }: { m: Match }) => (
  <p className="ln-answer" lang="ja">{m.answer.map((p, i) => {
    const s = p.read === undefined ? p.text : <ruby>{p.text}<rt>{p.read}</rt></ruby>;
    return p.miss ? <mark key={i}>{s}</mark> : <span key={i}>{s}</span>;
  })}</p>
);
const Typed = ({ m }: { m: Match }) => <span lang="ja">{m.typed.map((b, i) => (b.as ? <s key={i} className={cx(b.as === 'odd' && 'odd')}>{b.text}</s> : <span key={i}>{b.text}</span>))}</span>;
export function Result({ m, zh }: { m: Match; zh: string }) {
  const { dictate: words } = copy;
  return (
    <div className="ln-result" role="status">
      {m.blank ? null : m.ok ? <p className="ln-right">{words.right}</p> : m.far ? <p>{words.far}</p> : <>
        {m.missed.length ? <p className="vh">{words.missed}<b lang="ja">{few(m.missed)}</b></p> : null}
        {m.extra.length ? <p className="vh">{words.extra}<b lang="ja">{few(m.extra)}</b></p> : null}
        {m.short.length ? <p>{words.short}<b lang="ja" className="ln-ok">{few(m.short)}</b></p> : null}
      </>}
      <Marked m={m} />
      <p className="muted"><Zh>{zh}</Zh></p>
      {m.blank || m.ok ? null : <p className="ln-typed">{words.typed}<Typed m={m} /></p>}
    </div>
  );
}
