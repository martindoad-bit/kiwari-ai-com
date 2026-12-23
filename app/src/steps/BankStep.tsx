/** 题库：听着选、看着选、看着说。做完有一页很短的结果。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import type { BankItem, Step, StepResult } from '../types';
import type { HalfProps, StepProps } from './props';
import { Kbd, useLeave } from './practice';
import { Btn, Zh } from '../ui';
import { preload } from '../audio';
import { Choices, clampMs, Frame, hasKana, Listen, MainBtn, MiniPlay, Place, Prompt, Replay, Said, seconds, toTop, useAfter, useSalt, useVoice, type Opt } from './qz';
import { useKeys } from '../ui/keys';
import { shuffle } from './options';
import './BankStep.css';

type S = Extract<Step, { kind: 'bank' }>; type R = Extract<StepResult, { kind: 'bank' }>;
type Answer = R['answers'][number];
interface Extra { onPartial?: (r: R) => void }

/** 台词：日文原句、读音、中文。0.6 这类题的 ok 自带断开的空格，比 read 好读 */
const kanaOnly = (s: string) => /^[ぁ-んー\s]+$/.test(s);
const lineOf = (b: BankItem) => ({ ja: b.audio, ruby: b.ruby, kana: b.mode === '说' && kanaOnly(b.ok) ? b.ok : b.kana ?? b.read, zh: b.zh });
/** 选项是日文（假名，或者 0.10 里从原句摘出来的汉字词）时按日文字体显示 */
const jaOptions = (b: BankItem) => [b.ok, ...b.ng].some(hasKana) || b.audio.includes(b.ok);

/** 「🍎🍎🍎（用「つ」数）」：图放大，括号里的提示写小一点 */
function Show({ text }: { text: string }) {
  const m = text.match(/^([^（）]{1,24})（(.+)）$/);
  return m ? <><span className="bk-pic">{m[1]}</span><small>{m[2]}</small></> : <>{text}</>;
}

export default function BankStep({ step, unit, learn, progress, onDone, onClose, free, onPartial, half, onHalf }: StepProps<S, R> & HalfProps<'bank'> & Extra) {
  const items = useMemo(() => step.items.flatMap((id) => unit.bank.find((b) => b.id === id) ?? []), [step, unit]);
  const [at, setAt] = useState(half?.at ?? 0);
  const [answers, setAnswers] = useState<Answer[]>(half?.answers ?? []);
  /** 看了原文才答的，不计入，只列在结果里 */
  const [peeked, setPeeked] = useState<string[]>(() => items.slice(0, half?.at ?? 0).map((b) => b.id).filter((id) => !half?.answers.some((a) => a.item === id)));
  const sent = useRef(false);
  const finish = () => { if (!sent.current) { sent.current = true; onDone({ kind: 'bank', answers }); } };
  useEffect(() => { preload(items.map((b) => b.recording).filter((r): r is string => !!r)); }, [items]);

  // 都做完了，看着结果离开，算做完。单独练时做到一半离开，答完的交出去；一组里的，外面已经存着，回来接着做
  const kept = useRef(answers);
  useLeave(() => { if (sent.current || !items.length) return; if (at >= items.length) finish(); else if (kept.current.length) onPartial?.({ kind: 'bank', answers: kept.current }); });
  const frame = { title: unit.name, speed: learn.prefs.speed, free, onClose, progress, count: [at, items.length] as [number, number] };
  const item = items[at];
  if (!item) return <End items={items} answers={answers} peeked={peeked} speed={learn.prefs.speed} frame={{ ...frame, onClose: free ? finish : onClose }} onNext={finish} />;
  return (
    <One key={`${at}:${item.id}`} item={item} speed={learn.prefs.speed} why={at === 0 ? step.why : ''}
      auto={!item.show}
      frame={{ ...frame, sub: `第 ${at + 1} 题，共 ${items.length} 题` }}
      first={at === 0} last={at === items.length - 1}
      // 选了就存：看着答案的时候离开，这一题答得怎么样留着
      onPicked={(a) => { kept.current = a ? [...answers, a] : answers; onHalf?.({ step, at: at + 1, answers: kept.current }); }}
      onNext={(a) => { const list = a ? [...answers, a] : answers; kept.current = list; setAnswers(list); if (!a) setPeeked([...peeked, item.id]); setAt(at + 1); onHalf?.({ step, at: at + 1, answers: list }); }} />
  );
}

type FrameArgs = Omit<Parameters<typeof Frame>[0], 'children' | 'foot'>;
interface OneProps { item: BankItem; speed: number; why: string; auto: boolean; frame: FrameArgs; first: boolean; last: boolean; onNext: (a: Answer | null) => void; onPicked: (a: Answer | null) => void }
const One = (p: OneProps) => (p.item.mode === '说' ? <SayOne {...p} /> : <PickOne {...p} />);

