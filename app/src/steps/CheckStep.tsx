/** 听一句，选怎么回应。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { practice } from '../copy';
import { phraseNote } from '../pages/ca-kit';
import type { Step, StepResult, Test } from '../types';
import type { StepProps } from './props';
import { preload } from '../audio';
import { Choice, Choices, Frame, hasKana, Listen, MainBtn, Place, Prompt, Replay, Result, Said, toTop, useAfter, useSalt, useVoice, type FrameArgs, type Opt } from './qz';
import { Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { shuffle } from './options';

type S = Extract<Step, { kind: 'check' }>;
type Answer = Extract<StepResult, { kind: 'check' }>['answers'][number];

export default function CheckStep({ step, unit, learn, title, onAnswer, again, onClose }: StepProps<S, Answer>) {
  const tests = useMemo(() => step.tests.flatMap((id) => unit.tests.find((t) => t.id === id) ?? []), [step, unit]);
  const [at, setAt] = useState(0);
  const [oks, setOks] = useState<(boolean | null)[]>([]);
  useEffect(() => { preload(tests.map((t) => t.listen.recording).filter((r): r is string => !!r)); }, [tests]);

  const { speed, kana } = learn.prefs, frame: FrameArgs = { title, speed, onClose, count: [at, tests.length] }, test = tests[at];
  if (!test) {
    const real = oks.filter((x) => x !== null), words = practice.result;
    return <Result frame={frame} kana={kana} title={real.length ? words.score(real.length, real.filter(Boolean).length) : words.noScore} bad={real.length < oks.length ? words.wrongOrRead : words.wrong} good={words.right} again={again(tests.filter((_, i) => !oks[i]).map((t) => t.id))}
      done={tests.map((t, i) => ({ id: t.id, ok: oks[i], p: t.listen, note: phraseNote(t.id, 0, t.listen), answer: <span className="qz-ans">{words.correct}<b><Choice text={t.correct.ja} ruby={t.correct.ruby} kana={kana} /></b></span> }))} />;
  }
  return (
    <One key={test.id} test={test} speed={speed} kana={kana} first={at === 0}
      frame={{ ...frame, sub: practice.place(at + 1, tests.length) }}
      next={at === tests.length - 1 ? practice.toResult : practice.next}
      onPicked={(ok) => { setOks([...oks, ok]); if (ok !== null) onAnswer({ test: test.id, lv: test.lv, ok }); }}
      onNext={() => setAt(at + 1)} />
  );
}

function One({ test, speed, kana, first, frame, next, onNext, onPicked }: { test: Test; speed: number; kana: boolean; first: boolean; frame: FrameArgs; next: string; onNext: () => void; /** null：看着字答的，不算 */ onPicked: (ok: boolean | null) => void }) {
  const salt = useSalt();
  const opts = useMemo<Opt[]>(() => shuffle([test.correct, ...test.wrong].map((o) => (
    { text: o.ja, ruby: o.ruby, zh: o.zh, recording: o.recording, right: o === test.correct }
  )), salt + test.id), [test, salt]);
  const spoken = hasKana(test.correct.ja);
  const voice = useVoice(speed);
  const { play } = voice;
  const top = useRef<HTMLDivElement>(null);
  const playBtn = useRef<HTMLButtonElement>(null);
  const [heard, setHeard] = useState(false);
  const [peek, setPeek] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const { main, info } = useAfter(picked !== null);

  const listen = async (first = false) => { if (await play(test.listen.recording ?? '', 'q', first)) setHeard(true); };
  // 有场合要读的，点一下才放；没有的直接放
  useEffect(() => { toTop(top.current); if (!first) playBtn.current?.focus({ preventScroll: true }); if (!test.context) void listen(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const covered = !heard && !peek;
  const pick = (i: number) => { if (!covered && picked === null && opts[i]) { setPicked(i); onPicked(peek ? null : opts[i].right); } };
  useKeys({ ' ': () => void listen(), Enter: picked === null && voice.stateOf('q') === 'idle' && (() => void listen()), 1: () => pick(0), 2: () => pick(1), 3: () => pick(2) });
  const ok = picked === null ? null : opts[picked].right;
  return (
    <Frame {...frame} answered={picked !== null} foot={picked !== null ? <MainBtn r={main} onClick={onNext}>{next}</MainBtn> : <Replay voice={voice} onClick={() => void listen()} />}>
      <div ref={top} className="qz-col">
        {test.context ? <Place>{test.context}</Place> : null}
        <Listen voice={voice} name="q" onPlay={() => void listen()} onPeek={covered ? () => setPeek(true) : undefined} btnRef={playBtn}>
          {picked !== null ? <Said p={test.listen} kana={kana} zh /> : peek ? <Said p={{ ...test.listen, zh: '' }} kana={kana} /> : null}
        </Listen>
        <Prompt ok={ok} note={picked !== null && peek ? practice.readNote : null}>
          {ok === true ? practice.right : ok === false ? practice.wrong : covered ? practice.ask.wait : spoken ? practice.ask.reply : practice.ask.which}
        </Prompt>
        <div ref={info} className="qz-more">{picked !== null && test.why ? <p className="card pad qz-note in-view"><Zh>{test.why}</Zh></p> : null}</div>
        <Choices opts={opts} picked={picked} onPick={pick} covered={covered} kana={kana} voice={voice} />
      </div>
    </Frame>
  );
}
