// 【系统：页·句子】先读 docs/系统.md。
/**
 * 一组句子 /lines/2：学到哪了；想先学这一组的，从这儿学（今天的份额不变）。往下分两块：对方说的、他说的，每块写着学到什么样算会，每句学到哪了。
 * 点喇叭听，点字打开看它的全部：场合、日文、中文、能听能慢放、怎么回答、去那段对话，哪天再来，还要不要它来。看完对话点返回，还在原来的地方。
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, MessagesSquare, Volume2 } from 'lucide-react';
import { preload } from '../audio';
import { getUnit } from '../content';
import { common, review, sentences as words, speak } from '../copy';
import { stateOf } from '../memory';
import { cx, Empty, Top, UnitPic, useKeepScroll } from '../pages/ca-kit';
import { playClip } from '../play/open';
import { backOf, Bar, SetTag, StateTag, useDay, useSound, type Sound } from '../quiz';
import { back, go } from '../router';
import { PaceBtn } from '../steps/Bits';
import { updateMem, useLearn, useMem, type Mem } from '../store';
import type { Unit } from '../types';
import { Btn, Ja, Link, Sheet, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { thing } from '../world/things';
import { learned, news, shelves, type Line, type Phrases, type State } from '.';
import { extraFor, resume, scopeOf, unseen } from './group';
import { seenOf } from './Home';
import { Row, SlowBtn, tap, useCount, useLines } from './parts';

export function LinesGroup({ id }: { id: string }) {
  const { all, wait } = useLines(), g = all?.groups.find((x) => x.id === id);
  return (
    <main className="page sen-page">
      <div className="sen-top"><Top title={g?.name ?? words.title} to="/lines" />{g ? <PaceBtn /> : null}</div>
      {!all ? wait : g ? <Page key={id} id={id} all={all} /> : <Empty to="/lines" label={common.back} onGo={() => back('/lines')} title>{common.noPage}</Empty>}
    </main>
  );
}

function Page({ id, all }: { id: string; all: Phrases }) {
  useKeepScroll();
  const b = useMem(), day = useDay(), sound = useSound(), [open, setOpen] = useState<Line | null>(null), g = useMemo(() => shelves(b, all).groups.find((x) => x.id === id)!, [b, all, id]);
  const mine = scopeOf(all, id), left = g.all - seenOf(g), fresh = news(b, mine, day).length, half = resume(b, all, day, id), extra = half && half.goal <= learned(b, day) ? 0 : extraFor(b, all, day, id).n, settle = useSettle(`${!!half}/${fresh}`);
  /** 今天的份额还没学完；有到日子的，先复习：学新的不是绿的（裁决 140）。加学的也不是绿的 */
  const on = news(b, all, day).length > 0, old = useCount(all, b, day).due > 0;
  const learn = (more: boolean) => go(`/lines/learn?from=${id}${more ? '&more=1' : ''}`), next = unseen(b, mine, day).slice(0, 3).join();
  useEffect(() => { const t = setTimeout(() => preload(next.split(',').flatMap((x) => all.lines[x]?.recording ?? [])), 250); return () => clearTimeout(t); }, [next]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <div className="box sen-head" {...settle}>
      <div className="sen-line"><span>{common.study.seen(seenOf(g), g.all)}</span><SetTag on={g.now} done={!left} /></div>
      <Bar seen={seenOf(g)} mastered={g.mastered} all={g.all} />
      {!left && !half ? null : on ? <Btn big wide kind={old ? 'secondary' : 'primary'} data-main={!old || undefined} onClick={() => learn(false)}>{half ? common.study.more : words.learn(fresh)}</Btn> : <Btn big wide onClick={() => learn(true)}>{extra ? words.extra(extra) : common.study.more}</Btn>}
    </div>
    {(['them', 'me'] as const).map((side) => { const xs = g.lines.filter((l) => l.side === side); return xs.length ? (
      <section key={side} className="sen-part"><h2>{words.sides[side].name}<small>{common.study.seen(xs.filter((l) => l.state !== 'new').length, xs.length)}</small></h2><p><Zh>{words.sides[side].about}</Zh></p>
        <div className="box">{xs.map(({ id: x, state }) => <LineLi key={x} l={all.lines[x]} state={state} off={!!b.items[x]?.off} sound={sound} onOpen={() => { sound.stop(); setOpen(all.lines[x]); }} />)}</div></section>
    ) : null; })}
    {open ? <LineSheet l={open} m={b.items[open.id]} day={day} sound={sound} onClose={() => { sound.stop(); setOpen(null); }} /> : null}
  </>;
}

