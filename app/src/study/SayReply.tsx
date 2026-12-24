/** 接对方的话：放对方说的，轮到你就停下来。不管说得好不好 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Languages, Mic, Square, Volume2 } from 'lucide-react';
import { BLOCKED, playOne, preload, stopAll, useLoading, usePlaying, whyFailed } from '../audio';
import { common, retell } from '../copy';
import { said as wroteSaid, turnsOf, type Turn } from '../engine';
import { cx, Kbd, Main, Wave, Where } from '../steps/practice';
import { keep, update } from '../store';
import { Btn, IconBtn, Ja, Task, who, Words, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { sceneAt } from './SayKeys';
import { Done, DoneFoot, KeepLine, long, mayPlay, micLabel, MicNote, Mine, rateFor, Step, Switch, Tool, useMem, useTake, type WayProps } from './SayParts';
import type { Frame } from '../pages/Say';

const wait = (ms: number) => new Promise<void>((f) => { setTimeout(f, ms); });
/** ready 浏览器没让自己放，等他点；them 对方在说；me 轮到你；end 说完了 */
type Phase = 'ready' | 'them' | 'me' | 'end';
/** 从第 i 句开始，是第几轮 */
const turnAt = (turns: Turn[], i: number) => { const k = turns.findIndex((t) => t.me !== null && t.me >= i); return k < 0 ? 0 : k; };

