/** 听一段：先看场合，再听，再选听懂了多少。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Pause, PenLine, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import type { Feel, Pending, Step, StepResult, Unit } from '../types';
import type { StepProps } from './props';
import { BLOCKED, useClipPlayer } from '../audio';
import { Btn, LevelTag, Task, who, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Bars, Broken, Clauses, Kbd, Main, MissedLines, Script, SpeedBtn, useLeave, Wave, Where, Why, cx } from './practice';
import { alike } from './options';
import { shownFor, wonText } from './practice-rules';
import './ListenStep.css';

type S = Extract<Step, { kind: 'listen' }>; type R = Extract<StepResult, { kind: 'listen' }>;
export type { Unit };

export type After = 'speak' | 'slow' | 'listen' | 'other';
export interface ListenExtra {
  /** 按这个结果往下走，会是什么：马上开口、这一段放慢再听、再听一段、别的 */
  after?: (r: R) => After;
  /** 录音放不出来时跳过，不记成绩 */
  onSkip?: () => void;
  /** 单独听时顶栏写的名字。不给就等选完再写标题，免得先看到答案 */
  title?: string;
  /** 页面重新打开前已经选好的，接着用 */
  picked?: Pending;
  /** 选了、改了都告诉外面一声，先存下来 */
  onPick?: (x: Pending) => void;
  /** 单独练：上一段、下一段、换我来说 */
  nav?: { prev?: () => void; next?: () => void; speak?: () => void; leave: () => void };
  /** 场合刚才已经看过了（同一段放慢再听），进来直接放 */
  auto?: boolean;
  /** 从搜索点一句进来：直接打开原文，标出这一句，点播放就从这句放 */
  from?: number;
}

const FEELS: { v: Feel; name: string }[] = [{ v: 0, name: '没听懂' }, { v: 1, name: '大概懂' }, { v: 2, name: '全懂了' }];

