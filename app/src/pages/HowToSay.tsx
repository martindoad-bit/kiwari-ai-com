/** 问文桑怎么说：搜索里打的中文，点一下，就在原地给两三种说法。问过的留着，再搜同一句直接就有 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { agreed, howToSay, whyOf, type AiError } from '../ai';
import { howto } from '../ai/box';
import { flat } from '../ai/ja';
import { freeIdea } from '../ai/note';
import { Consent, Line, Oops, useHush, Waiting, WenFace } from '../ai/parts';
import { ai, find } from '../copy';
import { Btn, Zh } from '../ui';
import { KeepIcon } from './ca-kit';
import { keepPast } from './search-past';
import './HowToSay.css';

/** 换几种，最多攒这么多；一次最多写这么长 */
const MANY = 8, LONG = 120;

export default function HowToSay({ text }: { text: string }) {
  const zh = text.slice(0, LONG), key = flat(zh), [n, bump] = useState(0);
  // 以前写过「对谁说」、在哪个地方问的，也算问过
  const old = useMemo(() => howto.all().find((x) => flat(x.v.zh) === key) ?? null, [key, n]), got = old?.v ?? null; // eslint-disable-line react-hooks/exhaustive-deps
  const [now, setNow] = useState<{ key: string; e?: AiError } | null>(null), [want, setWant] = useState(''), ctl = useRef<AbortController | null>(null), box = useRef<HTMLElement>(null);
  const mine = now?.key === key ? now : null, busy = !!mine && !mine.e, asking = want === key;
  useHush();
  // 改了字，刚才问的就不等了
  useEffect(() => () => ctl.current?.abort(), [key]);
  useEffect(() => { if (mine || asking) box.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, [mine, asking]);

  const run = () => {
    const c = new AbortController(), had = got?.ways ?? []; ctl.current?.abort(); ctl.current = c;
    setWant(''); setNow({ key }); keepPast(text);
    howToSay(zh, got?.to ?? null, had.map((w) => w.ja), got?.at ?? '', c.signal).then(
      (x) => { if (c.signal.aborted) return; howto.put(old?.id ?? `/${key}`, { zh, to: got?.to ?? null, at: got?.at ?? '', ways: [...had, ...x.ways.filter((w) => !had.some((h) => flat(h.ja) === flat(w.ja)))].slice(0, MANY), note: x.note || got?.note || '' }); setNow(null); bump((k) => k + 1); },
      (e: unknown) => { if (!c.signal.aborted) setNow({ key, e: whyOf(e) }); });
  };
  const send = () => { if (agreed()) run(); else setWant(key); };
  const quiet = !got && !mine && !asking;
  return (
    <section className="box hw" ref={box} aria-live="polite">
      {quiet ? <button type="button" className="li" onClick={send}><WenFace /><b className="grow">{find.howTo}</b><ChevronRight size={20} aria-hidden="true" /></button>
        : <h2 className="hw-head"><WenFace />{ai.name}</h2>}
      {got ? <>
        {got.note ? <p className="hw-note"><Zh>{got.note}</Zh></p> : null}
        <ul>{got.ways.map((w) => (
          <li key={w.ja}><Line j={w}>{w.to || w.when ? <p className="hw-when">{w.to ? <b>{ai.fits[w.to]}</b> : null}<Zh>{w.when}</Zh></p> : null}</Line><KeepIcon note={freeIdea({ j: w, zh, why: w.when, ...(got.at ? { place: Number(got.at.split('.')[0]) } : {}) })} /></li>
        ))}</ul>
      </> : null}
      {asking ? <Consent onOk={run} onNo={() => setWant('')} /> : busy ? <Waiting onStop={() => { ctl.current?.abort(); setNow(null); }} /> : mine?.e ? <Oops e={mine.e} onRetry={run} />
        : got && got.ways.length && got.ways.length < MANY ? <Btn kind="text" onClick={send}>{find.more}</Btn> : null}
    </section>
  );
}
