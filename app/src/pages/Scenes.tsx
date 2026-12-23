/** 场景目录 + 搜索 */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { SCENES, sceneOf, SHELVES, UNITS, unitOf, type SearchRow } from '../content';
import { progress } from '../engine';
import { replace, usePath } from '../router';
import { clipName } from '../steps/practice-rules';
import { useLearn } from '../store';
import { Btn, Cover, IconBtn, Ja, Link, UnitIcon, Zh } from '../ui';
import { cx, Empty, GoRow, HornBtn, rowSound, UnitRow, unitStatus, useKeepScroll, useKept, useOne, warm } from './ca-kit';
import { findLines, findUnits, getIndex, placeOf, terms, tooShort, unitsByLines, type Index } from './ca-search';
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
        <h1 className="h1">场景</h1>
        <form className="ca-search" role="search" onSubmit={(e) => { e.preventDefault(); box.current?.blur(); }}>
          <Search size={20} aria-hidden="true" />
          <input ref={box} type="search" enterKeyHint="search" autoComplete="off" aria-label="搜索场景和句子" placeholder="想办的事，或听到的一句话" value={text}
            onChange={(e) => { setText(e.target.value); if (!(e.nativeEvent as InputEvent).isComposing) setQ(e.target.value); }}
            onCompositionEnd={(e) => setQ(e.currentTarget.value)} />
          {text ? <IconBtn label="清空" onClick={() => { type(''); box.current?.focus(); }}><X size={20} /></IconBtn> : null}
        </form>
      </div>
      {q.trim() ? <Results text={q.trim()} clear={() => type('')} /> : <Catalog />}
    </main>
  );
}

