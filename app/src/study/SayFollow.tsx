/** 跟着念：放一句，念一句。不录音，一直点「下一句」也能走完 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Gauge, Volume2 } from 'lucide-react';
import { BLOCKED, playOne, preload, stopAll, usePlaying, whyFailed } from '../audio';
import { common, retell, study } from '../copy';
import { turnsOf } from '../engine';
import { cx, Kbd, Main, Where } from '../steps/practice';
import { Btn, Task, who, Zh } from '../ui';
import { Tap, type Spot } from '../ui/Tap';
import { useKeys } from '../ui/keys';
import AskSheet from './AskSheet';
import { sceneAt } from './SayKeys';
import { Done, DoneFoot, KeepLine, long, mayPlay, micLabel, MicIcon, MicNote, Mine, rateFor, Step, Switch, Tool, useMem, useTake, type WayProps } from './SayParts';
import type { Frame } from '../pages/Say';
import WordSheet, { type WordAsk } from './WordSheet';

export default function SayFollow({ clip, prefs, start, onAt, onEnd, again, out, frame }: WayProps & { frame: Frame }) {
  const { lines } = clip, mine = useMemo(() => turnsOf(lines).flatMap((t) => (t.me === null ? [] : [t.me])), [lines]);
  // 默认只念「你」的：店员的敬语平时轮不到自己说，两句话的事不拖成八句。全是对方在说的（广播）就都念
  const [all, setAll] = useMem('all'), wide = all || !mine.length, list = wide ? lines.map((_, i) => i) : mine;
  const near = (xs: number[], i: number) => xs.find((x) => x >= i) ?? xs.at(-1)!;
  const [i, setI] = useState(() => near(list, start)), [end, setEnd] = useState(false), [slow, setSlow] = useState(false), [bad, setBad] = useState(false);
  const [done, setDone] = useState<number[]>([]);
  const [card, setCard] = useState<Spot | null>(null), [ask, setAsk] = useState<WordAsk | null>(null);
  const turn = useRef(0), playing = usePlaying(), l = lines[i];

  const play = (k: number, s = slow) => playOne(lines[k].recording, { key: `o:${k}`, rate: rateFor(clip, k, prefs.speed, s) }).then((ok) => { setBad(!ok && !!whyFailed() && whyFailed() !== BLOCKED); return ok; });
  const take = useTake(() => play(i));
  /** 录过一句的，后面放完原句接着就录，不用每句都点。录到一半点了「下一句」，就是不想录了 */
  const keepOn = useRef(false);
  const lead = (k: number) => { const me = ++turn.current; void play(k).then((ok) => { if (ok && me === turn.current && keepOn.current) take.rec.start(); }); };
  const go = (k: number) => { take.drop(); setI(k); setBad(false); onAt(k); lead(k); };
  const press = () => { turn.current++; keepOn.current = true; take.press(); };
  const next = () => {
    if (take.going) keepOn.current = false;
    const seen = done.includes(i) ? done : [...done, i].sort((a, b) => a - b), to = list[list.indexOf(i) + 1];
    setDone(seen);
    if (to !== undefined) { go(to); return; }
    turn.current++; take.drop(); stopAll(); setEnd(true); onEnd();
  };
  useEffect(() => { onAt(i); preload(list.slice(0, 12).map((k) => lines[k].recording)); if (mayPlay()) lead(i); return () => { turn.current++; stopAll(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const flip = () => { const v = !all; setAll(v); const xs = v ? lines.map((_, k) => k) : mine; if (!xs.includes(i)) go(near(xs, i)); };
  const listen = () => { turn.current++; take.rec.stop(); void play(i); };
  useKeys(end ? {} : { ' ': listen, r: press, ArrowRight: next, ArrowLeft: () => { const p = list[list.indexOf(i) - 1]; if (p !== undefined) go(p); } });

  if (end) return <Task {...frame} foot={<DoneFoot again={again} out={out} />}>{frame.tabs}<Done clip={clip} said={done} prefs={prefs} /></Task>;
  /** 念的是回答的话，上面写着对方问的什么 */
  const before = !wide && i > 0 && !lines[i - 1].isMe ? lines[i - 1] : null;
  return (
    <Task {...frame} foot={
      <div className="pair sy-foot">
        <Btn className={cx(take.going && 'sy-going')} disabled={take.rec.state === 'asking' || !take.rec.supported} onClick={press}><MicIcon t={take} />{micLabel(take)}<Kbd>R</Kbd></Btn>
        <Main at={i} onClick={next}>{list.at(-1) === i ? retell.tell.stop : retell.follow.next}</Main>
      </div>
    }>
      {frame.tabs}
      <Where small clip={sceneAt(clip, i)} />
      <Step clip={clip} at={list} now={i} onGo={go}>{mine.length ? <Switch on={!all} label={retell.follow.onlyMine} onClick={flip} /> : null}</Step>
      <section className="card sy-card">
        <div className="sy-mid in-view" key={i}>
          {before ? <p className="sy-before"><span>{who(before)}</span><span lang="ja">{before.ja}</span></p> : null}
          {wide ? <span className="sy-who">{who(l)}</span> : null}
          <div className={cx('sy-ja', long(l.ja) && 'sy-long')}><Tap line={l} kana={prefs.kana} on={card} onPick={(s) => { turn.current++; stopAll(); if (take.going) take.rec.stop(); setCard(s); }} /></div>
          <p className="sy-zh"><Zh>{l.zh}</Zh></p>
        </div>
        {bad ? <p className="sy-note" role="alert">{common.sound.failed}</p> : null}
        <MicNote t={take} />
        <div className="sy-tools">
          <Tool icon={Volume2} label={retell.follow.original} on={playing === `o:${i}`} onClick={listen} />
          <Tool icon={Gauge} label={study.line.slow} on={slow} onClick={() => { turn.current++; take.rec.stop(); setSlow(!slow); void play(i, !slow); }} />
          {take.has ? <Mine t={take} /> : <KeepLine clip={clip} i={i} />}
        </div>
      </section>
      {card ? <WordSheet clip={clip} line={i} spot={card} onClose={() => { if (!ask) setCard(null); }} onAsk={setAsk} /> : null}
      {ask ? <AskSheet {...ask} onClose={() => setAsk(null)} /> : null}
    </Task>
  );
}
