/** 自测：听一句，选怎么回应。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Step, StepResult, Test } from '../types';
import type { HalfProps, StepProps } from './props';
import { useLeave } from './practice';
import { preload } from '../audio';
import { Choices, Frame, hasKana, Listen, MainBtn, Place, Prompt, Said, toTop, useAfter, Replay, useSalt, useVoice, type Opt } from './qz';
import { Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { shuffle } from './options';

type S = Extract<Step, { kind: 'check' }>; type R = Extract<StepResult, { kind: 'check' }>;
type Answer = R['answers'][number];
/** 单独练时中途退出，把已经答完的交出去 */
interface Extra { onPartial?: (r: R) => void; /** 上一步是自己走过来的，第一题点一下再放 */ stop?: boolean }

export default function CheckStep({ step, unit, learn, progress, onDone, onClose, free, onPartial, stop, half, onHalf }: StepProps<S, R> & HalfProps<'check'> & Extra) {
  const tests = useMemo(() => step.tests.flatMap((id) => unit.tests.find((t) => t.id === id) ?? []), [step, unit]);
  const [at, setAt] = useState(half?.at ?? 0);
  const [answers, setAnswers] = useState<Answer[]>(half?.answers ?? []);
  const sent = useRef(false);
  const finish = (a: Answer[]) => { if (!sent.current) { sent.current = true; onDone({ kind: 'check', answers: a }); } };
  useEffect(() => { preload(tests.map((t) => t.listen.recording).filter((r): r is string => !!r)); }, [tests]);

  // 单独练时从哪里离开都把答完的交出去；一组里的，外面已经存着，回来接着做
  const kept = useRef(answers);
  useLeave(() => { if (kept.current.length && !sent.current) onPartial?.({ kind: 'check', answers: kept.current }); });
  // 上次最后一题也选过了：不用再出一屏
  const over = !!half && half.at >= tests.length && tests.length > 0;
  useEffect(() => { if (over) finish(answers); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = { title: free ? '自测' : unit.name, speed: learn.prefs.speed, free, onClose, progress, count: [at, tests.length] as [number, number] };
  const test = tests[at];
  if (over) return null;
  if (!test) return (
    <Frame {...frame} foot={<MainBtn onClick={() => finish(answers)}>继续</MainBtn>}><p className="qz-intro">这一步没有题，点「继续」就行</p></Frame>
  );
  const last = at === tests.length - 1;
  return (
    <One key={`${at}:${test.id}`} test={test} speed={learn.prefs.speed} kana={learn.prefs.kana} why={at === 0 ? step.why : ''}
      // 有场合要读的，点一下才放；没有的直接放
      auto={!(stop && at === 0) && !test.context}
      first={at === 0}
      frame={{ ...frame, sub: `第 ${at + 1} 题，共 ${tests.length} 题` }}
      next={last ? '继续' : '下一题'}
      // 选了就存：看着答案的时候离开，这一题答得怎么样留着
      onPicked={(ok) => { kept.current = ok === null ? answers : [...answers, { test: test.id, lv: test.lv, ok }]; onHalf?.({ step, at: at + 1, answers: kept.current }); }}
      onNext={(ok) => { const list = ok === null ? answers : [...answers, { test: test.id, lv: test.lv, ok }]; setAnswers(list); if (last) { finish(list); return; } setAt(at + 1); onHalf?.({ step, at: at + 1, answers: list }); }} />
  );
}

type FrameArgs = Omit<Parameters<typeof Frame>[0], 'children' | 'foot'>;

function One({ test, speed, kana, why, auto, first, frame, next, onNext, onPicked }: { test: Test; speed: number; kana: boolean; why: string; auto: boolean; first: boolean; frame: FrameArgs; next: string; /** null：看了原文，不算 */ onNext: (ok: boolean | null) => void; onPicked: (ok: boolean | null) => void }) {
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
  useEffect(() => { toTop(top.current); if (!first) playBtn.current?.focus({ preventScroll: true }); if (auto) void listen(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const covered = !heard && !peek;
  const pick = (i: number) => { if (!covered && picked === null && opts[i]) { setPicked(i); onPicked(peek ? null : opts[i].right); } };
  useKeys({ ' ': () => void listen(), Enter: picked === null && voice.stateOf('q') === 'idle' && (() => void listen()), 1: () => pick(0), 2: () => pick(1), 3: () => pick(2) });
  const ok = picked === null ? null : opts[picked].right;
  return (
    <Frame {...frame} answered={picked !== null} foot={picked !== null ? <MainBtn r={main} onClick={() => onNext(peek ? null : !!ok)}>{next}</MainBtn> : <Replay voice={voice} onClick={() => void listen()} />}>
      <div ref={top} className="qz-col">
        {why ? <p className="qz-why">{why}</p> : null}
        {test.context ? <Place>{test.context}</Place> : null}
        <Listen voice={voice} name="q" onPlay={() => void listen()} onPeek={covered ? () => setPeek(true) : undefined} btnRef={playBtn}>
          {picked !== null ? <Said p={test.listen} kana={kana} zh /> : peek ? <Said p={{ ...test.listen, zh: '' }} kana={kana} /> : null}
        </Listen>
        <Prompt ok={ok} note={picked !== null && peek ? '看了原文，这次不算' : null}>
          {ok === true ? '对' : ok === false ? '不对' : covered ? '听完再选' : spoken ? '你怎么答？' : '哪个说得对？'}
        </Prompt>
        <div ref={info} className="qz-more">{picked !== null && test.why ? <p className="card pad qz-note in-view"><Zh>{test.why}</Zh></p> : null}</div>
        <Choices opts={opts} picked={picked} onPick={pick} covered={covered} kana={kana} voice={voice} />
      </div>
    </Frame>
  );
}
