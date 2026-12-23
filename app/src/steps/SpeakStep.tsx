/** 说一段：只放对方的话，轮到自己时停下来，自己先说，再对照示范。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, Languages, Mic, Play, RotateCcw, Square, Volume2, X } from 'lucide-react';
import type { Spoke, Step, StepResult, Unit } from '../types';
import type { StepProps, TalkProps } from './props';
import { BLOCKED, playOne, preload, rateOf, stopAll, useLoading, usePlaying, useRecorder, whyFailed } from '../audio';
import { Btn, IconBtn, Ja, Task, Words, who, Zh } from '../ui';
import { Bars, Broken, Kbd, Main, SpeedBtn, useLeave, Wave, Where, Why, cx } from './practice';
import { useKeys } from '../ui/keys';
import { saidTitle, speakAgain, turnsOf, type Turn } from './practice-rules';
import { toTop } from './qz';
import './SpeakStep.css';

type S = Extract<Step, { kind: 'speak' }>; type R = Extract<StepResult, { kind: 'speak' }>;
export type { Unit };

export interface SpeakExtra {
  /** 单独练：说完以后去哪 */
  nav?: { next?: () => void; again: () => void; skip: () => void; leave: () => void };
}

/** 示范再长，过这么久也可以选「说得出」了 */
const DEMO = 6000;
/** 示范放完，过这么久接对方的话 */
const FLOW = 1500;
const wait = (ms: number) => new Promise<void>((f) => { setTimeout(f, ms); });

type Phase = 'ready' | 'them' | 'stuck' | 'me' | 'check' | 'end';

