/** 一问一答：听一句，选它的意思，再自己答，对照示范。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Ask, Phrase, QuickItem, Step, StepResult, Unit, Variant } from '../types';
import type { HalfProps, StepProps } from './props';
import { Btn } from '../ui';
import { preload } from '../audio';
import { Choices, clampMs, Frame, Listen, MainBtn, MiniPlay, Prompt, Said, toTop, useAfter, useSalt, useVoice, Replay, type Voice } from './qz';
import { useKeys } from '../ui/keys';
import { optionsFor } from './options';
import { useLeave, useOpened } from './practice';
import './QuickStep.css';

type S = Extract<Step, { kind: 'quick' }>; type R = Extract<StepResult, { kind: 'quick' }>;
type Answer = R['answers'][number];

interface Row { key: string; q: QuickItem; ask: Ask; said: Variant }

/** 第一次练，或者上一步是自己走过来的（没有点按），先停一下再开始 */
export default function QuickStep({ step, unit, learn, progress, onDone, onClose, free, stop, half, onHalf }: StepProps<S, R> & HalfProps<'quick'> & { stop?: boolean }) {
  const rows = useMemo<Row[]>(() => step.items.flatMap((q, i) => {
    const ask = unit.asks.find((a) => a.id === q.ask); const said = ask?.variants[q.variant];
    return ask && said && !said.off ? [{ key: `${i}:${q.ask}:${q.variant}`, q, ask, said }] : [];
  }), [step, unit]);
  const [at, setAt] = useState(() => half?.at ?? (rows.length && !stop && Object.keys(learn.asks).length ? 0 : -1));
  const [answers, setAnswers] = useState<Answer[]>(half?.answers ?? []);
  /** 没听出来的，和看了原文的 */
  const [missed, setMissed] = useState<Row[]>(() => rows.slice(0, half?.at ?? 0).filter((r) => !half?.answers.some((a) => a.ok && a.ask === r.q.ask && a.variant === r.q.variant)));
  const sent = useRef(false);
  // 都答过了，只剩「再听一遍」的时候离开：这一步算做完。答到一半的，外面已经存着
  useLeave(() => { if (rows.length && at >= rows.length) finish(answers); });
  // 上次最后一句也选过了、又没有要再听的：不用再出一屏
  useEffect(() => { if (rows.length && at >= rows.length && !missed.length) finish(answers); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = (a: Answer[]) => { if (!sent.current) { sent.current = true; onDone({ kind: 'quick', answers: a }); } };

  useEffect(() => { preload(rows.flatMap(({ said }) => [said.recording, said.reply?.recording]).filter((r): r is string => !!r)); }, [rows]);

  const frame = { title: unit.name, speed: learn.prefs.speed, progress, free, onClose, count: [Math.max(0, at), rows.length] as [number, number] };
  if (at < 0) return (
    <Frame {...frame} foot={<MainBtn onClick={() => (rows.length ? setAt(0) : finish([]))}>{rows.length ? '开始' : '继续'}</MainBtn>}>
      <div className="qz-intro">
        <h1 className="h1">听一句，答一句</h1>
        <p>{rows.length ? `${rows.length} 句。先选意思，再自己答，最后听示范。` : '这一步没有题，点「继续」就行'}</p>
        {step.why ? <p className="qz-why">{step.why}</p> : null}
      </div>
    </Frame>
  );
  if (at >= rows.length && !missed.length) return null;
  if (at >= rows.length) return (
    <Again rows={missed} speed={learn.prefs.speed} kana={learn.prefs.kana} frame={frame} onNext={() => finish(answers)} />
  );
  const row = rows[at]; const last = at === rows.length - 1;
  return (
    <One key={row.key} row={row} unit={unit} speed={learn.prefs.speed} kana={learn.prefs.kana}
      frame={{ ...frame, sub: `第 ${at + 1} 句，共 ${rows.length} 句` }}
      // 选了就存：看着答案的时候离开，回来接下一句，这一句答得怎么样留着
      onPicked={(a) => onHalf?.({ step, at: at + 1, answers: a ? [...answers, a] : answers })}
      next={(miss) => (!last ? '下一句' : missed.length + (miss ? 1 : 0) > 0 ? '再听没听出的' : '继续')}
      onNext={(a) => {
        const list = a ? [...answers, a] : answers; const bad = a?.ok ? missed : [...missed, row];
        setAnswers(list); setMissed(bad);
        if (last && !bad.length) { finish(list); return; }
        setAt(at + 1); onHalf?.({ step, at: at + 1, answers: list });
      }} />
  );
}

type FrameArgs = Omit<Parameters<typeof Frame>[0], 'children' | 'foot'>;

function One({ row, unit, speed, kana, frame, next, onNext, onPicked }: { row: Row; unit: Unit; speed: number; kana: boolean; frame: FrameArgs; next: (miss: boolean) => string; onNext: (a: Answer | null) => void; onPicked: (a: Answer | null) => void }) {
  const salt = useSalt();
  const opts = useMemo(() => optionsFor(unit, row.q.ask, row.q.variant, salt + row.key), [unit, row, salt]);
  const voice = useVoice(speed);
  const { play } = voice;
  const ended = useRef<number | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const playBtn = useRef<HTMLButtonElement>(null);
  const [picked, setPicked] = useState<{ i: number; ms: number } | null>(null);
  const [peek, setPeek] = useState(false);
  /** 问话放完过一遍。没听到之前不能选 */
  const [heard, setHeard] = useState(false);
  /** 示范已经出来了 */
  const [shown, setShown] = useState(false);
  const { main, info } = useAfter(!!picked);
  const rec = row.said.recording;

  const listen = async (auto = false) => {
    if (await play(rec ?? '', 'q', auto)) { ended.current ??= performance.now(); setHeard(true); }
  };
  // 每一句自动放一次；看原文、选答案都不会重放
  useEffect(() => { toTop(top.current); playBtn.current?.focus({ preventScroll: true }); void listen(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ok = picked ? opts[picked.i].right : null;
  const covered = !heard && !peek;
  const resultOf = (p: { i: number; ms: number }): Answer | null => (peek ? null : { ask: row.q.ask, variant: row.q.variant, lv: row.q.lv, ok: opts[p.i].right, ms: p.ms });
  const pick = (i: number) => {
    if (covered || picked || !opts[i]) return;
    const p = { i, ms: ended.current === null ? 0 : clampMs(performance.now() - ended.current) };
    setPicked(p); onPicked(resultOf(p));
  };
  const go = () => { if (picked) onNext(resultOf(picked)); };
  const { reply } = row.said, asking = !!reply && !shown;
  /** 「下一句」正好出现在「听示范」的位置，连点的第二下不算 */
  const shownAt = useRef(0);
  const hear = () => void play(reply!.recording ?? '', 'r');
  const demo = () => { setShown(true); shownAt.current = performance.now(); hear(); };
  const idle = !picked && voice.stateOf('q') === 'idle';
  // 示范出来以后，空格就是再听示范
  useKeys({ ' ': shown && reply?.recording ? hear : () => void listen(), Enter: idle && (() => void listen()), ...(picked ? null : { 1: () => pick(0), 2: () => pick(1), 3: () => pick(2) }) });

  return (
    <Frame {...frame} answered={!!picked} foot={picked ? (
      <div className="qk-foot">
        {asking ? <Btn onClick={go}>跳过</Btn> : null}
        <MainBtn r={main} onClick={asking ? demo : () => { if (performance.now() - shownAt.current > 400) go(); }}>{asking ? '我说完了' : next(peek || !ok)}</MainBtn>
      </div>
    ) : <Replay voice={voice} onClick={() => void listen()} />}>
      <div ref={top} className="qz-col">
        <Listen voice={voice} name="q" onPlay={() => void listen()} onPeek={covered ? () => setPeek(true) : undefined} btnRef={playBtn}>
          {picked || peek ? <Said p={row.said} kana={kana} /> : null}
        </Listen>
        <Prompt ok={ok} note={peek && picked ? '看了原文，这次不算' : null}>{covered ? '听完再选' : !picked ? '是什么意思？' : ok ? '对' : '不对'}</Prompt>
        <div ref={info} className="qz-more">{picked && reply ? <Reply first={reply} others={row.ask.replies.filter((r) => r.ja !== reply.ja)} shown={shown} voice={voice} kana={kana} /> : null}</div>
        <Choices opts={opts} picked={picked?.i ?? null} onPick={pick} covered={covered} />
      </div>
    </Frame>
  );
}

/** 你会怎么答：先自己说，点了主按钮再出示范 */
function Reply({ first, others, shown, voice, kana }: { first: Phrase; others: Phrase[]; shown: boolean; voice: Voice; kana: boolean }) {
  const [more, setMore] = useState(false);
  const line = (r: Phrase, key: string, label: string) => (
    <div className="qz-item" key={key}>
      <Said p={r} kana={kana} zh />
      {r.recording ? <MiniPlay state={voice.stateOf(key)} label={label} space={key === 'r'} onPlay={() => void voice.play(r.recording!, key)} /> : null}
    </div>
  );
  // 小屏幕上，示范出来以后可能被底部按钮挡住
  const box = useRef<HTMLElement>(null);
  useEffect(() => { if (shown) box.current?.scrollIntoView({ block: 'nearest' }); }, [shown, more]);
  return (
    <section className="card qk-reply in-view" aria-label={shown ? '示范' : '你会怎么答'} ref={box}>
      <h2 className="h3">{shown ? '示范' : '你会怎么答？'}</h2>
      {shown ? line(first, 'r', '再听示范') : <p className="muted small">先自己答一句，再听示范。不一样也没关系。</p>}
      {shown && voice.stateOf('r') === 'failed' ? <p className="small muted" role="alert">示范没放出来，先看文字</p> : null}
      {shown && others.length ? <Btn small kind="text" aria-expanded={more} onClick={() => setMore(!more)}>{more ? '收起' : `其他答法（${others.length}）`}</Btn> : null}
      {more ? <div>{others.map((r, i) => line(r, `r${i}`, '听这一句'))}</div> : null}
    </section>
  );
}

/** 放完一句，留点时间看字，再放下一句 */
const READ = 1600;
/** 没听出来的几句，最后按顺序再放一遍：先听，放完一句，出一句 */
function Again({ rows, speed, kana, frame, onNext }: { rows: Row[]; speed: number; kana: boolean; frame: FrameArgs; onNext: () => void }) {
  const voice = useVoice(speed);
  const { play } = voice;
  const top = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const opened = useOpened<string>();
  /** 自己点了某一句以后，就不再按顺序往下放 */
  const auto = useRef(true);
  useEffect(() => {
    let on = true;
    auto.current = true;
    toTop(top.current);
    void (async () => {
      for (const r of rows) {
        const ok = await play(r.said.recording ?? '', r.key);
        if (!on || ok === null || !auto.current) return;
        if (!ok) { setFailed(true); rows.forEach((x) => opened.add(x.key)); return; }
        opened.add(r.key);
        await new Promise((f) => setTimeout(f, READ));
        if (!on || !auto.current) return;
      }
    })();
    return () => { on = false; };
  }, [rows, play]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 自己点一句。放完了，或者放不出来，都给看字 */
  const hear = async (r: Row) => {
    auto.current = false; setFailed(false);
    if (await play(r.said.recording ?? '', r.key) !== null) opened.add(r.key);
  };
  return (
    <Frame {...frame} foot={<MainBtn onClick={onNext}>继续</MainBtn>}>
      <div ref={top} className="qz-col">
        <h1 className="h2">这 {rows.length} 句再听一遍</h1>
        {failed ? <p className="muted small">录音没放出来，点右边再试</p> : null}
        <ul className="card pad qz-list">{rows.map((r, i) => (
          <li key={r.key} className="qz-item" data-now={voice.stateOf(r.key) === 'playing'}>
            {opened.has(r.key) ? <Said p={r.said} kana={kana} zh /> : <span className="qz-said qk-wait">第 {i + 1} 句</span>}
            <MiniPlay state={voice.stateOf(r.key)} label="听这一句" onPlay={() => void hear(r)} />
          </li>
        ))}</ul>
      </div>
    </Frame>
  );
}
