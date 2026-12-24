/** 价格、日期、片假名这些：听着选、看着选、看着说。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { practice } from '../copy';
import { phraseNote } from '../pages/ca-kit';
import type { BankItem, Step, StepResult } from '../types';
import type { StepProps } from './props';
import { Kbd } from './practice';
import { Btn, Zh } from '../ui';
import { preload } from '../audio';
import { Choices, clampMs, Frame, hasKana, Listen, MainBtn, MiniPlay, Place, Prompt, Replay, Result, Said, toTop, useAfter, useSalt, useVoice, type FrameArgs, type Opt } from './qz';
import { useKeys } from '../ui/keys';
import { shuffle } from './options';
import './BankStep.css';

type S = Extract<Step, { kind: 'bank' }>;
type Answer = Extract<StepResult, { kind: 'bank' }>['answers'][number];
const words = practice.quiz;

/** 日文原句、读音、中文。0.6 这类题的 ok 自带断开的空格，比 read 好读 */
const kanaOnly = (s: string) => /^[ぁ-んー\s]+$/.test(s);
const lineOf = (b: BankItem) => ({ ja: b.audio, ruby: b.ruby, kana: b.mode === '说' && kanaOnly(b.ok) ? b.ok : b.kana ?? b.read, zh: b.zh, recording: b.recording });
/** 选项是日文（假名，或者 0.10 里从原句摘出来的汉字词）时按日文字体显示 */
const jaOptions = (b: BankItem) => [b.ok, ...b.ng].some(hasKana) || b.audio.includes(b.ok);

/** 「🍎🍎🍎（用「つ」数）」：图放大，括号里的提示写小一点 */
function Show({ text }: { text: string }) {
  const m = text.match(/^([^（）]{1,24})（(.+)）$/);
  return m ? <><span className="bk-pic">{m[1]}</span><small>{m[2]}</small></> : <>{text}</>;
}

export default function BankStep({ step, unit, learn, title, onAnswer, again, onClose }: StepProps<S, Answer>) {
  const items = useMemo(() => step.items.flatMap((id) => unit.bank.find((b) => b.id === id) ?? []), [step, unit]);
  const [at, setAt] = useState(0);
  const [oks, setOks] = useState<(boolean | null)[]>([]);
  useEffect(() => { preload(items.map((b) => b.recording).filter((r): r is string => !!r)); }, [items]);

  const { speed } = learn.prefs, frame: FrameArgs = { title, speed, onClose, count: [at, items.length] }, item = items[at];
  if (!item) {
    const real = oks.filter((x) => x !== null), right = real.filter(Boolean).length, r = practice.result, allSay = items.every((b) => b.mode === '说');
    return <Result frame={frame} kana="line" title={!real.length ? r.noScore : allSay ? r.saidScore(real.length, right) : r.score(real.length, right)} bad={allSay ? words.notYet : real.length < oks.length ? r.wrongOrRead : r.wrong} good={allSay ? words.didSay : r.right} again={again(items.filter((_, i) => !oks[i]).map((b) => b.id))}
      done={items.map((b, i) => ({ id: b.id, ok: oks[i], p: lineOf(b), note: phraseNote(b.id, 0, lineOf(b)) }))} />;
  }
  return (
    <One key={item.id} item={item} speed={speed} first={at === 0} last={at === items.length - 1}
      frame={{ ...frame, sub: practice.place(at + 1, items.length) }}
      onPicked={(ok, ms) => { setOks([...oks, ok]); if (ok !== null) onAnswer({ item: item.id, ok, ms }); }}
      onNext={() => setAt(at + 1)} />
  );
}

interface OneProps { item: BankItem; speed: number; frame: FrameArgs; first: boolean; last: boolean; onNext: () => void; /** null：看着字答的，不算 */ onPicked: (ok: boolean | null, ms: number) => void }
const One = (p: OneProps) => (p.item.mode === '说' ? <SayOne {...p} /> : <PickOne {...p} />);

