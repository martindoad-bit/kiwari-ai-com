/** 听过的 /records：没听完的在最上面，下面按天。点了就放 */
import { useMemo, useState } from 'react';
import { common, records } from '../copy';
import { dayNo, headOf, heardAt, heardClips } from '../engine';
import { playClip } from '../play/open';
import { getLearn, useLearn } from '../store';
import type { Learn } from '../types';
import { ClipRow, Empty, Top, useKeepScroll, useKept } from './ca-kit';
import { dayLabel } from './day';
import { halfOf } from './half';
import { lostIn } from './lost-in';

export interface HeardDay { /** 第几天。0 = 没留下日子 */ day: number; ids: string[] }
/** 一段只列在最近一次听的那天。没留下日子的（很早以前的记录）放最后 */
export function byDay(l: Pick<Learn, 'clips'>, ids: string[]): HeardDay[] {
  const out: HeardDay[] = [];
  for (const id of ids) { const at = heardAt(l.clips[id]), day = at > 0 ? dayNo(at) : 0; if (out.at(-1)?.day === day) out.at(-1)!.ids.push(id); else out.push({ day, ids: [id] }); }
  return out;
}
/** 一次列多少；没听完的先列几段 */
const FEW = 30, HALF = 3;

export default function Records() {
  const learn = useLearn(), [n, setN] = useKept('rcMore', FEW), [all, setAll] = useKept('rcHalf', false);
  useKeepScroll();
  // 点了去听，回来还是这张：停下的地方变了，先后不跳
  const [half] = useState(() => halfOf(getLearn())), heard = useMemo(() => heardClips(learn), [learn]), days = useMemo(() => byDay(learn, heard.slice(0, n)), [learn, heard, n]), today = dayNo(Date.now()), lost = useMemo(() => lostIn(learn), [learn]);
  // 听完了的：有一句没听懂，点了就从那句放；没听完的从停的地方接着
  const row = (id: string, line = lost.get(id)) => { const c = headOf(id); return c ? <ClipRow key={id} c={c} lost={lost.has(id)} onGo={() => playClip(id, line)} /> : null; };
  return (
    <main className="page">
      <Top title={records.title} to="/me" />
      {half.length ? (
        <section>
          <h2 className="ca-h2">{records.half}</h2>
          <div className="box">{half.slice(0, all ? undefined : HALF).map((x) => row(x.clip, x.line))}{!all && half.length > HALF ? <button type="button" className="ca-more" onClick={() => setAll(true)}>{common.showMore}</button> : null}</div>
        </section>
      ) : null}
      {days.map((d) => <section key={d.day}><h2 className="ca-h2">{d.day ? dayLabel(d.day, today) : records.before}</h2><div className="box">{d.ids.map((id) => row(id))}</div></section>)}
      {heard.length > n ? <button type="button" className="ca-more" onClick={() => setN(n + FEW)}>{common.showMore}</button> : null}
      {half.length || heard.length ? null : <Empty to="/" label={records.start}>{records.empty}</Empty>}
    </main>
  );
}