/** 表里的一行：左边喇叭，点字打开。放不出声音的没有喇叭 */
function LineLi({ l, state, off, sound, onOpen }: { l: Line; state: State; off: boolean; sound: Sound; onOpen(): void }) {
  const k = `t:${l.id}`, on = sound.on(k), { kana } = useLearn().prefs;
  return (
    <div className={cx('sen-li', on && 'on', off && 'off')}>
      {sound.can(l) ? <button type="button" className="sen-lhorn" aria-label={(on ? common.stopHear : common.hear)(l.ja)} onClick={() => tap(sound, k, l)}><span className="sen-horn"><Volume2 size={21} aria-hidden="true" /></span></button> : <span className="sen-lhorn" />}
      <button type="button" className="sen-lopen" onClick={onOpen}><span className="grow"><Ja p={l} kana={kana} /><small><Zh>{l.zh}</Zh></small></span>{off ? null : <StateTag state={state} />}<ChevronRight size={18} aria-hidden="true" /></button>
    </div>
  );
}

/** 这一句在哪段对话的第几句：一字不差、同一个人说的才算，自测用的那几段不算。没有的是 null */
export function clipOf(l: Pick<Line, 'ja' | 'side'>, u: Pick<Unit, 'clips'>): { clip: string; line: number } | null {
  for (const c of u.clips) if (c.use !== 'exam') { const line = c.lines.findIndex((x) => x.ja === l.ja && x.isMe === (l.side === 'me')); if (line >= 0) return { clip: c.id, line }; }
  return null;
}

/** 一句的全部。哪段对话里有它，直接到那一句；对话里没有一字不差的，去它那件事。学过的：哪天再来；不想再见到的，从这儿拿掉，又想要了从这儿放回来 */
function LineSheet({ l, m, day, sound, onClose }: { l: Line; m: Mem | undefined; day: number; sound: Sound; onClose(): void }) {
  const { kana } = useLearn().prefs, [u, setU] = useState<Unit | null | undefined>(), at = u ? clipOf(l, u) : null;
  useEffect(() => { let on = true; getUnit(l.place).then((x) => { if (on) setU(x); }, () => { if (on) setU(null); }); return () => { on = false; }; }, [l]);
  const turn = (off: boolean) => updateMem((x) => { const { off: _, ...was } = x.items[l.id]; return { ...x, items: { ...x.items, [l.id]: off ? { ...was, off: true } : was } }; });
  return (
    <Sheet title={words.sides[l.side].name} onClose={onClose}>
      <div className="sen-sheet">
        <div className="box sen-face">
          <div className="sen-one">
            <p className="sen-where"><Zh>{l.where}</Zh></p>
            <p className="ja"><Ja p={l} kana={kana} /></p>
            <p className="mean"><Zh>{l.zh}</Zh></p>
            {sound.phone(l) ? <small>{common.sound.phone}</small> : null}
            {sound.can(l) ? <button type="button" className={cx('sen-horn', sound.on('l') && 'on')} aria-label={common.hear(l.ja)} onClick={() => tap(sound, 'l', l)}><Volume2 size={24} aria-hidden="true" /></button> : null}
            {sound.can(l) ? <SlowBtn onClick={() => void sound.play('l', l, { slow: true })} /> : null}
          </div>
          {l.back ? <div className="sen-back"><small>{speak.sample}</small><Row k="b" p={l.back.ok} sound={sound} /></div> : null}
          {u === undefined ? <span className="sen-clip" aria-hidden="true" /> : at ? <button type="button" className="sen-clip" onClick={() => playClip(at.clip, at.line)}><MessagesSquare size={18} aria-hidden="true" />{review.toClip}<ChevronRight size={18} aria-hidden="true" /></button>
            : <Link className="sen-clip" to={`/unit/${l.place}`}><UnitPic unit={l.place} /><Zh>{thing(l.place).name}</Zh><ChevronRight size={18} aria-hidden="true" /></Link>}
        </div>
        {m ? <div className="sen-when">{m.off ? null : <><StateTag state={stateOf(m)} /><span>{backOf(m.due - day)}</span></>}<Btn small kind={m.off ? 'secondary' : 'text'} onClick={() => turn(!m.off)}>{m.off ? review.askAgain : review.noMore}</Btn></div> : null}
      </div>
    </Sheet>
  );
}