/** 听着选、看着选 */
function PickOne({ item, speed, why, auto, frame, first, last, onNext, onPicked }: OneProps) {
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
    if (auto) void listen(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ok = picked ? opts[picked.i].right : null;
  const pick = (i: number) => {
    if (covered || picked || !opts[i]) return;
    const ms = from.current === null ? 0 : clampMs(performance.now() - from.current);
    setPicked({ i, ms }); onPicked(peek ? null : { item: item.id, ok: opts[i].right, ms });
  };
  useKeys({ ' ': (byEar || picked) && item.recording ? () => void listen() : null, Enter: byEar && !picked && voice.stateOf('q') === 'idle' && (() => void listen()), 1: () => pick(0), 2: () => pick(1), 3: () => pick(2) });
  const reading = !byEar && [item.ok, ...item.ng].every(kanaOnly);
  const question = byEar ? (jaOptions(item) || /\d/.test(item.ok) ? '听到的是哪个？' : '是什么意思？') : reading ? '怎么读？' : '是什么意思？';
  // 看着选的，读音就是答案，答完再给
  const said = <Said p={lineOf(item)} kana="line" zh />;
  return (
    <Frame {...frame} answered={!!picked} foot={picked ? <MainBtn r={main} onClick={() => onNext(peek ? null : { item: item.id, ok: !!ok, ms: picked.ms })}>{last ? '看结果' : '下一题'}</MainBtn> : byEar ? <Replay voice={voice} onClick={() => void listen()} /> : <span className="qz-hold" />}>
      <div ref={top} className="qz-col">
        {why ? <p className="qz-why">{why}</p> : null}
        {byEar && item.show ? <Place>{item.show}</Place> : null}
        {byEar ? (
          <Listen voice={voice} name="q" onPlay={() => void listen()} onPeek={covered ? () => setPeek(true) : undefined} btnRef={playBtn}>
            {picked ? said : peek ? <Said p={lineOf(item)} /> : null}
          </Listen>
        ) : <div className="card bk-show" lang="ja"><Show text={item.show} /></div>}
        <Prompt ok={ok} note={!picked ? null : peek ? '看了原文，这次不算' : ok && picked.ms > 0 && picked.ms <= 3000 ? seconds(picked.ms) : null}>{ok === true ? '对' : ok === false ? '不对' : covered ? '听完再选' : question}</Prompt>
        <div ref={info} className="qz-more">{picked ? (
          <div className="card pad qz-info in-view">
            {!byEar ? <div className="bk-line">{said}{item.recording ? <MiniPlay state={voice.stateOf('q')} label="听读音" space onPlay={() => void listen()} /> : null}</div> : null}
            {item.why ? <p className="qz-note"><Zh>{item.why}</Zh></p> : null}
          </div>
        ) : null}</div>
        <Choices opts={opts} picked={picked?.i ?? null} onPick={pick} covered={covered} />
      </div>
    </Frame>
  );
}

/** 看着说：自己先说，听示范，再自己判断 */
function SayOne({ item, speed, why, frame, onNext }: OneProps) {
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
  const judge = (ok: boolean) => { if (performance.now() - heardAt.current > 400) onNext({ item: item.id, ok, ms: ms ?? 0 }); };
  useKeys({ ' ': hear, 1: ms !== null && (() => judge(false)), 2: ms !== null && (() => judge(true)) });
  return (
    <Frame {...frame} answered={ms !== null} foot={ms === null ? <MainBtn onClick={hear}><Volume2 size={20} />听示范</MainBtn> : (
      <div className="pair">
        <Btn onClick={() => judge(false)}>还不行<Kbd>1</Kbd></Btn>
        <Btn onClick={() => judge(true)}>说得出<Kbd>2</Kbd></Btn>
      </div>
    )}>
      <div ref={top} className="qz-col">
        {why ? <p className="qz-why">{why}</p> : null}
        <div className="card bk-show" data-long={item.show.length > 16 || undefined}><span><Show text={item.show} /></span></div>
        <p className="qz-prompt">{ms === null ? '先自己说，再听示范' : '刚才说出来了吗？'}</p>
        <div ref={info}>{ms !== null ? (
          <div className="card pad qz-info in-view">
            <div className="bk-line"><Said p={lineOf(item)} kana="line" zh /><MiniPlay state={st} label="再听示范" space onPlay={hear} /></div>
            {st === 'failed' ? <p className="small muted" role="alert">示范没放出来，先看文字</p> : null}
            {item.ng.length ? <p className="qz-note muted">不要说成：<span lang="ja">{item.ng.join(' ／ ')}</span></p> : null}
            {item.why ? <p className="qz-note"><Zh>{item.why}</Zh></p> : null}
          </div>
        ) : null}</div>
      </div>
    </Frame>
  );
}

function End({ items, answers, peeked, speed, frame, onNext }: { items: BankItem[]; answers: Answer[]; peeked: string[]; speed: number; frame: FrameArgs; onNext: () => void }) {
  const voice = useVoice(speed);
  const main = useRef<HTMLButtonElement>(null);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { toTop(top.current); main.current?.focus({ preventScroll: true }); }, []);
  const right = answers.filter((a) => a.ok).length;
  const avg = answers.length ? answers.reduce((s, a) => s + a.ms, 0) / answers.length : 0;
  const bad = items.filter((b) => peeked.includes(b.id) || answers.some((a) => a.item === b.id && !a.ok));
  const allSay = items.length > 0 && items.every((b) => b.mode === '说');
  return (
    <Frame {...frame} foot={<MainBtn r={main} onClick={onNext}>继续</MainBtn>}>
      <div ref={top} className="qz-col">
        <h1 className="h1">{!items.length ? '没有可以做的题' : !answers.length ? '都看了原文，这次不算' : allSay ? `${answers.length} 个，说得出 ${right} 个` : `${answers.length} 题，对 ${right} 题`}</h1>
        {answers.length ? <p className="muted">平均每题 {seconds(avg)}{peeked.length ? `，看了原文的 ${peeked.length} 题不算` : ''}</p> : null}
        {bad.length ? <>
          <h2 className="h3">{allSay ? '还不行的' : peeked.length ? '没答对的，和看了原文的' : '没答对的'}</h2>
          <ul className="card pad qz-list">{bad.map((b) => (
            <li key={b.id} className="qz-item">
              <Said p={lineOf(b)} kana="line" zh />
              {b.recording ? <MiniPlay state={voice.stateOf(b.id)} label="听这一句" onPlay={() => void voice.play(b.recording!, b.id)} /> : null}
            </li>
          ))}</ul>
        </> : null}
      </div>
    </Frame>
  );
}
