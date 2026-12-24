/** 听过的 /records：没听完的、按日子列的；?show=later 回头再听，?show=sure 会了的。点了再听。不数连续几天，不比多少 */
import { useMemo, useState } from 'react';
import { Headphones } from 'lucide-react';
import { common, records } from '../copy';
import { dayNo, halfClips, headOf, heardClips, laterClips, sceneNoOf, setSure, stopAt, sureClips, unstop } from '../engine';
import { playAll } from '../play/open';
import { replace, usePath } from '../router';
import { getLearn, update, useLearn } from '../store';
import type { Learn } from '../types';
import { Btn } from '../ui';
import { signOf } from '../world';
import { dayLabel } from './day';
import { ClipRow, Empty, useKeepScroll, useKept } from './ca-kit';
import './Records.css';

export interface HeardDay { /** 第几天。0 = 没留下日子 */ day: number; ids: string[] }
/** 一段只列在最近一次听的那天。没留下日子的（很早以前的记录）放最后 */
export function byDay(l: Pick<Learn, 'clips'>, ids: string[]): HeardDay[] {
  const out: HeardDay[] = [];
  for (const id of ids) { const at = l.clips[id]?.at ?? 0, day = at > 0 ? dayNo(at) : 0; if (out.at(-1)?.day === day) out.at(-1)!.ids.push(id); else out.push({ day, ids: [id] }); }
  return out;
}

type Show = 'all' | 'later' | 'sure';
/** 一次列多少；没听完的先列几段 */
const FEW = 40, HALF = 3;
/** 打开时在里面的，取消了也先留在眼前，点错了能点回来 */
const useStay = (get: (l: Learn) => string[]) => { const [was] = useState(() => get(getLearn())), now = get(useLearn()); return [...now.filter((x) => !was.includes(x)), ...was]; };

/** 没听完的。点了「去掉」的先留在原地，写「放回来」；停在哪句、哪天停的，记着原来的 */
function useHalf(learn: Learn) {
  const [was] = useState(() => halfClips(getLearn()).map((id) => ({ id, stop: getLearn().clips[id].stop!, at: getLearn().clips[id].stopAt ?? 0 })));
  return useMemo(() => { const old = new Set(was.map((x) => x.id)); return [...halfClips(learn).filter((id) => !old.has(id)).map((id) => ({ id, stop: learn.clips[id].stop!, at: learn.clips[id].stopAt ?? 0 })), ...was.filter((x) => !learn.clips[x.id]?.sure)]; }, [learn, was]);
}

export default function Records() {
  const learn = useLearn(), want = new URLSearchParams(usePath().split('?')[1] ?? '').get('show'), [more, setMore] = useKept('rcMore', FEW), [allHalf, setAllHalf] = useKept('rcHalf', false);
  useKeepScroll();
  const later = useStay(laterClips), sure = useStay(sureClips), heard = useMemo(() => heardClips(learn), [learn]), half = useHalf(learn);
  const lists: Record<Show, string[]> = { all: heard, later, sure }, tabs = (['all', 'later', 'sure'] as const).filter((k) => k === 'all' || lists[k].length);
  const now = tabs.find((k) => k === want) ?? 'all', ids = lists[now], by = { by: now === 'later' ? 'later' : 'heard' } as const, days = useMemo(() => byDay(learn, heard.slice(0, more)), [learn, heard, more]);
  const today = dayNo(Date.now()), secs = learn.days[String(today)]?.secs ?? 0, n = heard.filter((id) => learn.clips[id].at > 0 && dayNo(learn.clips[id].at) === today).length;
  const row = (id: string) => {
    const c = headOf(id), on = !!learn.clips[id]?.sure; if (!c) return null;
    return <ClipRow key={id} c={c} ids={ids} by={by} place={signOf(sceneNoOf(id))} seen={now !== 'all'} right={now === 'sure' ? <Btn kind="text" onClick={() => update((l) => setSure(l, id, Date.now(), !on))}>{on ? records.putBack : records.sure}</Btn> : undefined} />;
  };

  if (!heard.length && !later.length && !half.length && !sure.length) return <main className="page"><h1 className="h1">{records.title}</h1><Empty to="/" label={records.toHome}>{records.empty}</Empty></main>;
  return (
    <main className="page rc">
      <div className="rc-head"><h1 className="h1">{records.title}</h1>{ids.length > 1 && now !== 'sure' ? <Btn kind="text" onClick={() => { const xs = ids.filter((id) => !learn.clips[id]?.sure); playAll(by, xs.length ? xs : ids); }}><Headphones size={18} aria-hidden="true" />{records.play}</Btn> : null}</div>
      {n || secs >= 30 ? <p className="rc-today">{records.today(n, secs)}</p> : null}
      {tabs.length > 1 ? (
        <div className="rc-tabs" role="group" aria-label={records.tabs.label}>
          {tabs.map((k) => <button key={k} type="button" aria-pressed={now === k} onClick={() => { replace(k === 'all' ? '/records' : `/records?show=${k}`); setMore(FEW); }}>{records.tabs[k]}{k === 'all' ? null : <> <small>{lists[k].length}</small></>}</button>)}
        </div>
      ) : null}
      {now === 'all' && half.length ? (
        <section>
          <h2 className="ca-h2">{records.half}</h2>
          <div className="ca-list">{half.slice(0, allHalf ? undefined : HALF).map(({ id, stop, at }) => {
            const c = headOf(id)!, on = learn.clips[id]?.stop !== undefined;
            return <ClipRow key={id} c={c} ids={half.map((x) => x.id)} by={{ by: 'heard' }} place={signOf(sceneNoOf(id))} seen={false} stop={learn.clips[id]?.stop ?? stop} right={<Btn kind="text" className="rc-off" aria-label={on ? records.takeFor(c.s ?? c.title) : undefined} onClick={() => update((l) => (on ? unstop(l, id) : stopAt(l, id, stop, at)))}>{on ? records.take : records.putBack}</Btn>} />;
          })}</div>
          {!allHalf && half.length > HALF ? <Btn kind="text" wide onClick={() => setAllHalf(true)}>{common.moreClips(half.length - HALF)}</Btn> : null}
        </section>
      ) : null}
      {now !== 'all' ? <div className="ca-list rc-list">{ids.slice(0, more).map(row)}</div> : days.map((d) => (
        <section key={d.day}><h2 className="ca-h2">{d.day ? dayLabel(d.day, today) : records.before}</h2><div className="ca-list rc-list">{d.ids.map(row)}</div></section>
      ))}
      {ids.length > more ? <Btn kind="text" wide onClick={() => setMore(more + FEW)}>{common.showMore}</Btn> : null}
    </main>
  );
}
