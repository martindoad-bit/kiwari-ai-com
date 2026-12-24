/** 复述（/play/编号/say）：三种随便选，选了就开始，说到一半也能换。顶上一直能去「看原文」「下一段」 */
import { useRef, useState, type ReactNode } from 'react';
import { common, retell } from '../copy';
import { turnsOf } from '../engine';
import { replace } from '../router';
import { useLearn } from '../store';
import SayFollow from '../study/SayFollow';
import { useWaysOut } from '../study/SayGo';
import SayReply from '../study/SayReply';
import SayTell from '../study/SayTell';
import type { Clip } from '../types';
import { cx, Where } from '../steps/practice';
import { Failed, Loading, Task } from '../ui';
import { useClip } from '../useContent';
import { Empty } from './ca-kit';
import './Say.css';

type Way = 'follow' | 'reply' | 'tell';
const WAYS: Way[] = ['follow', 'reply', 'tell'];
/** 三种共用的外框，tabs 是上面那三个 */
export interface Frame { title: string; onClose(): void; closeIcon: 'back'; right: ReactNode; tabs: ReactNode }

/** 说到一半去看了原文，回来接着那一句。说完了就擦掉 */
const AT = 'kiwari.say.at';
interface Spot { id: string; way: Way; at: number }
const recall = (id: string): Spot | null => { try { const x = JSON.parse(sessionStorage.getItem(AT) ?? 'null') as Spot | null; return x?.id === id && WAYS.includes(x.way) ? x : null; } catch { return null; } };
const jot = (x: Spot | null) => { try { if (x) sessionStorage.setItem(AT, JSON.stringify(x)); else sessionStorage.removeItem(AT); } catch { /* 存不了，回来再选一次 */ } };

export default function Say({ id }: { id: string }) {
  const { clip, failed, missing, retry } = useClip(id), out = useWaysOut(id);
  if (clip) return <Ready clip={clip} out={out} />;
  return (
    <Task title={retell.title} onClose={out.back} closeIcon="back">
      {missing ? <Empty to="/scenes" label={common.toScenes} onGo={() => replace('/scenes')}>{common.noClip}</Empty> : failed ? <Failed retry={retry} /> : <Loading />}
    </Task>
  );
}

function Ready({ clip, out }: { clip: Clip; out: ReturnType<typeof useWaysOut> }) {
  const { prefs } = useLearn(), able = turnsOf(clip.lines).some((t) => t.me !== null);
  // 从首页「昨天复述过的，再说一遍」来的，不用再选一次
  const [was] = useState(() => recall(clip.id)), [way, setWay] = useState<Way | null>(was?.way ?? (out.again && able ? 'reply' : null)), [round, setRound] = useState(0);
  const at = useRef(was?.at ?? 0);
  const pick = (w: Way) => { if (w === way) return; jot({ id: clip.id, way: w, at: at.current }); setWay(w); };
  const frame: Frame = {
    title: retell.title, onClose: out.back, closeIcon: 'back',
    right: <div className="sy-right"><button type="button" onClick={out.text}>{common.showText}</button>{out.next ? <button type="button" onClick={out.next}>{common.nextClip}</button> : null}</div>,
    tabs: <div className="sy-tabs" role="group" aria-label={retell.change}>{WAYS.map((w) => <button key={w} type="button" aria-pressed={w === way} disabled={w === 'reply' && !able} onClick={() => pick(w)}>{retell.ways[w].name}</button>)}</div>,
  };
  if (!way) {
    const { tabs: _, ...rest } = frame;
    return (
      <Task {...rest}>
        <Where clip={clip} />
        <div className="sy-ways">{WAYS.map((w) => {
          const off = w === 'reply' && !able;
          return <button key={w} type="button" className={cx('card', off && 'off')} disabled={off} onClick={() => pick(w)}><strong>{retell.ways[w].name}</strong><span>{off ? retell.ways.noReply : retell.ways[w].about}</span></button>;
        })}</div>
      </Task>
    );
  }
  const One = way === 'follow' ? SayFollow : way === 'reply' ? SayReply : SayTell;
  return <One key={`${way}${round}`} clip={clip} prefs={prefs} start={at.current} out={out} frame={frame}
    onAt={(i) => { at.current = i; jot({ id: clip.id, way, at: i }); }} onEnd={() => { at.current = 0; jot(null); }} again={() => { at.current = 0; setRound(round + 1); }} />;
}
