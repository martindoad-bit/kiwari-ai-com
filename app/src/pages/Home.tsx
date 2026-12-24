/** 首页「听」：选好的场景和难度，一点就开始放。第一次打开，先选一件最近会遇到的事 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Bookmark, ChevronDown, ChevronRight, ListMusic, MessageCircle, NotebookPen } from 'lucide-react';
import { getHas, SCENES, UNITS } from '../content';
import { common, home } from '../copy';
import { countOf, dayNo, fitWant, lastNotes, laterClips, poolOf, sayAgain, setRange } from '../engine';
import { current, openFrom, remember } from '../queue';
import { go } from '../router';
import { Kbd } from '../steps/practice';
import { getLearn, update, useLearn } from '../store';
import type { Range, Want } from '../types';
import { Btn, Cover, Link, Zh } from '../ui';
import InstallHint from '../ui/InstallHint';
import { useKeys } from '../ui/keys';
import { warm } from './Listen';
import { LevelSheet, PlaceSheet, placeName, type Place } from './RangeSheet';
import './Home.css';

export default function Home() {
  const { range } = useLearn();
  // 第一次选完、还没换到下一页的那一瞬间，别闪一下另一种首页
  const [first] = useState(!range);
  return first || !range ? <First /> : <Going range={range} />;
}

/** 第一次打开看到的六个 */
const START = [1, 2, 3, 5, 6, 7];
function First() {
  const [place, setPlace] = useState<Place | null>(null), [all, setAll] = useState(false);
  // 先去再存：弹层垫的那条返回记录让给下一页，返回时直接回到这里
  const start = (want: Want) => { go('/listen'); update((l) => setRange(l, { ...place!, want })); };
  return (
    <main className="page hm-first">
      <h1 className="h1">{home.first.title}</h1>
      <p className="muted">{home.first.about}</p>
      <ul>{START.map((no) => SCENES.find((s) => s.no === no)!).map((s) => (
        <li key={s.no}><button type="button" className="card" onClick={() => setPlace({ scene: s.no, unit: null })}><Cover art={s.art} /><strong>{s.name}</strong></button></li>
      ))}</ul>
      <Btn wide onClick={() => setAll(true)}>{home.first.others}</Btn>
      {all ? <PlaceSheet first onPick={(p) => { setAll(false); setPlace(p); }} onClose={() => setAll(false)} /> : null}
      {place ? <LevelSheet first place={place} onPick={start} onClose={() => setPlace(null)} /> : null}
    </main>
  );
}

function Going({ range }: { range: Range }) {
  const learn = useLearn(), [sheet, setSheet] = useState<'place' | 'level' | null>(null);
  /** 想听的难度这里没有时，先放最近的那个 */
  const fit = useMemo(() => fitWant(range), [range]), { all, heard } = countOf(learn, fit), name = placeName(range), level = common.levels[fit.want].name;
  const start = () => go('/listen');
  useKeys({ Enter: all > 0 && start });
  // 先把要放的那一段读好，点了马上出声
  useEffect(() => {
    let on = true;
    void getHas().catch(() => undefined).then((has) => { const x = on && poolOf(fit).length ? current(getLearn(), fit, Date.now(), has) : null; if (x) void warm(x.id); });
    return () => { on = false; };
  }, [fit]);
  return (
    <main className="page hm">
      <section className="card hm-top">
        <Cover art={(range.unit && UNITS[range.unit]?.art) || SCENES.find((s) => s.no === range.scene)?.art || ''} className="art" size={64} />
        <div className="in">
          <h1><button type="button" className="hm-place" aria-haspopup="dialog" aria-label={home.changePlace(name)} onClick={() => setSheet('place')}><Zh>{name}</Zh><ChevronDown size={24} aria-hidden="true" /></button></h1>
          <div className="hm-lv">
            <button type="button" aria-haspopup="dialog" aria-label={home.changeLevel(level)} onClick={() => setSheet('level')}>{level}<ChevronDown size={20} aria-hidden="true" /></button>
            <p>{home.count(all, heard)}</p>
          </div>
          {fit.want !== range.want ? <p className="hm-moved"><Zh>{home.levelMoved(common.levels[range.want].name, level)}</Zh></p> : null}
          <Btn kind="primary" wide data-main disabled={!all} onClick={start}>{home.start}<Kbd>↵</Kbd></Btn>
          <Link className="hm-stream" to="/stream"><ListMusic size={22} aria-hidden="true" /><span><strong>{home.stream}</strong><small>{home.streamAbout}</small></span><ChevronRight size={20} aria-hidden="true" /></Link>
        </div>
      </section>
      <More />
      <InstallHint />
      {sheet === 'place' ? <PlaceSheet now={range} onClose={() => setSheet(null)} /> : null}
      {sheet === 'level' ? <LevelSheet place={range} now={fit.want} onClose={() => setSheet(null)} /> : null}
    </main>
  );
}

/** 有才出，最多两行：前几天记的、回头再听的、复述过的 */
function More() {
  const learn = useLearn(), now = Date.now(), today = dayNo(now);
  /** 写「昨天」就得真的是昨天；不是同一天的写「前几天」 */
  const when = (ats: number[]) => { const ds = new Set(ats.map((t) => today - dayNo(t))), [n] = ds; return ds.size > 1 ? common.day.lately : n === 1 ? common.day.yesterday : common.day.ago(n); };
  const notes = lastNotes(learn, now), later = laterClips(learn), said = sayAgain(learn, now), rows: ReactNode[] = [];
  const row = (icon: ReactNode, text: string, onClick: () => void) => <li key={text}><button type="button" onClick={onClick}>{icon}<span><Zh>{text}</Zh></span><ChevronRight size={20} aria-hidden="true" /></button></li>;
  if (notes.length) rows.push(row(<NotebookPen size={22} aria-hidden="true" />, home.notes(when(notes.map((n) => n.at)), notes.length), () => go('/stream?from=notes&show=last')));
  if (later.length) rows.push(row(<Bookmark size={22} aria-hidden="true" />, home.later(later.length), () => openFrom(later, later[0])));
  if (said.length) rows.push(row(<MessageCircle size={22} aria-hidden="true" />, home.sayAgain(when(said.map((id) => learn.clips[id].said!)), said.length), () => { remember(said); go(`/play/${said[0]}/say`); }));
  return rows.length ? <ul className="card hm-more">{rows.slice(0, 2)}</ul> : null;
}
