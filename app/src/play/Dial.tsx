/**
 * 播放页上的难度（裁决 129）。四处，说的都是现在放的这一段几档：
 * 顶上名字底下一直写着「难度 2」，点开是拨难度的那一条（跟一件事那一页是一个样子）；他拨的那一档这儿没有，场合底下说一声放的是几档；
 * 一段放完，底下一排「太难｜难度 2｜太简单」，点一下就换；换了以后说一声，旁边能撤销。
 * 换了马上去放那一档的，不等这一段放完：觉得太难的人，不该还得听完它。拨的是全 App 那一个开关（prefs.grade）。
 */
import { useEffect, useState } from 'react';
import { ChevronDown, Play } from 'lucide-react';
import { UNITS } from '../content';
import { grade, play, review } from '../copy';
import { STEPS, type Step } from '../grade';
import { fellTo, keyAt, keysAt, nowAt, type Key, type Now } from '../pages/PlayPiles';
import { getLearn, setPrefs, useLearn } from '../store';
import type { Pile } from '../types';
import { Seg, Zh } from '../ui';
import { Settle } from '../ui/settle';
import { deck, nowId, type DeckView } from './deck';
import { stepOf, type Went } from './level';
import { isMade, unitAt } from './list';
import { Drop } from './Menu';
import './Dial.css';

/** 「这里没有难度 1 的对话，放的是难度 3」。文案那边加好了还没合过来，合了就直接叫 grade.instead */
const { instead = (_want: number, got: number) => grade.name(got) } = grade as { instead?: (want: number, got: number) => string };
/** 「接下来听难度 3 的对话」留这么久（毫秒），够看完、够点「撤销」 */
const STAY = 6000;

/** 换过去了：说的是几档，怎么退回来。to 是换到的那一段，又去了别的段就不说了 */
interface Moved { n: Step; to: string; undo(): void }
export interface Dialing { now: Now; /** 从这儿点出去听的一段、别的地方的：只写几档，不给拨 */ fixed: boolean; /** 广播、机器，没有「对方」：「对方问一句，你答一句」不是真的，不写 */ alone: boolean; moved: Moved | null; move(to: Step, by?: (go: () => void) => void): void }

const here = (v: DeckView): Now | null => { const id = nowId(v); return !id || isMade(id) ? null : nowAt(keyAt(v.src, unitAt(v.src, v.ids, v.at)), id, stepOf(getLearn().prefs)); };
/** 拨那个开关，这一页只从这儿拨。level 是给旧版看的，平常跟着 grade 自己变（store/shape.ts 的 follow）；撤销的时候一起还原 */
const turn = (to: Step | undefined, level?: Pile) => setPrefs({ grade: to, ...(level ? { level } : {}) });
/** 去放拨着的那一档。单子上就这一段的（银行、车站有几档只有一段），「下一段」点了不动，得另开一张 */
const go = () => { if (deck.hasMore()) { deck.next(); return; } const x = deck.ahead(); if (x.src) deck.open(x.src, x.ids, x.to); };

/** 复习的连续播放没有难度，是 null */
export function useDial(v: DeckView): Dialing | null {
  useLearn(); const now = here(v), [moved, setMoved] = useState<Moved | null>(null);
  useEffect(() => { if (!moved) return; const t = setTimeout(() => setMoved(null), STAY); return () => clearTimeout(t); }, [moved]);
  if (!now) return null;
  return {
    now, fixed: !!v.before, alone: UNITS[unitAt(v.src, v.ids, v.at)]?.type === '只听', moved: moved && nowId(v) === moved.to ? moved : null,
    move: (to, by = (f) => f()) => {
      const w = deck.view, was = here(w), { grade: g, level } = getLearn().prefs, { src, ids, at, line, ended, touched } = w, done = ended && deck.ahead().done; if (!was) return;
      /** 「上一段」回得去：放过的，又不是另开的一张单子 */
      const back = touched && deck.hasMore();
      turn(to); const x = deck.ahead(), n = here(w)!.got;
      by(go);
      setMoved({ n, to: x.ids[x.to], undo: () => {
        setMoved(null); turn(g, level);
        // 听完了才换的，回去接着放原来那一档；听到一半的，回到那一句
        if (back && ended && !done) go(); else if (back) deck.prev(ended ? 0 : line); else if (src) deck.open(src, ids, at, { line: ended ? 0 : line, play: touched });
      } });
    },
  };
}