export default function SpeakStep({ step, unit, learn, progress, onDone, onClose, free, nav, talk, onTalk }: StepProps<S, R> & SpeakExtra & TalkProps) {
  const clip = unit.clips.find((c) => c.id === step.clip) ?? null;
  const lines = useMemo(() => clip?.lines ?? [], [clip]);
  const turns = useMemo(() => turnsOf(lines), [lines]);
  const mine = turns.filter((t) => t.me !== null).length;
  const fresh = step.from === 'fresh';
  const before = learn.clips[step.clip];

  const [t, setT] = useState(talk?.at ?? 0);
  const [phase, setPhase] = useState<Phase>(talk && turns.slice(talk.at).every((x) => x.me === null) ? 'end' : fresh && navigator.userActivation?.hasBeenActive !== false ? 'them' : 'ready');
  const [now, setNow] = useState<number | null>(null);
  /** 说完的几句：说出来了，还是没说好 */
  const [marks, setMarks] = useState<Record<number, boolean>>(talk?.marks ?? {});
  /** 说之前点开过中文、对方原文的几句 */
  const [looked, setLooked] = useState<number[]>(talk?.looked ?? []);
  const [hint, setHint] = useState(false);
  const [theirs, setTheirs] = useState(false);
  const [past, setPast] = useState(false);
  const [demoBad, setDemoBad] = useState(false);
  /** 想不起来，直接看了示范 */
  const [gave, setGave] = useState(false);
  /** 哪一句的示范听过了，听过才能选说不说得出 */
  const [heard, setHeard] = useState(-1);
  const run = useRef(0);
  const sent = useRef(false);
  const checkedAt = useRef(0);
  const playing = usePlaying();
  const loading = useLoading();
  const rec = useRecorder();

  const speed = useRef(learn.prefs.speed); speed.current = learn.prefs.speed;
  const say = (i: number, key: string) => playOne(lines[i].recording, { key, rate: clip ? rateOf(clip, lines[i].isMe, speed.current, fresh && before?.slow) : 1 });

  /** 进入第 k 轮：先放对方的话，再轮到自己；没有对方的话就直接轮到自己。auto：不是点出来的 */
  const enter = async (k: number, auto = false) => {
    const my = ++run.current;
    const turn = turns[k];
    setT(k); setHint(false); setTheirs(false); setPast(false); setDemoBad(false); rec.clear();
    if (!turn) { setNow(null); setPhase('end'); return; }
    if (turn.them.length) {
      setPhase('them');
      for (const i of turn.them) {
        setNow(i);
        const ok = await say(i, `them-${i}`);
        if (run.current !== my) return;
        // 没点过页面，浏览器不让自己放音：请他点「开始」，不算录音坏了
        if (!ok) { setPhase(auto && whyFailed() === BLOCKED ? 'ready' : 'stuck'); return; }
        await wait(lines[i].isMe ? 1000 : 180);
        if (run.current !== my) return;
      }
    }
    after(turn);
  };
  /** 什么时候轮到自己的：连着说两句时，按钮在同一个位置，连点的第二下不算 */
  const meAt = useRef(0);
  const after = (turn: Turn) => { meAt.current = performance.now(); setNow(turn.me); setPhase(turn.me === null ? 'end' : 'me'); };
  /** 这一轮里对方说的（替你应的那声「はい」不算） */
  const theirsIn = (x?: Turn) => (x?.them ?? []).filter((i) => !lines[i].isMe);
  /** 轮到自己时，再听一遍对方刚才说的 */
  const rehear = async () => {
    const my = ++run.current;
    for (const i of theirsIn(turns[t])) { const ok = await say(i, `them-${i}`); if (run.current !== my || !ok) return; }
  };
  const demo = async (i: number) => {
    const my = ++run.current;
    setDemoBad(false);
    const ok = await say(i, `demo-${i}`);
    if (run.current === my && !ok) setDemoBad(true);
    return ok;
  };
  const halt = () => { run.current++; stopAll(); };

  useEffect(() => {
    preload(lines.map((l) => l.recording));
    if (phase === 'them' && lines.length) void enter(t, true);
    return halt;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const me = turns[t]?.me ?? null;
  // 「前面几句」在最下面，翻开了要看得到
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { if (past) list.current?.scrollIntoView({ block: 'nearest' }); }, [past]);
  const lane = useRef<HTMLDivElement>(null);
  useEffect(() => { toTop(lane.current); }, [t, phase]);
  useEffect(() => { if (phase === 'end' && !fresh && !nav && spoke === 2) send(); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys({
    ' ': phase === 'check' ? () => void demo(me!) : phase === 'me' && theirsIn(turns[t]).length ? () => void rehear() : null,
    1: phase === 'me' ? () => model(true) : phase === 'check' && !gave && (fresh || heard === me) && (() => judge(false)), 2: phase === 'check' && !fresh && !gave && heard === me && (() => judge(true)),
  });
  useEffect(() => {
    if (phase !== 'check' || me === null) return;
    const id = setTimeout(() => setHeard(me), DEMO);
    return () => clearTimeout(id);
  }, [phase, me]);

  // 说完一句就告诉外面存一下：页面被清掉了，回来从那一句接着
  useEffect(() => {
    const at = phase === 'end' ? turns.length : phase === 'check' && me !== null && marks[me] !== undefined ? t + 1 : t;
    if ((at > 0 || looked.length) && !sent.current) onTalk?.({ step, at, marks, looked });
  }, [t, phase, marks, looked]); // eslint-disable-line react-hooks/exhaustive-deps

  const over = Object.keys(marks).map(Number).sort((a, b) => a - b);
  const said = over.filter((i) => marks[i]), bad = over.filter((i) => !marks[i]), hinted = over.filter((i) => looked.includes(i));
  // 刚听完就说的，中文本来就给了，看没看引擎自己会算
  const spoke: Spoke = said.length === mine && (fresh || !hinted.length) ? 2 : said.length * 2 >= mine ? 1 : 0;
  const send = (skipped?: boolean) => {
    if (sent.current) return;
    sent.current = true; halt();
    onDone(skipped ? { kind: 'speak', clip: step.clip, spoke: 0, said, skipped: true } : { kind: 'speak', clip: step.clip, spoke, said, total: mine, ...(hinted.length ? { hinted } : {}), ...(bad.length ? { bad } : {}) });
  };
  // 说完了，从哪里离开（包括按返回键）都记下来
  useLeave(() => { if (phase === 'end') send(); });

  if (!clip || !mine) {
    return (
      <Task title={unit.name} onClose={onClose} closeIcon={free ? 'back' : 'x'} foot={<Main className="wide" onClick={() => (nav ? nav.leave() : send(true))}>{nav ? '回到这一节' : '跳过'}</Main>}>
        <p>{clip ? '这一段只有对方在说，不用开口' : '这一段没有了，可能换过内容'}</p>
      </Task>
    );
  }

  const turn = turns[t];
  const nth = turns.slice(0, t + 1).filter((x) => x.me !== null).length;
  const others = theirsIn(turn), speaker = now !== null && !lines[now].isMe ? who(lines[now]) : others.length ? who(lines[others.at(-1)!]) : '对方';
  /** 只应一声的，替他说了 */
  const forYou = phase === 'them' && now !== null && lines[now].isMe;
  const prev = t > 0 ? turns[t - 1].me : null;
  const talking = !!playing?.startsWith('them-');
  const done = turns.slice(0, t).flatMap((x) => [...x.them, ...(x.me === null ? [] : [x.me])]);

  /** 看了中文、看了对方说的，这一句就算看了提示才说出来 */
  const peek = () => { if (me !== null) setLooked((l) => (l.includes(me) ? l : [...l, me])); };
  /** 后面还有没有轮到你说的 */
  const label = turns.slice(t + 1).some((x) => x.me !== null) ? '下一句' : '继续';
  const model = (giveUp: boolean) => {
    if (me === null || performance.now() - meAt.current < 400) return;
    if (rec.state === 'recording') rec.stop();
    checkedAt.current = performance.now(); setGave(giveUp); setPhase('check');
    if (fresh || giveUp) setMarks((m) => ({ ...m, [me]: !giveUp }));
    if (!fresh || giveUp || rec.state === 'ready' || rec.state === 'playing' || rec.state === 'recording') { void demo(me).then(() => setHeard(me)); return; }
    // 刚听懂就说的这一遍不逐句问：示范放完接着往下，像真的在对话。没说好的点左边，最后一页也能改
    // 这期间碰了屏幕、按了键，就停着等他点
    const my = run.current + 1; let stay = false;
    const hold = () => { if (performance.now() - checkedAt.current > 400) stay = true; };
    addEventListener('pointerdown', hold); addEventListener('keydown', hold);
    void demo(me).then(async (ok) => {
      if (ok && run.current === my) await wait(FLOW);
      removeEventListener('pointerdown', hold); removeEventListener('keydown', hold);
      if (ok && !stay && run.current === my) void enter(t + 1);
    });
  };
  const mark = (i: number) => (
    <button type="button" className={cx('pr-mark', marks[i] ? 'ok' : 'bad')} aria-label={marks[i] ? '说出来了，点一下改成没说好' : '没说好，点一下改成说出来了'} onClick={() => flip(i)}><i>{marks[i] ? <Check size={18} strokeWidth={2.5} /> : <X size={18} strokeWidth={2.5} />}</i></button>
  );
  const flip = (i: number) => setMarks((m) => ({ ...m, [i]: !m[i] }));
  /** 往下走，记下这句说得怎么样。按钮正好出现在「我说完了」的位置，连点的第二下不算 */
  const judge = (ok: boolean) => { if (me === null || performance.now() - checkedAt.current < 400) return; stopAll(); setMarks((m) => ({ ...m, [me]: ok })); void enter(t + 1); };
  const skipHere = () => { if (nav) { sent.current = true; halt(); nav.skip(); } else send(true); };

  let foot;
  if (phase === 'ready') foot = <Main at="ready" className="wide" onClick={() => void enter(t)}>{t ? '接着说' : '开始'}</Main>;
  else if (phase === 'them') foot = <p className="pr-wait">{me === null ? '听完就结束了' : '听完轮到你说'}</p>;
  else if (phase === 'stuck') foot = <Main at={`stuck${t}`} className="wide" onClick={() => { run.current++; peek(); after(turn); }}>{me === null ? '继续' : '看完了，我来说'}</Main>;
  else if (phase === 'me') foot = <div className="pair pr-two"><Btn onClick={() => model(true)}>想不起来<Kbd>1</Kbd></Btn><Main at={`me${t}`} onClick={() => model(false)}>我说完了</Main></div>;
  else if (phase === 'check') foot = gave
    ? <Main at={`gave${t}`} className="wide" onClick={() => judge(false)}>{label}</Main>
    : fresh ? <div className="pair pr-two"><Btn onClick={() => judge(false)}>没说好<Kbd>1</Kbd></Btn><Main at={`go${t}`} onClick={() => judge(true)}>{label}</Main></div>
    : <div className="pair"><Btn disabled={heard !== me} onClick={() => judge(false)}>还不行<Kbd>1</Kbd></Btn><Btn disabled={heard !== me} onClick={() => judge(true)}>说得出<Kbd>2</Kbd></Btn></div>;
  else foot = nav
    ? <div className="pair"><Btn onClick={() => { send(); nav.again(); }}>再说一遍</Btn><Main at="end" onClick={() => { send(); (nav.next ?? nav.leave)(); }}>{nav.next ? '下一段' : '回到这一节'}</Main></div>
    : <Main at="end" className="wide" onClick={() => send()}>继续</Main>;

  const theirWords = turn && theirs ? <div className="pr-theirs in-view">{others.map((i) => <Words key={i} p={lines[i]} kana={learn.prefs.kana} zh />)}</div> : null;
  const theirBtn = others.length ? <Btn kind="text" aria-expanded={theirs} onClick={() => { peek(); setTheirs(!theirs); }}><Eye size={18} />{theirs ? '收起' : '看对方说的'}</Btn> : null;

  /** 这一格做完了多少：刚听懂的接在「听」后面，占后一半 */
  const part = (fresh ? 0.4 : 0) + (fresh ? 0.6 : 1) * (phase === 'end' ? 1 : over.length / mine);
  return (
    <Task title={unit.name} sub={progress?.label} along={progress && { ...progress, part }} onClose={onClose} closeIcon={free ? 'back' : 'x'} right={<SpeedBtn speed={learn.prefs.speed} />} foot={foot}>
      <Why text={step.why} lv={clip.lv} />
      <Where clip={clip} lv={step.why ? undefined : clip.lv} />

      <div className="pr-lane" ref={lane}>
        <Bars lines={lines} now={phase === 'ready' || phase === 'end' ? null : now} played={phase === 'end' ? lines.length : now ?? turn.them[0] ?? turn.me ?? 0} marks={marks} />
        {phase === 'end' ? null : (
          <div className="row between">
            <span className="muted small">{(phase === 'ready' && !t) || mine === 1 ? `你要说 ${mine} 句` : me === null ? '对方的最后一句' : `第 ${nth} 句，共 ${mine} 句`}</span>
            <Btn kind="text" onClick={skipHere}>跳过这段</Btn>
          </div>
        )}
      </div>

      {phase === 'end' ? null : <section className={cx('card', 'pr-turn', phase === 'me' && 'turn-me')} aria-live="polite">
      <div className="pr-inner in-view" key={`${phase}${t}`}>
      {phase === 'ready' ? (
        <><h1 className="h2">对方说完，你接着说</h1><p className="muted">{fresh ? '你那几句，屏幕上只有中文' : '这次不给中文，想不起来再点开看'}</p></>
      ) : null}

      {phase === 'them' ? (
        <>
          {fresh && prev !== null && !theirs ? <p className="pr-just"><span>你</span><Ja p={lines[prev]} kana={learn.prefs.kana} /></p> : null}
          <Wave on={!loading} />
          <h1 className="h2">{loading ? '录音加载中…' : forYou ? '这句替你应了' : `${speaker}在说`}</h1>
          {forYou ? <p className="pr-just"><span>你</span><Ja p={lines[now!]} kana={learn.prefs.kana} /></p> : <>{theirBtn}{theirWords}</>}
        </>
      ) : null}

      {phase === 'stuck' && turn ? (
        <>
          <Broken text="对方这句没放出来。再试一次，或者看文字接着说" retry={() => void enter(t)} />
          <div className="pr-theirs">{turn.them.map((i) => <Words key={i} p={lines[i]} kana={learn.prefs.kana} zh />)}</div>
        </>
      ) : null}

      {phase === 'me' && me !== null ? (
        <>
          <h1 className="h2">轮到你说</h1>
          {fresh || hint ? <p className="cue"><span>用日语说</span><Zh>{lines[me].zh}</Zh></p> : <Btn kind="text" onClick={() => { setHint(true); peek(); }}><Languages size={18} />看中文</Btn>}
          <div className="acts">
            {others.length ? <Btn kind="text" onClick={() => void rehear()}>{talking ? <Volume2 size={18} /> : <RotateCcw size={18} />}{talking ? '正在放…' : '再听对方说的'}<Kbd>空格</Kbd></Btn> : null}
            {theirBtn}
          </div>
          {theirWords}
          {rec.supported ? (
            <div className="rec">
              {rec.state === 'recording'
                ? <Btn small className="on" onClick={() => rec.stop()}><Square size={16} fill="currentColor" />停，录了 {Math.floor(rec.seconds)} 秒</Btn>
                : <Btn small onClick={() => { halt(); rec.start(); }} disabled={rec.state === 'asking'}><Mic size={18} />{rec.state === 'asking' ? '等你允许用麦克风' : rec.state === 'ready' || rec.state === 'playing' ? '重录' : '录下来听听'}</Btn>}
              {rec.state === 'ready' || rec.state === 'playing' ? <Btn small kind="text" onClick={() => rec.play()}><Play size={18} />{rec.state === 'playing' ? '正在放…' : '听自己的'}</Btn> : null}
              {rec.error ? <p className="muted tiny" role="alert">{rec.error}</p> : null}
            </div>
          ) : null}
        </>
      ) : null}

      {phase === 'check' && me !== null ? (
        <>
          <h1 className="h3 muted">示范</h1>
          <div className="pr-model"><Words p={lines[me]} kana={learn.prefs.kana} zh /></div>
          <div className="acts">
            <span className="again"><IconBtn label="再听示范" className={cx(playing === `demo-${me}` && 'on')} onClick={() => void demo(me)}><Volume2 size={24} /></IconBtn><Kbd>空格</Kbd></span>
            {rec.state === 'ready' || rec.state === 'playing' ? <Btn small onClick={() => { halt(); rec.play(); }}><Play size={18} />{rec.state === 'playing' ? '正在放…' : '听自己的'}</Btn> : null}
          </div>
          {demoBad ? <p className="muted small" role="alert">示范没放出来，先看文字</p> : null}
          {gave ? <p className="pr-hint">跟着说一遍</p> : fresh ? null : <p className="pr-hint">意思对就算说得出，不用一字不差</p>}
        </>
      ) : null}

      </div>
      </section>}

      {done.length && phase !== 'end' ? (
        <div className="pr-past">
          <button type="button" className="fold" aria-expanded={past} onClick={() => setPast(!past)}>前面 {done.length} 句<ChevronDown size={18} /></button>
          {past ? <ol className="in-view" ref={list}>{done.map((i) => (
            <li key={i}><span className="who">{who(lines[i])}</span><Ja p={lines[i]} kana={learn.prefs.kana} />{marks[i] !== undefined ? mark(i) : null}</li>
          ))}</ol> : null}
        </div>
      ) : null}

      {phase === 'end' ? (
        <section className="stack in-view">
          <h1 className="h2">{saidTitle(mine, bad.length)}</h1>
          <ol className="card pr-mine">{lines.map((l, i) => (marks[i] !== undefined ? (
            <li key={i}>{mark(i)}<Words p={l} kana={learn.prefs.kana} zh />
              <IconBtn label={`听示范：${l.ja}`} className={cx(playing === `demo-${i}` && 'on')} onClick={() => void demo(i)}><Volume2 size={20} /></IconBtn></li>
          ) : null))}</ol>
          <p className="pr-hint">{speakAgain(fresh, spoke, before?.step, said.filter((i) => looked.includes(i)).length)}</p>
          {fresh && !bad.length ? <p className="pr-hint">没说好的，点左边改</p> : null}
        </section>
      ) : null}
    </Task>
  );
}