export default function ListenStep({ step, unit, learn, progress, onDone, onClose, free, after, onSkip, title, picked, onPick, nav, auto, from }: StepProps<S, R> & ListenExtra) {
  const clip = unit.clips.find((c) => c.id === step.clip) ?? null;
  const p = useClipPlayer(clip, { speed: learn.prefs.speed, noise: learn.prefs.noise, slow: step.slow });
  const live = useRef(p); live.current = p;
  const [feel, setFeel] = useState<Feel | null>(picked?.feel ?? null);
  const [open, setOpen] = useState(from !== undefined);
  /** 点了左下角选好的那个，三个选项再摆出来 */
  const [again, setAgain] = useState(false);
  const [aided, setAided] = useState(picked?.aided ?? from !== undefined);
  const [answer, setAnswer] = useState(false);
  const [furthest, setFurthest] = useState(0);
  /** 听之前的记录：以前听懂没有、哪几句没听清（选完以后刚标的不算） */
  const [before] = useState(() => ({ state: learn.clips[step.clip], missed: learn.saved.filter((s) => s.clip === step.clip && s.why === 'missed' && s.at < (picked?.at ?? Infinity)).map((s) => s.line).filter((i) => clip?.lines[i]).sort((a, b) => a - b) }));
  const sent = useRef(false);
  const pickedAt = useRef(0), pressedAt = useRef(0);
  /** 从头到尾放完过一遍：以后再打开原文，不算看着听。jumped：中间跳过几句，那一遍不算放完 */
  const whole = useRef(false), jumped = useRef(from !== undefined);
  /** 听完整段、还没选的时候，打开原文对过 */
  const checked = useRef(false);
  /** 第一次选的时间 */
  const firstAt = useRef(picked?.at ?? 0);
  /** 什么时候开始看到原文的。重新打开之前就摊开着的，算早就看过了 */
  const textAt = useRef(picked && shownFor({ feel: picked.feel, todo: !!clip?.todo, answer: false, open: false }).text ? 1 : 0);
  /** 选之前往回放过；once：选的时候只听了一遍 */
  const replayed = useRef(false), once = useRef(!picked);
  const back = (f: () => void) => () => { replayed.current = true; f(); };
  const forward = () => { jumped.current = true; p.forward(); };
  /** 是自己放起来的，不是点出来的 */
  const selfAt = useRef(false);
  /** 马上要自己放了：按钮先画成正在放的样子 */
  const [soon, setSoon] = useState(!!auto && !picked && navigator.userActivation?.hasBeenActive !== false);
  const big = useRef<HTMLButtonElement>(null);
  /** 「你该怎么做」的答案出来以后，要看得到 */
  const reply = useRef<HTMLElement>(null);
  useEffect(() => { if (answer) reply.current?.scrollIntoView({ block: 'nearest' }); }, [answer]);
  const result = (f: Feel): R => ({ kind: 'listen', clip: step.clip, feel: f, aided, ...(step.slow ? { slow: true } : {}) });

  const send = () => { if (sent.current || feel === null) return; sent.current = true; onDone(result(feel)); };
  // 从哪里离开（包括按返回键），都把选好的结果记下来
  useLeave(send);
  useEffect(() => {
    if (navigator.userActivation?.hasBeenActive) big.current?.focus({ preventScroll: true });
    if (!soon) return;
    // 等画面换好再出声。刚出声时点下来的，多半是想点播放，不当成暂停
    const t = setTimeout(() => { setSoon(false); if (!live.current.touched) { selfAt.current = true; pressedAt.current = performance.now() + 400; live.current.toggle(); } }, 500);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (feel !== null && !sent.current) onPick?.({ clip: step.clip, feel, aided, at: firstAt.current }); }, [feel, aided]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (p.touched) setFurthest((f) => Math.max(f, p.line)); }, [p.line, p.touched]);
  useEffect(() => { if (!p.ended) return; setFurthest(clip?.lines.length ?? 0); if (!jumped.current) whole.current = true; }, [p.ended]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = useMemo<After>(() => {
    if (feel === null) return 'listen';
    if (nav) return nav.speak && feel === 2 ? 'speak' : 'listen';
    return after?.(result(feel)) ?? 'listen';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feel, aided]);

  const ready = p.touched || !!p.error || feel !== null;
  const choosing = ready && (feel === null || again);
  useKeys({
    ' ': clip && (() => press()), Enter: !!clip && !p.touched && !soon && feel === null && (() => press()), ArrowLeft: p.touched && back(p.back), ArrowRight: p.touched && forward,
    ...(ready ? { 1: () => pick(0), 2: () => pick(1), 3: () => pick(2) } : null),
  });

  if (!clip) {
    return (
      <Task title={unit.name} onClose={onClose} closeIcon={free ? 'back' : 'x'} foot={<Btn kind="primary" wide onClick={nav?.leave ?? onSkip ?? onClose}>{nav ? '回到这一节' : '跳过'}</Btn>}>
        <p>这一段没有了，可能换过内容</p>
      </Task>
    );
  }

  /** 刚选完的一瞬间，主按钮正好出现在手指下面，这时候的点击不算 */
  const early = () => performance.now() - pickedAt.current < 400;
  const go = (f?: () => void) => () => { if (early()) return; p.pause(); send(); f?.(); };
  const pick = (f: Feel) => {
    setAgain(false);
    if (f === feel) return;
    // 看了几秒原文再改成「全懂了」，就不算自己听懂的；点错了马上改，不受影响
    if (feel !== null && feel < 2 && f > feel && textAt.current && Date.now() - textAt.current > 6000) setAided(true);
    if (!f || (f === 1 && !clip.todo)) textAt.current ||= Date.now();
    pickedAt.current = performance.now(); once.current = !replayed.current;
    firstAt.current ||= Date.now();
    setFeel(f);
    if (feel === null || f === 2) setOpen(false);
  };
  const toggleText = () => {
    // 整段放完过一遍才打开的，是在核对，不算看着听
    if (!open && feel === null) { if (whole.current) checked.current = true; else setAided(true); }
    setOpen(!open);
  };

  const compare = () => { setAnswer(true); textAt.current ||= Date.now(); };
  const skip = () => { sent.current = true; onSkip?.(); };

  // 标题和「新在哪」常常就是答案，选完再给看。只听类还要先问该怎么做，对照以后才算
  const { told, text, missed } = shownFor({ feel, todo: !!clip.todo, answer, open });
  const old = before.missed;
  /** 只听类：选完先问该怎么做，还没看答案 */
  const asking = !!feel && !!clip.todo && !answer;
  /** 放不出来。自己放起来时被浏览器拦下的不算 */
  const broken = p.error && !(selfAt.current && p.error === BLOCKED) ? p.error : null;
  /** 下面有原文、句子或「再试一次」要看：场合收成一行，不用大卡片 */
  const compact = !!text || !!broken || (missed === 'list' && old.length > 0);
  const won = feel === 2 && !aided && !step.slow ? wonText(before.state, Date.now(), checked.current ? 'read' : once.current ? 'once' : 'again') : null;
  const now = p.playing || (p.touched && !p.ended) ? p.line : p.touched ? null : from ?? null;
  const l = clip.lines[p.line];
  const on = p.playing || soon;
  const bigLabel = on ? '暂停' : p.ended ? '再听一遍' : p.touched ? '接着放' : '播放';
  /** 刚点了播放又连着点到第二下，不当成暂停 */
  const press = () => {
    const t = performance.now(); selfAt.current = false;
    if (p.playing && t - pressedAt.current < 350) return;
    pressedAt.current = t; setSoon(false);
    if (!p.playing && p.ended) { jumped.current = false; back(p.restart)(); } else if (!p.touched && from !== undefined) p.playFrom(from); else p.toggle();
  };
  const Icon = on ? Pause : p.ended ? RotateCcw : Play;
  const textBtn = <Btn kind="text" onClick={toggleText} aria-expanded={open}><FileText size={18} />{open ? '收起原文' : '看原文'}</Btn>;
  /** 现在是什么情况。选完、能说了，就换成标题；顶栏已经写着标题的不再写一遍 */
  const state = told ? (title === clip.title ? null : clip.title) : broken ? null : p.loading ? '录音加载中…' : p.playing ? `${who(l)} · 第 ${p.line + 1} 句` : asking ? '听完，你该怎么做？'
    : p.ended ? '听懂了多少？' : p.touched ? `停在第 ${p.line + 1} 句` : from !== undefined ? null : `${step.slow ? '这次慢一点' : '先听一遍'} · ${clip.lines.length} 句`;
  const point = told && feel !== 2 && clip.point && !alike(clip.title, clip.point) ? clip.point : null;
  const plan = feel === 2 && next === 'speak' ? '只放对方的话，你那几句自己说' : null;
  const first = !told && !asking && p.ended && Object.keys(learn.clips).length < 6 ? '有一句没听清，就选「大概懂」' : null;
  /** 为什么是这一段，只在听之前有用 */
  const why = feel === null ? step.why : '';
  /** 主按钮去哪 */
  const [label, to] = nav
    ? (next === 'speak' ? ['换我来说', nav.speak] : nav.next ? ['下一段', nav.next] : ['回到这一节', nav.leave])
    : [next === 'speak' ? '换我来说' : next === 'slow' ? '放慢再听一遍' : next === 'listen' ? '下一段' : '继续', undefined];
  const slot = choosing ? (
    <div className="trio pr-feels" role="group" aria-label="听懂了多少">
      {FEELS.map((f) => <button key={f.v} type="button" aria-pressed={feel === f.v} data-feel={f.v} onClick={() => pick(f.v)}>{f.name}<Kbd>{f.v + 1}</Kbd></button>)}
    </div>
  ) : feel !== null ? (
    <div className="pair pr-wide">
      <Btn className="pr-change" aria-label={`选了${FEELS[feel].name}，点一下改`} onClick={() => setAgain(true)}><PenLine size={16} />{FEELS[feel].name}</Btn>
      <Main at={feel} data-main onClick={go(to)}>{label}</Main>
    </div>
  ) : <p className="pr-wait">听完再选懂了多少</p>;
  const foot = (
    <div className="pr-dock">
      <Bars lines={clip.lines} now={now} played={p.ended ? clip.lines.length : furthest} onPick={p.touched ? (i) => { if (i <= furthest) replayed.current = true; if (!i) jumped.current = false; else if (i > furthest) jumped.current = true; p.playFrom(i); } : undefined} />
      <div className="pr-keys">
        <button type="button" className="pr-key" disabled={!p.touched} onClick={back(p.back)}><SkipBack size={24} fill="currentColor" /><span>退一句</span><Kbd>←</Kbd></button>
        <span className="pr-play"><button type="button" ref={big} data-main className={cx('pr-big', on && 'on', feel !== null && !on && 'soft')} aria-label={bigLabel} onClick={press}><Icon fill={p.ended && !on ? 'none' : 'currentColor'} /></button><Kbd>空格</Kbd></span>
        <button type="button" className="pr-key" disabled={!p.touched || p.ended || p.line === clip.lines.length - 1} onClick={forward}><SkipForward size={24} fill="currentColor" /><span>下一句</span><Kbd>→</Kbd></button>
      </div>
      <div className="pr-slot">{slot}</div>
    </div>
  );

  /** 这一格做完了多少：听完要接着说的，说占后一半 */
  const part = feel === null || next === 'slow' ? 0 : next === 'speak' ? 0.4 : 1;

  return (
    <Task title={unit.name} sub={progress?.label ?? title} along={progress && { ...progress, part }} onClose={onClose} closeIcon={free ? 'back' : 'x'} right={<SpeedBtn speed={learn.prefs.speed} />} foot={foot}>
      {nav ? (
        <div className="pr-nav"><Btn kind="text" disabled={!nav.prev} onClick={nav.prev && go(nav.prev)}><ChevronLeft size={18} />上一段</Btn><LevelTag lv={clip.lv} /><Btn kind="text" disabled={!nav.next} onClick={nav.next && go(nav.next)}>下一段<ChevronRight size={18} /></Btn></div>
      ) : <Why text={why} lv={clip.lv} keep={!compact} />}
      {compact ? (
        <section className="pr-head" aria-label="播放">
          <Where clip={clip} lv={nav || why ? undefined : clip.lv} small />
          {state || feel === null || feel === 2 ? <div>{state ? <h1 className="h3" aria-live="off">{state}</h1> : null}{feel === 0 || feel === 1 ? null : textBtn}</div> : null}
          {point ? <p className="muted small">{point}</p> : null}
        </section>
      ) : (
        <section className="card pr-stage" aria-label="播放">
          <p className={cx('scene', clip.scene.length > 44 && 'long')}><Clauses seg={clip.seg ?? clip.scene} /></p>
          <div className="now">
            {state ? <h1 className="h3" aria-live="off">{p.playing && !p.loading && !told ? <Wave /> : null}{state}</h1> : null}
            {won ? <p className="won">{won}</p> : plan ?? first ? <p className="small">{plan ?? first}</p> : null}
          </div>
          {asking ? <Btn kind="soft" small onClick={compare}>想好了，看答案</Btn> : feel === 1 ? null : textBtn}
        </section>
      )}

      {broken ? (
        <Broken text={broken} retry={() => (p.touched ? p.playFrom(p.line) : p.toggle())}>
          {onSkip ? <Btn small kind="text" onClick={skip}>跳过这段</Btn> : null}
        </Broken>
      ) : null}

      {compact && won ? <p className="pr-note in-view">{won}</p> : null}
      {feel && clip.todo && answer ? (
        <section className="pr-note pr-ask in-view" aria-live="polite" ref={reply}><h2 className="h3">你该怎么做</h2><p><Zh>{clip.todo}</Zh></p></section>
      ) : null}
      {compact && plan ? <p className="pr-hint in-view">{plan}</p> : null}
      {feel === 0 && clip.note ? <p className="pr-note in-view"><Zh>{clip.note}</Zh></p> : null}

      {missed === 'list' && old.length ? (
        <section className="stack in-view" style={{ gap: 8 }}>
          <h2 className="h3">上次没听清的 {old.length} 句</h2>
          <p className="pr-hint">这次听清了，就点右边划掉</p>
          <MissedLines clip={clip.id} lines={clip.lines} learn={learn} missed={old} now={p.playing ? p.line : null} onPlay={p.playLine} />
        </section>
      ) : null}
      {feel === null && open && aided && !nav ? <p className="pr-hint in-view">看着听也行，下一段先不变难</p> : null}
      {text ? <Script key={feel === 0 ? 'lost' : 'check'} clip={clip.id} lines={clip.lines} learn={learn} {...text} missed={missed === 'mark' ? old : []} now={p.playing ? p.line : null} onPlay={p.playLine} from={p.touched ? undefined : from} /> : null}
    </Task>
  );
}
