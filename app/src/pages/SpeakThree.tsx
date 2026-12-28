/**
 * 连说三句 /speak/three：选一个话题 → 三个中文提示，自己连着说三句 → 听示范，把里头的词换成自己的 → 再说一遍，或者完成。
 * 有反问的话题（topic.back），示范里三句后面多一句，把话递回给对方；听过了，再说一遍的时候才多一条提示。头一遍只说三句。
 * 卡在哪一句，点那一句的灯泡，只看那一句，别的还是自己说。能录下来跟示范对着听，不录也走得完。不听他说了什么，也不判。
 * 不方便出声的，在心里说：不出录音，也不算说过。
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Lightbulb, Volume2, VolumeX } from 'lucide-react';
import { useRecorder } from '../audio';
import { getTopics, type Saying, type Topic } from '../course';
import { common, practice, review, speak, talk } from '../copy';
import { dayNo } from '../engine/day';
import { deck } from '../play/deck';
import { saidTopic } from '../review/words';
import { back, go, up, usePath } from '../router';
import { PaceBtn } from '../steps/Bits';
import { useEar } from '../steps/ear';
import { cx } from '../steps/practice';
import { useLearn } from '../store';
import { getBase, updateBase, useBase } from '../store/base';
import { Btn, Failed, IconBtn, Ja, Loading, Pix, Task, Zh } from '../ui';
import { Settle } from '../ui/settle';
import { Missing } from './ca-kit';
import { cutAt, dayOf, saidAs, topicsFor, type Picks } from './SpeakKit';
import { setQuiet, useQuiet } from './SpeakQuiet';
import Compare from './SpeakRecord';

const words = speak.three, HOME = '/speak/three';
/** 连着说三句的工夫（秒）。满了也不催，「听听怎么说」亮起来等着 */
const SECS = 15;
/**
 * 写「今天说过」要有一点凭据：录过音，或者在提示那一屏待够了这么久（毫秒），够把三句说完。
 * 「完成」只是离开，不像前两级的「说出来了」是他自己说的；一进来就听示范、点完成的，写「说过」是假话，这个话题也会白白排到后面去。
 */
const ENOUGH = 8000;
/** 多一句反问，多留这么久（秒） */
const MORE = 5;
/** 几句示范连着放，中间空一下（毫秒） */
const GAP = 350;

export default function Three() {
  const id = new URLSearchParams(usePath().split('?')[1] ?? '').get('t'), [xs, setXs] = useState<Topic[] | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0), close = () => (id ? up(HOME) : back('/speak'));
  useEffect(() => { let on = true; getTopics().then((ys) => { if (on) setXs(ys); }, () => { if (on) setBad(true); }); return () => { on = false; }; }, [n]);
  if (!xs) return <Task title={speak.levels.three.name} closeIcon="back" onClose={close}>{bad ? <Failed text={navigator.onLine ? undefined : speak.off} retry={() => { setBad(false); setN(n + 1); }} /> : <Loading />}</Task>;
  if (!id) return <Pick xs={xs} close={close} />;
  const t = xs.find((x) => x.id === id); return t ? <Talk key={id} t={t} close={close} /> : <Missing what={speak.none} to={HOME} label={words.pick} />;
}

/** 选一个话题。没说过的在前 */
function Pick({ xs, close }: { xs: Topic[]; close(): void }) {
  const { topics } = useBase(), [list] = useState(() => topicsFor(getBase(), xs)), today = dayNo(Date.now());
  return (
    <Task title={speak.levels.three.name} closeIcon="back" onClose={close}>
      <h1 className="bt-h1">{words.pick}</h1>
      <div className="box">{list.map((t) => <button key={t.id} type="button" className="li" onClick={() => go(`${HOME}?t=${t.id}`)}><b className="grow"><Zh>{t.title}</Zh></b>{topics[t.id] === undefined ? null : <span className="n">{words.said(dayOf(topics[t.id], today))}</span>}<ChevronRight size={20} aria-hidden="true" /></button>)}</div>
    </Task>
  );
}

