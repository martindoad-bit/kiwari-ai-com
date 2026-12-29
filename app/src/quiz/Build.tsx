// 【系统：答题】拼句：点块上去，点掉回来。1–9 放上去，退格拿下来，0 不知道／蒙的，空格听（有声音的），回车对答案、继续
import { useState } from 'react';
import { Check, Volume2, X } from 'lucide-react';
import { Btn } from '../ui';
import { useKeys } from '../ui/keys';
import { built, exact, scramble } from './judge';
import { After, Answer, cx, Face, Foot, useCard, useCue, useFit, useResult, Verdict, type FormProps, type Told } from './parts';
import { quiz as words } from '../copy';

export function Build(p: FormProps & { told: Told; /** 本来是要说的，改成了拼：点了变回去 */ onLoud?(): void }) {
  const { q, sound, kana, nth, more, sealed, onNext, onLoud } = p, [tiles] = useState(() => scramble(q)), [put, setPut] = useState<number[]>([]), [gave, setGave] = useState(false);
  const r = useResult(p), cue = useCue(q, sound, r.clock), { res } = r, fit = useFit(!!res);
  const full = exact(tiles, q) ? put.length === tiles.length : put.length > 1;
  const add = (i: number) => { if (res || i >= tiles.length || put.includes(i)) return; r.clock.lap(); setPut([...put, i]); };
  const drop = (i: number) => { if (res) return; r.clock.lap(); setPut(put.filter((x) => x !== i)); };
  const check = () => { if (full) r.tell(built(put.map((i) => tiles[i]), q), cue.slowed.current); }, unknown = () => { setGave(true); r.tell(false, false); };
  const guess = r.canGuess && !sealed ? r.guess : null, on = `${!!res}/${!!guess}`, card = useCard(r, fit, on);
  useKeys({
    ' ': () => { if (!res) void cue.hear(); else { r.stay(); void sound.play('r', q.right); } },
    ...Object.fromEntries(tiles.slice(0, 9).map((_, i) => [String(i + 1), () => add(i)])), 0: () => (res ? guess?.() : unknown()), Backspace: () => { if (put.length) drop(put[put.length - 1]); },
  });
  return (
    <div className="qz-card" ref={fit.ref} {...card}>
      {res ? <Answer q={q} sound={sound} kana={kana} /> : <Face q={q} cue={cue} sound={sound} kana={kana} nth={nth} told={p.told}>{onLoud ? <button type="button" className="qz-link" onClick={onLoud}><Volume2 size={18} aria-hidden="true" />{words.loud}</button> : null}</Face>}
      <Verdict ask={q.ask} res={res} unknown={gave} soon={more} />
      {gave ? null : <div className={cx('qz-tray', res && (res.ok ? 'right' : 'wrong'))} role="group" aria-label={words.aria.tray}>
        {put.map((i) => <button key={i} type="button" className="qz-tile" lang="ja" disabled={!!res} onClick={() => drop(i)}>{tiles[i]}</button>)}
        {res ? res.ok ? <Check size={22} aria-label={words.aria.right} /> : <X size={22} aria-label={words.aria.wrong} /> : null}
      </div>}
      {res ? null : <div className="qz-pool" role="group" aria-label={words.aria.pool}>{tiles.map((t, i) => <button key={i} type="button" className="qz-tile" lang="ja" disabled={put.includes(i)} onClick={() => add(i)}>{t}</button>)}</div>}
      <Foot on={on}>{res ? <After guess={guess} onNext={onNext} /> : <div className="qz-two"><Btn big onClick={unknown}>{words.unknown}</Btn><Btn big wide kind="primary" data-main disabled={!full} onClick={check}>{words.check}</Btn></div>}</Foot>
    </div>
  );
}