/** 听着选、看着选 */
function PickOne({ item, speed, frame, first, last, onNext, onPicked }: OneProps) {
  const byEar = item.mode === '听';
  const salt = useSalt();
  const opts = useMemo<Opt[]>(() => {
    const ja = jaOptions(item);
    return shuffle([{ text: item.ok, right: true, ja }, ...item.ng.map((text) => ({ text, right: false, ja }))], salt + item.id);
  }, [item, salt]);
  const voice = useVoice(speed);
  const { play } = voice;
  /** 开始计时的时刻：听的从第一次放完算，看的从出现算 */
  const from = useRef<number | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const playBtn = useRef<HTMLButtonElement>(null);
  const [picked, setPicked] = useState<{ i: number; ms: number } | null>(null);
  const [peek, setPeek] = useState(false);
  /** 听着选的：放完过一遍。没听到之前不能选 */
  const [heard, setHeard] = useState(false);
  const covered = byEar && !heard && !peek;
  const { main, info } = useAfter(!!picked);

  const listen = async (first = false) => { if (await play(item.recording ?? '', 'q', first)) { from.current ??= performance.now(); setHeard(true); } };
  useEffect(() => {
    toTop(top.current);
    if (!byEar) { from.current = performance.now(); return; }
    if (!first) playBtn.current?.focus({ preventScroll: true });
    // 有场合要读的，点一下才放；没有的直接放
    if (!item.show) void listen(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ok = picked ? opts[picked.i].right : null;
  const pick = (i: number) => {
    if (covered || picked || !opts[i]) return;
    const ms = from.current === null ? 0 : clampMs(performance.now() - from.current);
    setPicked({ i, ms }); onPicked(peek ? null : opts[i].right, ms);
  };
  useKeys({ ' ': (byEar || picked) && item.recording ? () => void listen() : null, Enter: byEar && !picked && voice.stateOf('q') === 'idle' && (() => void listen()), 1: () => pick(0), 2: () => pick(1), 3: () => pick(2) });
  const reading = !byEar && [item.ok, ...item.ng].every(kanaOnly);
  const question = byEar ? (jaOptions(item) || /\d/.test(item.ok) ? practice.ask.heard : practice.ask.meaning) : reading ? practice.ask.read : practice.ask.meaning;
  // 看着选的，读音就是答案，答完再给
  const said = <Said p={lineOf(item)} kana="line" zh />;
  return (
    <Frame {...frame} answered={!!picked} foot={picked ? <MainBtn r={main} onClick={onNext}>{last ? practice.toResult : practice.next}</MainBtn> : byEar ? <Replay voice={voice} onClick={() => void listen()} /> : <span className="qz-hold" />}>
      <div ref={top} className="qz-col">
        {byEar && item.show ? <Place>{item.show}</Place> : null}
        {byEar ? (
          <Listen voice={voice} name="q" onPlay={() => void listen()} onPeek={covered ? () => setPeek(true) : undefined} btnRef={playBtn}>
            {picked ? said : peek ? <Said p={lineOf(item)} /> : null}
          </Listen>
        ) : <div className="card bk-show" lang="ja"><Show text={item.show} /></div>}
        <Prompt ok={ok} note={picked && peek ? practice.readNote : null}>{ok === true ? practice.right : ok === false ? practice.wrong : covered ? practice.ask.wait : question}</Prompt>
        <div ref={info} className="qz-more">{picked ? (
          <div className="card pad qz-info in-view">
            {!byEar ? <div className="bk-line">{said}{item.recording ? <MiniPlay state={voice.stateOf('q')} label={practice.sound.again} space onPlay={() => void listen()} /> : null}</div> : null}
            {item.why ? <p className="qz-note"><Zh>{item.why}</Zh></p> : null}
          </div>
        ) : null}</div>
        <Choices opts={opts} picked={picked?.i ?? null} onPick={pick} covered={covered} />
      </div>
    </Frame>
  );
}

/** 看着说：自己先说，听示范，再自己判断 */
function SayOne({ item, speed, frame, onPicked, onNext }: OneProps) {
  const voice = useVoice(speed);
  const from = useRef(0);
  const top = useRef<HTMLDivElement>(null);
  const [ms, setMs] = useState<number | null>(null);
  const { info } = useAfter(ms !== null);
  useEffect(() => { toTop(top.current); from.current = performance.now(); }, []);
  const st = voice.stateOf('q');
  const hear = () => { if (ms === null) { heardAt.current = performance.now(); setMs(clampMs(performance.now() - from.current)); } void voice.play(item.recording ?? '', 'q'); };
  /** 两个按钮正好出现在「听示范」的位置，连点的第二下不算 */
  const heardAt = useRef(0);
  const judge = (ok: boolean) => { if (performance.now() - heardAt.current > 400) { onPicked(ok, ms ?? 0); onNext(); } };
  useKeys({ ' ': hear, 1: ms !== null && (() => judge(false)), 2: ms !== null && (() => judge(true)) });
  return (
    <Frame {...frame} answered={ms !== null} foot={ms === null ? <MainBtn onClick={hear}><Volume2 size={20} />{words.hearModel}</MainBtn> : (
      <div className="pair">
        <Btn onClick={() => judge(false)}>{words.notYet}<Kbd>1</Kbd></Btn>
        <Btn onClick={() => judge(true)}>{words.didSay}<Kbd>2</Kbd></Btn>
      </div>
    )}>
      <div ref={top} className="qz-col">
        <div className="card bk-show" data-long={item.show.length > 16 || undefined}><span><Show text={item.show} /></span></div>
        <p className="qz-prompt">{ms === null ? words.sayFirst : words.saidIt}</p>
        <div ref={info}>{ms !== null ? (
          <div className="card pad qz-info in-view">
            <div className="bk-line"><Said p={lineOf(item)} kana="line" zh /><MiniPlay state={st} label={practice.quick.modelAgain} space onPlay={hear} /></div>
            {st === 'failed' ? <p className="small muted" role="alert">{practice.quick.modelFailed}</p> : null}
            {item.ng.length ? <p className="qz-note muted">{words.notThis}<span lang="ja">{item.ng.join(' ／ ')}</span></p> : null}
            {item.why ? <p className="qz-note"><Zh>{item.why}</Zh></p> : null}
          </div>
        ) : null}</div>
      </div>
    </Frame>
  );
}
