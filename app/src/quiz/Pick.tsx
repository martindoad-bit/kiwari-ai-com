// 【系统：答题】四选一。1–4 选，0 不知道／蒙的，空格再放一遍，回车继续
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Btn, Ja, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { unheard } from './judge';
import { After, Answer, cx, Face, Foot, long, Loud, useCard, useCue, useFit, useResult, Verdict, type FormProps, type Told } from './parts';
import { quiz as words } from '../copy';

export function Pick(p: FormProps & { told: Told; onLoud?(): void }) {
  const { sound, kana, nth, more, sealed, onNext } = p, r = useResult(p), cue = useCue(p, r), q = cue.mute ? unheard(p.q) : p.q, opts = q.opts!, { res } = r, [at, setAt] = useState<number | null>(null), fit = useFit(!!res, cue.mute);
  /** -1：不知道 */
  const choose = (i: number) => { if (res || i >= opts.length) return; setAt(i); r.tell(!!opts[i]?.right, cue.slowed.current); };
  const guess = r.canGuess && !sealed ? r.guess : null, on = `${!!res}/${!!guess}`, card = useCard(r, fit, on);
  useKeys({
    ' ': () => { if (!res) void cue.hear(); else { r.stay(); void sound.play('r', q.right); } },
    ...Object.fromEntries(opts.map((_, i) => [String(i + 1), () => choose(i)])), 0: () => (res ? guess?.() : choose(-1)),
  });
  return (
    <div className="qz-card" ref={fit.ref} {...card}>
      {res ? <Answer q={q} sound={sound} kana={kana} /> : <Face q={q} cue={cue} sound={sound} kana={kana} nth={nth} told={p.told}><Loud on={p.onLoud} /></Face>}
      <Verdict ask={q.ask} res={res} unknown={at === -1} soon={more} />
      <div className="qz-opts" data-short={opts.every((o) => [...(o.ja ?? o.zh ?? '')].length <= 5) || undefined} role="group" aria-label={q.ask}>{opts.map((o, i) => {
        const full = res ? o.full : undefined, ja = full ?? (o.ja ? { ja: o.ja, ruby: o.ruby } : null), mark = !res ? undefined : o.right ? 'right' : i === at ? 'wrong' : 'rest';
        return (
          <button key={i} type="button" className="btn secondary qz-opt" data-mark={mark} data-long={long(o.ja ?? o.zh ?? '') || undefined} disabled={!!res} onClick={() => choose(i)}>
            <span>{ja ? <Ja p={ja} kana={kana || !!full} /> : null}{o.zh && (!ja || res) ? <span className={ja ? cx('zh', long(ja.ja) && 'far') : undefined}><Zh>{o.zh}</Zh></span> : null}</span>
            {mark === 'right' ? <Check size={22} aria-label={words.aria.right} /> : mark === 'wrong' ? <X size={22} aria-label={words.aria.wrong} /> : null}
          </button>
        );
      })}</div>
      <Foot on={on}>{res ? <After guess={guess} run={r.run} onNext={onNext} /> : <Btn big wide onClick={() => choose(-1)}>{words.unknown}</Btn>}</Foot>
    </div>
  );
}
