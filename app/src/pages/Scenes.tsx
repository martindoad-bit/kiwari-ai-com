/** 场景目录 + 搜索 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { SCENES, SHELVES, UNITS, unitOf, type SearchRow } from '../content';
import { common, scenes } from '../copy';
import { poolOf } from '../engine';
import { openFrom } from '../queue';
import { replace, usePath } from '../router';
import { useLearn } from '../store';
import type { Learn, SceneHead } from '../types';
import { Btn, Cover, IconBtn, Ja, Link, Loading, UnitIcon, Zh } from '../ui';
import { ClipRow, countText, cx, Empty, GoRow, HornBtn, rowSound, UnitRow, useKeepScroll, useKept, useOne, warm } from './ca-kit';
import { findClips, findLines, findUnits, getIndex, placeOf, terms, tooShort, type Index } from './ca-search';
import './Scenes.css';

export default function Scenes() {
  const path = usePath();
  const inUrl = new URLSearchParams(path.split('?')[1] ?? '').get('q') ?? '';
  const [text, setText] = useState(inUrl);
  /** 正在找的词。输入法还没选好字时不更新 */
  const [q, setQ] = useState(inUrl);
  const synced = useRef(inUrl), box = useRef<HTMLInputElement>(null);
  // 词写进地址，点进去再返回还在；点「场景」回到目录
  useEffect(() => { if (inUrl !== synced.current) { synced.current = inUrl; setText(inUrl); setQ(inUrl); } }, [inUrl]);
  useEffect(() => {
    const t = setTimeout(() => {
      const s = q.trim();
      if (s === synced.current) return;
      synced.current = s;
      replace(s ? `/scenes?q=${encodeURIComponent(s)}` : '/scenes');
    }, 350);
    return () => clearTimeout(t);
  }, [q]);
  useKeepScroll();
  const type = (s: string) => { setText(s); setQ(s); };

  return (
    <main className="page wide ca-scenes">
      <div className="ca-head">
        <h1 className="h1">{scenes.title}</h1>
        <form className="ca-search" role="search" onSubmit={(e) => { e.preventDefault(); box.current?.blur(); }}>
          <Search size={20} aria-hidden="true" />
          <input ref={box} type="search" enterKeyHint="search" autoComplete="off" aria-label={scenes.search.label} placeholder={scenes.search.placeholder} value={text}
            onChange={(e) => { setText(e.target.value); if (!(e.nativeEvent as InputEvent).isComposing) setQ(e.target.value); }}
            onCompositionEnd={(e) => setQ(e.currentTarget.value)} />
          {text ? <IconBtn label={scenes.search.clear} onClick={() => { type(''); box.current?.focus(); }}><X size={20} /></IconBtn> : null}
        </form>
      </div>
      {q.trim() ? <Results text={q.trim()} clear={() => type('')} /> : <Catalog />}
    </main>
  );
}

