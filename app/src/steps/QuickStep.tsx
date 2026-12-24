/** 一问一答：听一句，选它的意思，再自己答，对照示范。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { common, practice } from '../copy';
import { KeepIcon, phraseNote } from '../pages/ca-kit';
import type { Ask, Phrase, QuickItem, Step, StepResult, Unit, Variant } from '../types';
import type { StepProps } from './props';
import { Btn } from '../ui';
import { preload } from '../audio';
import { Choices, clampMs, Frame, Listen, MainBtn, MiniPlay, Prompt, Replay, Result, Said, toTop, useAfter, useSalt, useVoice, type FrameArgs, type Voice } from './qz';
import { useKeys } from '../ui/keys';
import { optionsFor } from './options';
import './QuickStep.css';

type S = Extract<Step, { kind: 'quick' }>;
type Answer = Extract<StepResult, { kind: 'quick' }>['answers'][number];
const words = practice.quick;

interface Row { key: string; q: QuickItem; ask: Ask; said: Variant }

export default function QuickStep({ step, unit, learn, title, onAnswer, again, onClose }: StepProps<S, Answer>) {
  const rows = useMemo<Row[]>(() => step.items.flatMap((q, i) => {
    const ask = unit.asks.find((a) => a.id === q.ask); const said = ask?.variants[q.variant];
    return ask && said && !said.off ? [{ key: `${i}:${q.ask}:${q.variant}`, q, ask, said }] : [];
  }), [step, unit]);
  // 第一次做，先说一句要干什么
  const [at, setAt] = useState(() => (Object.keys(learn.asks).length ? 0 : -1));
  const [oks, setOks] = useState<(boolean | null)[]>([]);
  useEffect(() => { preload(rows.flatMap(({ said }) => [said.recording, said.reply?.recording]).filter((r): r is string => !!r)); }, [rows]);

  const { speed, kana } = learn.prefs, frame: FrameArgs = { title, speed, onClose, count: [Math.max(0, at), rows.length] };
  if (at < 0) return (
    <Frame {...frame} foot={<MainBtn onClick={() => setAt(0)}>{practice.start}</MainBtn>}>
      <div className="qz-intro"><h1 className="h1">{words.intro}</h1><p>{words.about(rows.length)}</p></div>
    </Frame>
  );
  if (at >= rows.length) {
    const bad = rows.filter((_, i) => !oks[i]);
    return <Result frame={frame} kana={kana} title={bad.length ? words.missed(bad.length) : words.allRight(rows.length)} good={words.got} again={again(bad.map((r) => r.key))}
      done={rows.map((r, i) => ({ id: r.key, ok: oks[i], p: r.said, note: phraseNote(r.ask.id, r.q.variant, r.said) }))} />;
  }
  const row = rows[at];
  return (
    <One key={row.key} row={row} unit={unit} speed={speed} kana={kana}
      frame={{ ...frame, sub: practice.placeLine(at + 1, rows.length) }}
      next={at === rows.length - 1 ? practice.toResult : practice.nextLine}
      onPicked={(ok, ms) => { setOks([...oks, ok]); if (ok !== null) onAnswer({ ask: row.q.ask, variant: row.q.variant, lv: row.q.lv, ok, ms }); }}
      onNext={() => setAt(at + 1)} />
  );
}

/** onPicked：null 是看着字答的 */
function One({ row, unit, speed, kana, frame, next, onNext, onPicked }: { row: Row; unit: Unit; speed: number; kana: boolean; frame: FrameArgs; next: string; onNext: () => void; onPicked: (ok: boolean | null, ms: number) => void }) {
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
  // 每一句自动放一次；看着字答、选答案都不会重放
  useEffect(() => { toTop(top.current); playBtn.current?.focus({ preventScroll: true }); void listen(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ok = picked ? opts[picked.i].right : null;
  const covered = !heard && !peek;
  const pick = (i: number) => {
    if (covered || picked || !opts[i]) return;
    const ms = ended.current === null ? 0 : clampMs(performance.now() - ended.current);
    setPicked({ i, ms }); onPicked(peek ? null : opts[i].right, ms);
  };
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
        {asking ? <Btn onClick={onNext}>{practice.skip}</Btn> : null}
        <MainBtn r={main} onClick={asking ? demo : () => { if (performance.now() - shownAt.current > 400) onNext(); }}>{asking ? words.said : next}</MainBtn>
      </div>
    ) : <Replay voice={voice} onClick={() => void listen()} />}>
      <div ref={top} className="qz-col">
        <Listen voice={voice} name="q" onPlay={() => void listen()} onPeek={covered ? () => setPeek(true) : undefined} btnRef={playBtn}>
          {picked || peek ? <Said p={row.said} kana={kana} /> : null}
        </Listen>
        <Prompt ok={ok} note={peek && picked ? practice.readNote : null}>{covered ? practice.ask.wait : !picked ? practice.ask.meaning : ok ? practice.right : practice.wrong}</Prompt>
        <div ref={info} className="qz-more">{picked && reply ? <Reply ask={row.ask} first={reply} others={row.ask.replies.filter((r) => r.ja !== reply.ja)} shown={shown} voice={voice} kana={kana} /> : null}</div>
        <Choices opts={opts} picked={picked?.i ?? null} onPick={pick} covered={covered} />
      </div>
    </Frame>
  );
}

/** 你会怎么答：先自己说，点了主按钮再出示范 */
function Reply({ ask, first, others, shown, voice, kana }: { ask: Ask; first: Phrase; others: Phrase[]; shown: boolean; voice: Voice; kana: boolean }) {
  const [more, setMore] = useState(false);
  const line = (r: Phrase, key: string, label: string) => {
    const i = ask.replies.findIndex((x) => x.ja === r.ja);
    return (
      <div className="qz-item" key={key}>
        <Said p={r} kana={kana} zh />
        {r.recording ? <MiniPlay state={voice.stateOf(key)} label={label} space={key === 'r'} onPlay={() => void voice.play(r.recording!, key)} /> : null}
        {r.recording && i >= 0 ? <KeepIcon note={phraseNote(`${ask.id}/r`, i, ask.replies[i])} /> : null}
      </div>
    );
  };
  // 小屏幕上，示范出来以后可能被底部按钮挡住
  const box = useRef<HTMLElement>(null);
  useEffect(() => { if (shown) box.current?.scrollIntoView({ block: 'nearest' }); }, [shown, more]);
  return (
    <section className="card qk-reply in-view" aria-label={shown ? words.model : words.yourTurn} ref={box}>
      <h2 className="h3">{shown ? words.model : words.yourTurn}</h2>
      {shown ? line(first, 'r', words.modelAgain) : <p className="muted small">{words.yourTurnAbout}</p>}
      {shown && voice.stateOf('r') === 'failed' ? <p className="small muted" role="alert">{words.modelFailed}</p> : null}
      {shown && others.length ? <Btn small kind="text" aria-expanded={more} onClick={() => setMore(!more)}>{more ? common.fold : words.others(others.length)}</Btn> : null}
      {more ? <div>{others.map((r, i) => line(r, `r${i}`, common.hear(r.ja)))}</div> : null}
    </section>
  );
}