/** 最后一栏只有「基本功」一个场景，栏名写它什么时候用得上，不跟场景重名 */
const SHELF_NAME: Record<string, string> = { 基本功: '哪里都用得上' };
function Catalog() {
  const learn = useLearn();
  const recent = learn.recent.filter((id) => UNITS[id] && progress(learn, UNITS[id]).started).slice(0, 3);
  return (
    <>
      {recent.length ? (
        <section>
          <h2 className="ca-h2 first">最近练的</h2>
          <div className={cx('ca-recent', recent.length === 1 && 'one')}>
            {recent.map((id) => (
              <Link key={id} to={`/unit/${id}`}>
                <UnitIcon head={UNITS[id]} />
                <span className="ca-grow"><strong><Zh>{UNITS[id].name}</Zh></strong><small>{unitStatus(learn, UNITS[id])}</small></span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
      {SHELVES.map((shelf) => (
        <section key={shelf}>
          <h2 className="ca-h2">{SHELF_NAME[shelf] ?? shelf}</h2>
          <div className="ca-grid">
            {SCENES.filter((s) => s.shelf === shelf).map((s) => {
              const n = s.units.filter((id) => progress(learn, UNITS[id]).started).length;
              return (
                <Link key={s.no} className="ca-scenecard" to={`/scene/${s.no}`}>
                  <Cover art={s.art} size={32} />
                  <span className="ca-grow"><strong>{s.name}</strong><small>{s.units.length} 节{n ? <b>练过 {n} 节</b> : null}</small></span>
                  <ChevronRight size={20} aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

const FIRST_UNITS = 5, STEP = 20;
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

  const named = useMemo(() => findUnits(ts), [ts]);
  const lines = useMemo(() => (index ? findLines(index, ts, named) : []), [index, ts, named]);
  const units = useMemo(() => {
    const n = new Map<string, number>();
    for (const r of lines) n.set(unitOf(r[0]), (n.get(unitOf(r[0])) ?? 0) + 1);
    // 一样相关时，台词里提到得多的在前
    return [...[...named].sort((a, b) => b.score - a.score || (n.get(b.head.id) ?? 0) - (n.get(a.head.id) ?? 0)), ...unitsByLines(lines, named)];
  }, [named, lines]);
  const [allUnits, setAllUnits] = useKept('caUnits', false), [more, setMore] = useKept('caMore', STEP);
  const was = useRef(slow);
  useEffect(() => { if (was.current !== slow) { was.current = slow; setAllUnits(false); setMore(STEP); one.stop(); } });
  // 先把前几句所在的小节读好，点喇叭时不用等
  useEffect(() => { const t = setTimeout(() => void warm(lines.slice(0, 8).map((r) => unitOf(r[0]))), 700); return () => clearTimeout(t); }, [lines]);

  /** 小节名和说明里都没有，是哪段对话的标题对上了。只听类没听过的，标题会露答案，不写 */
  const sub = (u: (typeof units)[number]) => (u.lines ? `${sceneOf(u.head.id)?.name}，有 ${u.lines} 句提到` : !u.clip ? u.head.canDo : clipName(learn, u.head, u.clip) === u.clip.title ? `对话：${u.clip.title}` : '有一段对话提到');
  const none = index && !units.length && !lines.length;
  const shown = allUnits ? units : units.slice(0, FIRST_UNITS);
  return (
    <div className="ca-results">
      <p className="vh" role="status">{index ? `找到 ${units.length} 个小节，${lines.length} 句` : ''}</p>
      {none ? tooShort(ts) ? <p className="muted">再打一个字，就能搜句子</p> : <Empty to="/scenes" label="看全部场景" onGo={clear}>{`没有「${slow}」，换个短一点的词试试`}</Empty> : null}
      {units.length ? (
        <section>
          <h2 className="ca-h2 first">相关小节</h2>
          <div className="ca-list">
            {shown.map((u) => (
              <UnitRow key={u.head.id} head={u.head} sub={sub(u)} />
            ))}
          </div>
          {units.length > shown.length ? <Btn kind="text" onClick={() => setAllUnits(true)}>再看 {units.length - shown.length} 节</Btn> : null}
        </section>
      ) : null}
      {failed ? (
        <section role="alert"><h2 className="ca-h2">相关句子</h2><p className="muted">句子没加载出来，看看网络再试</p><Btn small style={{ marginTop: 10 }} onClick={() => setAgain((x) => x + 1)}>再试一次</Btn></section>
      ) : !index ? <p className="muted ca-wait">加载中…</p> : lines.length ? (
        <section>
          <h2 className="ca-h2">相关句子</h2>
          <div className="ca-list">
            {lines.slice(0, more).map((r) => <LineRow key={`${r[0]}:${r[1]}`} r={r} one={one} speed={learn.prefs.speed} kana={learn.prefs.kana} />)}
          </div>
          {lines.length > more ? <Btn kind="secondary" wide style={{ marginTop: 14 }} onClick={() => setMore(more + STEP)}>再看一些</Btn> : null}
        </section>
      ) : units.length && tooShort(ts) ? <p className="muted ca-wait">再打一个字，就能搜句子</p> : null}
    </div>
  );
}

/** 一句。喇叭放这一句；点文字去它在的地方：对话、常用说法、自测 */
const FROM = { clip: '', phrase: '，常用说法', test: '，自测' };
function LineRow({ r, one, speed, kana }: { r: SearchRow; one: ReturnType<typeof useOne>; speed: number; kana: boolean }) {
  const [id, i, ja, zh, read] = r, k = `ca:${id}:${i}`, { kind, to } = placeOf(r);
  return (
    <div className="ca-lineresult">
      <HornBtn one={one} k={k} ja={ja} onClick={() => void one.tap(k, () => rowSound(id, i, speed))} />
      <GoRow className="ca-grow" to={to}>
        <span><small>{UNITS[unitOf(id)].name}{FROM[kind]}</small><strong><Ja p={{ ja, ruby: read.includes('{') ? read : undefined }} kana={kana} /></strong><span className="zh"><Zh>{zh}</Zh></span></span>
      </GoRow>
      <Link className="ca-golink" to={to} tabIndex={-1} aria-label={`打开：${ja}`}><ChevronRight size={20} aria-hidden="true" /></Link>
    </div>
  );
}