/** 一个大场景一共几段（连长对话）、听过几段 */
const countOfScene = (learn: Learn, s: SceneHead) => {
  const ids = [...s.units.flatMap((u) => UNITS[u].clips), ...poolOf({ scene: s.no, unit: null, want: 'long' })].map((c) => c.id);
  return scenes.count(ids.length, ids.filter((id) => learn.clips[id]?.heard).length);
};
function Catalog() {
  const learn = useLearn();
  const recent = learn.recent.slice(0, 3).flatMap(({ scene, unit }) => {
    const s = SCENES.find((x) => x.no === scene);
    return unit && UNITS[unit] ? [{ to: `/unit/${unit}`, name: UNITS[unit].name, about: countText(learn, UNITS[unit]), icon: <UnitIcon head={UNITS[unit]} /> }]
      : s ? [{ to: `/scene/${s.no}`, name: s.name, about: countOfScene(learn, s), icon: <Cover art={s.art} className="uicon" size={24} /> }] : [];
  });
  return (
    <>
      {recent.length ? (
        <section>
          <h2 className="ca-h2 first">{scenes.recent}</h2>
          <div className={cx('ca-recent', recent.length === 1 && 'one')}>
            {recent.map((x) => <Link key={x.to} to={x.to}>{x.icon}<span className="ca-grow"><strong><Zh>{x.name}</Zh></strong><small>{x.about}</small></span></Link>)}
          </div>
        </section>
      ) : null}
      {SHELVES.map((shelf) => {
        const list = SCENES.filter((s) => s.shelf === shelf), alone = list.length === 1;
        return (
          <section key={shelf}>
            {/* 只有一个场景的一栏（基本功），栏名写它什么时候用得上，不跟场景重名 */}
            <h2 className="ca-h2">{alone ? scenes.shelfAnywhere : shelf}</h2>
            <div className="ca-grid">
              {list.map((s) => {
                // 价格、片假名这些藏在「基本功」里，光看名字想不到
                const inside = alone ? s.units.filter((u) => UNITS[u].bank).map((u) => UNITS[u].name).join(' · ') : '';
                return (
                  <Link key={s.no} className={cx('ca-scenecard', inside && 'more')} to={`/scene/${s.no}`}>
                    <Cover art={s.art} size={32} />
                    <span className="ca-grow"><strong>{s.name}</strong><small>{inside ? <Zh>{inside}</Zh> : countOfScene(learn, s)}</small></span>
                    <ChevronRight size={20} aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

/** 场景、对话先各列几个，句子要在第一屏附近就看得到 */
const FIRST = 3, STEP = 20;
function Results({ text, clear }: { text: string; clear: () => void }) {
  const learn = useLearn(), one = useOne();
  const slow = useDeferredValue(text);
  const ts = useMemo(() => terms(slow), [slow]);
  const [index, setIndex] = useState<Index | null>(null), [failed, setFailed] = useState(false), [again, setAgain] = useState(0);
  useEffect(() => {
    let on = true;
    setFailed(false);
    getIndex().then((x) => on && setIndex(x), () => on && setFailed(true));
    return () => { on = false; };
  }, [again]);

  const named = useMemo(() => findUnits(ts), [ts]), clips = useMemo(() => findClips(ts), [ts]);
  const lines = useMemo(() => (index ? findLines(index, ts, named) : []), [index, ts, named]);
  const units = useMemo(() => {
    const n = new Map<string, number>();
    for (const r of lines) n.set(unitOf(r[0]), (n.get(unitOf(r[0])) ?? 0) + 1);
    // 只是哪段对话的标题对上了的，那段对话自己会列出来。一样相关时，句子里提到得多的在前
    return named.filter((u) => !u.clip).sort((a, b) => b.score - a.score || (n.get(b.head.id) ?? 0) - (n.get(a.head.id) ?? 0));
  }, [named, lines]);
  const [allUnits, setAllUnits] = useKept('caUnits', false), [allClips, setAllClips] = useKept('caClips', false), [more, setMore] = useKept('caMore', STEP);
  const was = useRef(slow);
  useEffect(() => { if (was.current !== slow) { was.current = slow; setAllUnits(false); setAllClips(false); setMore(STEP); one.stop(); } });
  // 先把前几句所在的小节读好，点喇叭时不用等
  useEffect(() => { const t = setTimeout(() => void warm(lines.slice(0, 8).map((r) => unitOf(r[0]))), 700); return () => clearTimeout(t); }, [lines]);

  const say = scenes.search;
  const none = index && !units.length && !lines.length && !clips.length;
  const shown = allUnits ? units : units.slice(0, FIRST), shownClips = allClips ? clips : clips.slice(0, FIRST);
  return (
    <div className="ca-results">
      <p className="vh" role="status">{index ? say.found(units.length, lines.length) : ''}</p>
      {none ? tooShort(ts) ? <p className="muted">{say.oneMore}</p> : <Empty to="/scenes" label={common.toScenes} onGo={clear}>{say.none(slow)}</Empty> : null}
      {units.length ? (
        <section>
          <h2 className="ca-h2 first">{say.places}</h2>
          <div className="ca-list">
            {shown.map((u) => (
              <UnitRow key={u.head.id} head={u.head} sub={u.head.canDo} status={countText(learn, u.head)} />
            ))}
          </div>
          {units.length > shown.length ? <Btn kind="text" onClick={() => setAllUnits(true)}>{common.showMore}</Btn> : null}
        </section>
      ) : null}
      {clips.length ? (
        <section>
          <h2 className="ca-h2">{say.clips}</h2>
          <div className="ca-list">{shownClips.map((c) => <ClipRow key={c.id} c={c} ids={clips.map((x) => x.id)} />)}</div>
          {clips.length > shownClips.length ? <Btn kind="text" onClick={() => setAllClips(true)}>{common.moreClips(clips.length - shownClips.length)}</Btn> : null}
        </section>
      ) : null}
      {failed ? (
        <section role="alert"><h2 className="ca-h2">{say.lines}</h2><p className="muted">{say.linesFailed}</p><Btn small style={{ marginTop: 10 }} onClick={() => setAgain((x) => x + 1)}>{common.retry}</Btn></section>
      ) : !index ? <Loading /> : lines.length ? (
        <section>
          <h2 className="ca-h2">{say.lines}</h2>
          <div className="ca-list">
            {lines.slice(0, more).map((r) => <LineRow key={`${r[0]}:${r[1]}`} r={r} one={one} speed={learn.prefs.speed} kana={learn.prefs.kana} />)}
          </div>
          {lines.length > more ? <Btn kind="secondary" wide style={{ marginTop: 14 }} onClick={() => setMore(more + STEP)}>{common.showMore}</Btn> : null}
        </section>
      ) : units.length && tooShort(ts) ? <p className="muted ca-wait">{say.oneMore}</p> : null}
    </div>
  );
}

/** 一句。喇叭放这一句；点文字去它在的地方：对话里从那一句放起，常用句、题 */
const FROM: Record<string, string> = { phrase: scenes.search.inPhrases, test: scenes.search.inQuiz };
function LineRow({ r, one, speed, kana }: { r: SearchRow; one: ReturnType<typeof useOne>; speed: number; kana: boolean }) {
  const [id, i, ja, zh, read] = r, k = `ca:${id}:${i}`, { kind, to } = placeOf([id, i]), open = kind === 'clip' ? () => openFrom([id], id, i) : undefined;
  return (
    <div className="ca-lineresult">
      <HornBtn one={one} k={k} ja={ja} onClick={() => void one.tap(k, () => rowSound(id, i, speed))} />
      <GoRow className="ca-grow" to={to} onGo={open}>
        <span><small>{UNITS[unitOf(id)].name}{FROM[kind] ? ` · ${FROM[kind]}` : ''}</small><strong><Ja p={{ ja, ruby: read.includes('{') ? read : undefined }} kana={kana} /></strong><span className="zh"><Zh>{zh}</Zh></span></span>
      </GoRow>
      <Link className="ca-golink" to={to} onGo={open} tabIndex={-1} aria-label={scenes.search.openLine(ja)}><ChevronRight size={20} aria-hidden="true" /></Link>
    </div>
  );
}