/** 「这里没有难度 1 的对话，放的是难度 3」。一行放不下，在逗号后面折，不折在「难度」和数字中间 */
const Fell = ({ now, to }: { now: Now; to: Step }) => <>{(instead(now.want, to).match(/[^，]+，?/g) ?? []).map((x, i) => <span key={i} className="gd-bit"><Zh>{x}</Zh></span>)}</>;

/** 顶上的「难度 2」 */
export const DialKey = ({ d, onOpen }: { d: Dialing; onOpen(): void }) => (d.fixed
  ? <p className="gd-key">{grade.name(d.now.hold)}</p>
  : <button type="button" className="gd-key" aria-haspopup="dialog" onClick={onOpen}>{grade.name(d.now.hold)}<ChevronDown size={15} strokeWidth={2.6} aria-hidden="true" /></button>);

/** 拨难度的那一条。凸起来的是他拨的，绿三角是正在放的，淡下去的是这儿没有的 */
export function DialPanel({ d, onClose }: { d: Dialing; onClose(): void }) {
  const { hold, want, has } = d.now, fell = fellTo(d.now);
  // 拨过去放的还是这一段这一档（这儿没有他要的）：不打断，开着让他看见那一句；换得成的，收起来，场合露出来
  const pick = (to: Step) => { const got = nowAt(d.now.k, nowId(deck.view)!, to)?.got; if (got === hold) { turn(to); return; } onClose(); d.move(to); };
  return (
    <Drop label={grade.title.hear} className="gd" onClose={onClose}>
      <div className="gd-pick"><span aria-hidden="true"><Zh>{grade.title.hear}</Zh></span>
        <Seg label={grade.title.hear} value={want} onPick={pick} options={STEPS.map((s) => ({ v: s, label: grade.name(s), name: <i className={has.includes(s) ? undefined : 'none'}>{s === hold ? <Play size={11} fill="currentColor" aria-hidden="true" /> : null}{s}</i> }))} />
      </div>
      <p className="gd-what" aria-live="polite">{fell ? <small><Fell now={d.now} to={fell} /></small> : hold !== want ? <small>{grade.name(hold)}</small> : null}{d.alone ? null : <b><Zh>{grade.steps[hold]}</Zh></b>}</p>
    </Drop>
  );
}

/** 场合底下：他拨的那一档这儿没有，放的是几档 */
export function DialFell({ d }: { d: Dialing }) { const fell = d.fixed ? null : fellTo(d.now); return fell ? <small className="gd-fell"><Fell now={d.now} to={fell} /></small> : null; }

/** 一段放完：左边往容易的走，右边往难的走，中间是刚放完的几档。平常是他自己说「太难」「太简单」；请他换的，写「简单点」「难一点」，亮着 */
export function DialEnd({ d, went, by }: { d: Dialing; went: Went; by(go: () => void): void }) {
  const { easier, harder } = keysAt(d.now, went); if (d.fixed || (!easier && !harder)) return null;
  const key = (k: Key | null, own: string, lit: string) => (k ? <button type="button" className={k.lit ? 'lit' : undefined} onClick={() => d.move(k.to, by)}>{k.lit ? lit : own}</button> : <i />);
  return (
    <Settle on={`${easier?.lit}${harder?.lit}`}><div className="seg gd-end" role="group" aria-label={grade.title.hear}>
      {key(easier, grade.hard, play.end.easy)}<b>{grade.name(d.now.hold)}</b>{key(harder, grade.easy, play.end.hard)}
    </div></Settle>
  );
}

/** 换了以后底下出来的一条 */
export const DialMoved = ({ m }: { m: Moved }) => <span className="gd-moved">{grade.moved(m.n)}<button type="button" onClick={m.undo}>{review.undo}</button></span>;
