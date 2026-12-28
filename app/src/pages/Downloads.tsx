/** 下载 /downloads：课程一行，地方一行一个，下好了的打勾，能删。没网的时候只列能听的 */
import { useState } from 'react';
import { UNITS } from '../content';
import { records } from '../copy';
import { FLAGS } from '../flags';
import { COURSE, useCanSave, useSaved, useShelf } from '../offline';
import { useOnline } from '../world/saved';
import { Top } from './ca-kit';
import { LooseRow, PlaceRow } from './Download';

export default function Downloads() {
  const can = useCanSave(), online = useOnline(), { places, course, loose } = useShelf(), whole = useSaved(), all = [...(FLAGS.basics ? [{ place: COURSE, saved: course }] : []), ...places], seen = all.every((x) => x.saved.at !== 'look');
  // 打开时下好了的在前面；下着、删着的时候不挪地方
  const [first, setFirst] = useState<string[] | null>(null);
  if (can && seen && !first) setFirst(whole);
  const rank = (p: string) => (first?.includes(p) ? 0 : 1), rows = all.filter((x) => (online ? !UNITS[x.place] || x.saved.at !== 'none' : whole.includes(x.place))).sort((a, b) => rank(a.place) - rank(b.place));
  return (
    <main className="page">
      <Top title={records.save.title} to="/me" />
      {can && seen && (rows.length || loose.length) ? <div className="box">{rows.map((x) => <PlaceRow key={x.place} {...x} off={!online} />)}{loose.length ? <LooseRow ids={loose} /> : null}</div> : null}
      {!online && seen && !rows.length && !loose.length ? <p className="muted">{records.save.nothing}</p> : null}
    </main>
  );
}
