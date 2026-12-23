/** 单独播放一段：自己选的，听完可以换自己说。 */
import { useCallback, useMemo, useState } from 'react';
import { UNITS, unitOf } from '../content';
import { applyFree } from '../engine';
import { update, useLearn } from '../store';
import { stopAll } from '../audio';
import { Failed, Loading, Task } from '../ui';
import { Empty } from './ca-kit';
import { back, lineIn, replace, up, usePath } from '../router';
import { useUnit } from '../useUnit';
import type { Clip, StepResult, Unit } from '../types';
import ListenStep from '../steps/ListenStep';
import SpeakStep from '../steps/SpeakStep';
import { clipName } from '../steps/practice-rules';

const WHY = '';

/** 前后顺序：同一档接着听，听完再到下一档。考前听力自己排一列，不混进来 */
function around(unit: Unit, clip: Clip) {
  const exam = clip.use === 'exam';
  const list = unit.clips.filter((c) => (c.use === 'exam') === exam).map((c, i) => ({ c, i })).sort((a, b) => a.c.lv - b.c.lv || a.i - b.i).map((x) => x.c);
  const at = list.findIndex((c) => c.id === clip.id);
  return { prev: list[at - 1], next: list[at + 1] };
}

export default function Play({ clip: id }: { clip: string }) {
  const uid = unitOf(id);
  const { unit, failed, retry } = useUnit(UNITS[uid] ? uid : null);
  const leave = useCallback(() => { stopAll(); back(UNITS[uid] ? `/unit/${uid}` : '/scenes'); }, [uid]);
  const clip = unit?.clips.find((c) => c.id === id), line = lineIn(usePath());
  if (unit && clip) return <One key={line} unit={unit} clip={clip} leave={leave} from={line !== undefined && clip.lines[line] ? line : undefined} />;
  const lost = !UNITS[uid] || !!unit;
  return (
    <Task title={UNITS[uid]?.name ?? '单独听'} onClose={leave} closeIcon="back">
      {lost ? <Empty to={UNITS[uid] ? `/unit/${uid}` : '/scenes'} label={UNITS[uid] ? '回到这一节' : '看全部场景'} onGo={() => replace(UNITS[uid] ? `/unit/${uid}` : '/scenes')}>这一段没有了，可能换过内容</Empty> : failed ? <Failed retry={retry} /> : <Loading />}
    </Task>
  );
}

/** from：从搜索点了哪一句进来的 */
function One({ unit, clip, leave, from }: { unit: Unit; clip: Clip; leave: () => void; from?: number }) {
  const learn = useLearn();
  const [speak, setSpeak] = useState(false);
  const [round, setRound] = useState(0);
  const { prev, next } = useMemo(() => around(unit, clip), [unit, clip]);
  const canSpeak = !clip.todo && clip.lines.some((l) => l.isMe);
  const write = (r: StepResult) => update((l) => applyFree(l, unit.id, r, unit, Date.now()));
  const to = (c?: Clip) => (c ? () => { stopAll(); replace(`/play/${c.id}`); } : undefined);
  /** 按钮上写着「回到这一节」的，真的回这一节；左上角的箭头回来的地方 */
  const home = () => { stopAll(); up(`/unit/${unit.id}`); };
  const common = { unit, learn, free: true, onDone: write, onClose: leave };
  if (speak) {
    return <SpeakStep key={`speak${round}`} {...common} step={{ kind: 'speak', unit: unit.id, clip: clip.id, from: 'fresh', why: WHY }}
      nav={{ next: to(next), again: () => setRound(round + 1), skip: () => { stopAll(); setSpeak(false); }, leave: home }} />;
  }
  return <ListenStep key="listen" {...common} step={{ kind: 'listen', unit: unit.id, clip: clip.id, lv: clip.lv, why: WHY }} title={clipName(learn, UNITS[unit.id], clip)} from={from}
    nav={{ prev: to(prev), next: to(next), speak: canSpeak ? () => { stopAll(); setSpeak(true); } : undefined, leave: home }} />;
}