function Talk({ t, close }: { t: Topic; close(): void }) {
  const ear = useEar(), rec = useRecorder(), quiet = useQuiet(), [show, setShow] = useState(false), [round, setRound] = useState(0), [due, setDue] = useState(false), [picks, setPicks] = useState<Picks>({}), [tips, setTips] = useState<ReadonlySet<number>>(new Set()), [open, setOpen] = useState<number | null>(null), [all, setAll] = useState(false);
  const mine = useMemo(() => [...saidAs(t, picks), ...(t.back ? [t.back] : [])], [t, picks]), n = t.model.length, asks = round && t.back ? [...t.asks, words.back.ask] : t.asks, secs = SECS + (asks.length > n ? MORE : 0), turn = useRef(0), top = useRef<HTMLDivElement>(null), last = useRef(rec.state);
  useEffect(() => { deck.pause(); return () => { turn.current++; ear.stop(); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (show || due) return; const x = setTimeout(() => setDue(true), secs * 1000); return () => clearTimeout(x); }, [show, due, round]);
  const said = () => updateBase((b) => saidTopic(b, t.id, Date.now()));
  /** 提示从几点摆在他面前；这几遍里，有没有一遍够他说完三句 */
  const since = useRef(0), spoke = useRef(false);
  useEffect(() => { since.current = Date.now(); }, [round, quiet]);
  const model = () => { if (!quiet && Date.now() - since.current >= ENOUGH) spoke.current = true; rec.stop(); setShow(true); void playAll(); };
  // 录好了，就是说过了：不用等那几秒
  useEffect(() => { if (last.current === 'recording' && rec.state === 'ready') { setDue(true); said(); } last.current = rec.state; }, [rec.state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { top.current?.closest('.taskbody')?.scrollTo({ top: 0 }); }, [show, round]);
  /** 只放一句 */
  const play = (i: number, p = mine[i]) => { turn.current++; setAll(false); if (ear.can(p)) void ear.play(`m${i}`, p); };
  /** 连着放，有反问的放到反问。中间点了别的，就停 */
  const playAll = async (): Promise<boolean> => {
    const me = ++turn.current; setAll(true); let ok = true;
    for (let i = 0; ok && i < mine.length; i++) { if (!ear.can(mine[i])) continue; ok = await ear.play(`m${i}`, mine[i]); if (ok) await new Promise((r) => setTimeout(r, GAP)); ok &&= me === turn.current; }
    if (me === turn.current) setAll(false); return ok;
  };
  const tip = (i: number) => { setTips(new Set(tips).add(i)); play(i); };
  const again = () => { turn.current++; ear.stop(); setAll(false); setShow(false); setDue(false); setTips(new Set()); setOpen(null); setRound(round + 1); };
  const swap = (i: number, k: number | null) => { const { [i]: _, ...rest } = picks, next = k === null ? rest : { ...rest, [i]: k }; setPicks(next); play(i, saidAs(t, next)[i]); };
  const silent = mine.some((p) => !ear.can(p)), line = (p: Saying, i: number) => <Line key={i} t={t} i={i} p={p} pick={picks[i] ?? null} on={ear.on(`m${i}`)} can={ear.can(p)} open={open === i} onOpen={() => setOpen(open === i ? null : i)} onPick={(k) => swap(i, k)} onPlay={() => play(i)} />;
  return (
    <Task title={speak.levels.three.name} closeIcon="back" onClose={close} right={<PaceBtn />} foot={<Settle on={`${show}/${round}`}>{show
      ? <div className="pair"><Btn onClick={again}>{words.again}</Btn><Btn kind="primary" data-main onClick={() => { if (spoke.current) said(); close(); }}>{words.done}</Btn></div>
      : <Btn wide kind={due ? 'primary' : 'secondary'} data-main={due || undefined} onClick={model}>{practice.model}</Btn>}</Settle>}>
      <div className="wk say sk" ref={top}>
        <h1 className="bt-h1"><Zh>{t.title}</Zh></h1>
        {show ? (
          <section className="sk-model"><h2 className="sk-h">{words.sample}</h2>{t.swaps.some((s) => cutAt(t.model[s.at], s.from)) ? <p className="sk-swap"><Zh>{words.swap}</Zh></p> : null}<div className="box">{mine.slice(0, n).map(line)}</div>
            {t.back ? <><h2 className="sk-h">{words.back.sample}</h2><div className="box">{line(t.back, n)}</div></> : null}
            {silent ? <small className="sk-by">{common.sound.none}</small> : null}</section>
        ) : (
          <div className={cx('wk-turn sk-asks', due && 'due')}>
            <i key={round} className="push" style={{ '--ms': `${secs * 1000}ms` } as object} aria-hidden="true" />
            <header><Pix name="huahua-speak" size={54} /><p>{quiet ? <small>{review.think}</small> : null}<Zh>{words.ask}</Zh></p></header>
            <ol>{asks.map((q, i) => (
              <li key={i}>
                <div><b><Zh>{q}</Zh></b>{tips.has(i) && !ear.can(mine[i]) ? null : <IconBtn label={`${talk.hint}：${q}`} aria-pressed={tips.has(i)} onClick={() => tip(i)}>{tips.has(i) ? <Volume2 size={22} /> : <Lightbulb size={22} />}</IconBtn>}</div>
                {tips.has(i) ? <Tip p={mine[i]} on={ear.on(`m${i}`)} can={ear.can(mine[i])} /> : null}
              </li>
            ))}</ol>
            {[...tips].some((i) => !ear.can(mine[i])) ? <small className="sk-by">{common.sound.none}</small> : null}
          </div>
        )}
        {show ? null : <button type="button" className="wk-more" aria-pressed={quiet} onClick={() => { if (!quiet) rec.stop(); setQuiet(!quiet); }}>{quiet ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}{quiet ? review.loud : review.quiet}</button>}
        {rec.supported && !quiet ? <Compare rec={rec} model={show && !silent ? playAll : undefined} on={all} /> : null}
      </div>
    </Task>
  );
}
/** 只看这一句。没有录音的写清是手机念的；手机也念不了的，喇叭收掉 */
const Tip = ({ p, on, can }: { p: Saying; on: boolean; can: boolean }) => { const { kana } = useLearn().prefs; return <p className={cx('sk-tip', on && 'on')} ref={see}><Ja p={p} kana={kana} />{p.zh ? <span className="zh"><Zh>{p.zh}</Zh></span> : null}{can && !p.recording ? <small>{common.sound.phone}</small> : null}</p>; };

/** 刚点开的（灯泡的那句、能换的几个词），落在屏幕外面的卷过来 */
const see = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });
/** 示范的一句：点喇叭放，放不出来的不出喇叭（位置留着，三句对得齐）。能换的那个词点得开，底下列几个，点了就换进去、念一遍 */
function Line({ t, i, p, pick, on, can, open, onOpen, onPick, onPlay }: { t: Topic; i: number; p: Saying; pick: number | null; on: boolean; can: boolean; open: boolean; onOpen(): void; onPick(k: number | null): void; onPlay(): void }) {
  const { kana } = useLearn().prefs, s = t.swaps.find((x) => x.at === i), now = s && pick !== null ? s.to[pick] : null, cut = s && cutAt(t.model[i], s.from), bit = (ruby: string) => (ruby ? <Ja p={{ ja: ruby, ruby }} kana={kana} /> : null);
  return (
    <div className={cx('sk-line', on && 'on', open && 'open')}>
      {can ? <button type="button" className="wk-horn" aria-label={(on ? common.stopHear : common.hear)(p.ja)} onClick={onPlay}><Volume2 size={22} /></button> : <span className="wk-horn" aria-hidden="true" />}
      <div>
        <p className="sk-ja" lang="ja">{cut ? <>{bit(cut[0])}<button type="button" className="sk-word" aria-expanded={open} onClick={onOpen}>{bit(now ? now.ruby ?? now.ja : cut[1])}</button>{bit(cut[2])}</> : <Ja p={p} kana={kana} />}</p>
        {/* 换过词的，整句的中文对不上了，只写换进去的那个词 */}
        <p className="zh">{now ? <>{now.ja === now.zh ? null : <span lang="ja">{now.ja}</span>}<Zh>{now.zh}</Zh></> : <Zh>{p.zh}</Zh>}{can && !p.recording ? <small>{common.sound.phone}</small> : null}</p>
        {open && s && cut ? <div className="sk-own" ref={see} role="group" aria-label={words.own}><small>{words.own}</small><div>
          <button type="button" aria-pressed={pick === null} onClick={() => onPick(null)}>{bit(cut[1])}</button>
          {s.to.map((x, k) => <button key={k} type="button" aria-pressed={pick === k} onClick={() => onPick(k)}>{bit(x.ruby ?? x.ja)}<small><Zh>{x.zh}</Zh></small></button>)}
        </div></div> : null}
      </div>
    </div>
  );
}