export default function SayReply({ clip, prefs, start, onAt, onEnd, again, out, frame }: WayProps & { frame: Frame }) {
  const { lines } = clip, turns = useMemo(() => turnsOf(lines), [lines]), mine = useMemo(() => turns.flatMap((t) => (t.me === null ? [] : [t.me])), [turns]);
  const [k, setK] = useState(() => turnAt(turns, start)), [phase, setPhase] = useState<Phase>('ready'), [now, setNow] = useState<number | null>(null);
  const [bare, setBare] = useMem('bare');
  const [zh, setZh] = useState(false), [ja, setJa] = useState(false), [theirs, setTheirs] = useState(false), [stuck, setStuck] = useState(false), [bad, setBad] = useState(false);
  const [done, setDone] = useState<number[]>([]);
  const run = useRef(0), meAt = useRef(0), wrote = useRef(false), playing = usePlaying(), loading = useLoading();
  const turn = turns[k], me = turn?.me ?? null, others = (turn?.them ?? []).filter((i) => !lines[i].isMe);

  const play = (i: number, key: string) => playOne(lines[i].recording, { key, rate: rateFor(clip, i, prefs.speed) });
  const model = () => { if (me === null) return Promise.resolve(false); run.current++; setBad(false); setJa(true); return play(me, 'model').then((ok) => { if (!ok && whyFailed()) setBad(true); return ok; }); };
  const take = useTake(model);

  /** 进第 n 轮：先放对方的，再轮到你 */
  const enter = async (n: number, auto = false) => {
    const my = ++run.current, t = turns[n];
    take.drop(); stopAll();
    setK(n); setZh(false); setJa(false); setTheirs(false); setStuck(false); setBad(false);
    if (!t) { finish(); return; }
    onAt(t.me ?? t.them[0]);
    if (t.them.length) {
      setPhase('them');
      for (const i of t.them) {
        setNow(i);
        const ok = await play(i, `t:${i}`);
        if (run.current !== my) return;
        if (!ok) {
          if (auto && whyFailed() === BLOCKED) { setPhase('ready'); return; }
          setStuck(true); setTheirs(true); break;
        }
        await wait(lines[i].isMe ? 500 : 200);
        if (run.current !== my) return;
      }
    }
    mineNow(t);
  };
  const mineNow = (t: Turn) => { setNow(null); if (t.me === null) finish(); else { meAt.current = performance.now(); setPhase('me'); } };
  const finish = () => { setPhase('end'); onEnd(); };
  /** 再听一遍对方刚说的 */
  const rehear = async () => { const my = ++run.current; if (take.going) take.rec.stop(); for (const i of others) { const ok = await play(i, `t:${i}`); if (!ok || run.current !== my) return; } };
  /** 对方还没说完就开口。跟「下一句」在同一个位置，连点的第二下不算 */
  const at = useRef(0);
  const cut = () => { if (performance.now() - at.current < 500) return; run.current++; stopAll(); if (turn) mineNow(turn); };
  const next = () => {
    if (me === null || performance.now() - meAt.current < 300) return;
    const xs = done.includes(me) ? done : [...done, me].sort((a, b) => a - b);
    setDone(xs); at.current = performance.now();
    // 说过一大半就算复述过这一段：从中间开始的、没说到最后的，也算
    if (!wrote.current && xs.length * 2 > mine.length) { wrote.current = true; update((l) => wroteSaid(l, clip.id, Date.now())); keep(); }
    void enter(k + 1);
  };
  useEffect(() => { preload(lines.map((l) => l.recording)); if (mayPlay()) void enter(k, true); return () => { run.current++; stopAll(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const press = () => { run.current++; take.press(); };
  useKeys(phase === 'end' ? {} : { ' ': phase === 'ready' ? () => void enter(k) : phase === 'me' ? (ja ? () => void model() : () => void rehear()) : null, r: phase === 'me' && press, m: phase === 'me' && (() => void model()), ArrowRight: phase === 'me' && next, ArrowLeft: () => { const p = mine[mine.indexOf(me ?? mine[0]) - 1]; if (p !== undefined) void enter(turnAt(turns, p)); } });

  if (phase === 'end') return <Task {...frame} foot={<DoneFoot again={again} out={out} />}>{frame.tabs}<Done clip={clip} said={done} prefs={prefs} /></Task>;
  const l = me === null ? null : lines[me], talking = now === null ? null : lines[now], forYou = !!talking?.isMe, last = !turns.slice(k + 1).length;
  const names = [...new Set(others.map((i) => who(lines[i])))].join('、');
  return (
    <Task {...frame} foot={
      phase === 'ready' ? <Main at="ready" className="wide" onClick={() => void enter(k)}>{common.play}</Main>
        : phase === 'them' ? <div className="pair sy-foot"><span /><Main at={`t${k}`} kind="soft" onClick={cut}>{retell.reply.cut}</Main></div>
        : <div className="pair sy-foot"><Btn onClick={() => { if (take.going) take.rec.stop(); void model(); }}><Volume2 size={20} />{retell.reply.model}<Kbd>M</Kbd></Btn><Main at={`m${k}`} onClick={next}>{last ? retell.tell.stop : retell.reply.next}</Main></div>
    }>
      {frame.tabs}
      <Where small clip={sceneAt(clip, now ?? turn?.them[0] ?? me ?? 0)} />
      <Step clip={clip} at={mine} now={me ?? mine.at(-1)!} zh onGo={(i) => void enter(turnAt(turns, i))}><Switch on={!bare} label={common.zh} onClick={() => setBare(!bare)} /></Step>
      <section className={cx('card sy-card', phase === 'me' && 'sy-me')}>
        {others.length ? (
          <div className="sy-they">
            <IconBtn className={cx('sy-horn', playing?.startsWith('t:') && !forYou && 'on')} label={retell.reply.again} onClick={() => void (phase === 'me' ? rehear() : enter(k))}><Volume2 size={20} /></IconBtn>
            <div><span className="sy-who">{names}</span>{theirs ? others.map((i) => <Words key={i} p={lines[i]} kana={prefs.kana} zh />) : null}</div>
            {theirs ? null : <Btn kind="text" onClick={() => setTheirs(true)}><Eye size={18} />{retell.reply.theirText}</Btn>}
          </div>
        ) : null}
        <div className="sy-mid in-view" key={`${phase}${k}`} aria-live="polite">
          {phase === 'them' && talking ? <>
            <Wave on={!loading} /><h1 className="h2">{loading ? common.sound.loading : forYou ? retell.reply.skipped : retell.reply.talking(who(talking))}</h1>
            {forYou ? <p className="sy-zh"><Ja p={talking} kana={prefs.kana} /></p> : null}
          </> : null}
          {phase === 'me' && l ? <>
            {stuck ? <p className="sy-note" role="alert">{retell.reply.stuck}</p> : null}
            <h1 className="sy-turn">{retell.reply.yourTurn}</h1>
            {/* 不给中文，就不知道该说哪件事，只能干等：默认给。想难一点的，右上角关掉 */}
            {!bare || zh || ja ? <p className={cx('sy-cue', ja && 'sy-small')}><Zh>{l.zh}</Zh></p> : <Btn kind="text" onClick={() => setZh(true)}><Languages size={18} />{retell.reply.zh}</Btn>}
            {ja ? <p className={cx('sy-ja in-view', (theirs || long(l.ja)) && 'sy-long')}><Ja p={l} kana={prefs.kana} /></p> : null}
            {bad ? <p className="sy-note" role="alert">{retell.reply.modelFailed}</p> : null}
          </> : null}
        </div>
        {phase === 'me' && me !== null ? <>
          <MicNote t={take} />
          <div className="sy-tools">
            {ja ? <KeepLine clip={clip} i={me} /> : <Tool icon={Eye} label={retell.reply.ja} onClick={() => setJa(true)} />}
            {take.rec.supported ? <Tool icon={take.going ? Square : Mic} label={micLabel(take)} hot={take.going} disabled={take.rec.state === 'asking'} onClick={press} /> : null}
            {take.has ? <Mine t={take} /> : null}
          </div>
        </> : null}
      </section>
    </Task>
  );
}
