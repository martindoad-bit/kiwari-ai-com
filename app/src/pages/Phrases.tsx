/** 常用句：对方会怎么说、可以怎么答。每一句都能放、能记下来 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ListVideo, Square } from 'lucide-react';
import { preload } from '../audio';
import { UNITS } from '../content';
import { common, unit as copy } from '../copy';
import { back, usePath } from '../router';
import { useLearn } from '../store';
import type { Phrase, Unit, Variant } from '../types';
import { Btn, Failed, LevelTag, Loading, Task, toast, Words } from '../ui';
import { useUnit } from '../useUnit';
import { cx, Empty, Horn, KeepIcon, Missing, phraseNote, SayRow, Toggles, useKept, useOne, type One } from './ca-kit';
import './Phrases.css';

const words = copy.phrasePage;
/** key、i：「1.1-Q1」的第几句问法，「1.1-Q1/r」的第几句答法。搜索点进来、记进学习本都用它。id 是两个连起来 */
interface Item { id: string; key: string; i: number; p: Phrase | Variant }
interface Tab { key: string; name: string; hint: string; rows: Item[]; replies: Item[] }
function tabsOf(u: Unit): Tab[] {
  const list = <T extends Phrase>(key: string, ps: T[]) => ps.map((p, i) => ({ id: `${key}/${i}`, key, i, p }));
  const out: Tab[] = u.asks.map((a) => ({ key: a.id, name: a.intent, hint: words.theirs, rows: list(a.id, a.variants).filter((x) => !x.p.off).sort((x, y) => x.p.lv - y.p.lv), replies: list(`${a.id}/r`, a.replies) }));
  if (u.say.length) out.push({ key: `${u.id}-say`, name: words.mine, hint: words.mineAbout, rows: list(`${u.id}-say`, u.say), replies: [] });
  if (u.keywords.length) out.push({ key: `${u.id}-keywords`, name: words.keywords, hint: words.keywordsAbout, rows: list(`${u.id}-keywords`, u.keywords), replies: [] });
  return out;
}

export default function Phrases({ id }: { id: string }) {
  const head = UNITS[id], { unit, failed, retry } = useUnit(head ? id : null);
  if (!head) return <Missing />;
  const close = () => back(`/unit/${id}`);
  if (unit) return <Page unit={unit} close={close} />;
  return <Task title={words.title} sub={head.name} closeIcon="back" onClose={close}>{failed ? <Failed retry={retry} /> : <Loading />}</Task>;
}

function Page({ unit, close }: { unit: Unit; close: () => void }) {
  const learn = useLearn(), one = useOne(), { prefs } = learn;
  const tabs = useMemo(() => tabsOf(unit), [unit]);
  /** 从搜索点进来的那一句 */
  const from = new URLSearchParams(usePath().split('?')[1] ?? '').get('at');
  const [picked, pick] = useKept('caTab', (tabs.find((t) => [...t.rows, ...t.replies].some((r) => r.id === from)) ?? tabs[0])?.key ?? '');
  const tab = tabs.find((t) => t.key === picked) ?? tabs[0];
  /** 关了「中文」以后，点过的句子：读音和中文都给，留着不收 */
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  /** 连着放时放到哪一句。先放上面的，再放「可以这样答」 */
  const [all, setAll] = useState<string | null>(null);
  const items = useMemo(() => (tab ? [...tab.rows, ...tab.replies].filter((r) => r.p.recording) : []), [tab]);
  const run = useRef(0), bar = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null);
  const speed = useRef(prefs.speed);
  speed.current = prefs.speed;

  const halt = () => { run.current++; setAll(null); };
  useEffect(() => () => { run.current++; }, []);
  useEffect(() => { bar.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [tab?.key]);
  useEffect(() => { const t = setTimeout(() => preload(items.map((r) => r.p.recording!)), 500); return () => clearTimeout(t); }, [items]);
  // 连着放时，正在放的那句一直看得到
  const show = (id: string | null, block: ScrollLogicalPosition) => { if (id) list.current?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block }); };
  useEffect(() => show(all, 'nearest'), [all]);
  useEffect(() => show(from, 'center'), [from]);

  if (!tab) return <Task title={words.title} sub={unit.name} closeIcon="back" onClose={close}><Empty to={`/unit/${unit.id}`} label={common.back} onGo={close}>{words.empty}</Empty></Task>;

  const playAll = async () => {
    const me = ++run.current;
    let bad = 0;
    for (const { id, p } of items) {
      setAll(id);
      const r = await one.run(`ca:${id}`, () => ({ recording: p.recording!, rate: speed.current }));
      if (run.current !== me) return;
      if (r === 'cut') break;
      if (r === 'failed') { toast(++bad > 1 ? common.sound.failed : common.sound.skipLine); if (bad > 1) break; }
      if (r === 'done') bad = 0;
      await new Promise((ok) => setTimeout(ok, 550));
      if (run.current !== me) return;
    }
    setAll(null);
  };
  const tap = ({ id, p }: Item) => { halt(); setOpened(new Set(opened).add(id)); void one.tap(`ca:${id}`, () => ({ recording: p.recording!, rate: speed.current })); };
  const change = (k: string) => { if (k === tab.key) return; halt(); one.stop(); pick(k); };
  const arrows = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const n = (tabs.indexOf(tab) + step + tabs.length) % tabs.length;
    change(tabs[n].key);
    bar.current?.querySelectorAll<HTMLElement>('[role=tab]')[n]?.focus();
  };
  const row = (r: Item) => <Row key={r.id} r={r} now={all === r.id} here={from === r.id} one={one} kana={prefs.kana || opened.has(r.id)} zh={prefs.zh || opened.has(r.id)} onSay={() => tap(r)} />;

  return (
    <Task title={words.title} sub={unit.name} closeIcon="back" onClose={close}
      foot={items.length > 1 ? <Btn kind={all === null ? 'primary' : 'secondary'} wide onClick={() => { if (all === null) void playAll(); else { halt(); one.stop(); } }}>
        {all === null ? <><ListVideo size={20} aria-hidden="true" />{words.playAll}</> : <><Square size={16} fill="currentColor" aria-hidden="true" />{words.stop(items.findIndex((r) => r.id === all) + 1, items.length)}</>}
      </Btn> : undefined}>
      {tabs.length > 1 ? (
        <div className="ca-tabs" role="tablist" aria-label={words.asksLabel} ref={bar} onKeyDown={arrows}>
          {tabs.map((t) => <button key={t.key} type="button" role="tab" id={`ca-tab-${t.key}`} aria-controls="ca-panel" aria-selected={t === tab} tabIndex={t === tab ? 0 : -1} onClick={() => change(t.key)}>{t.name}</button>)}
        </div>
      ) : null}
      <div id="ca-panel" role={tabs.length > 1 ? 'tabpanel' : undefined} aria-labelledby={tabs.length > 1 ? `ca-tab-${tab.key}` : undefined} className="ca-phrases" key={tab.key} ref={list}>
        <div className="ca-phrasehead"><p>{tabs.length > 1 ? tab.hint : `${tab.name}：${tab.hint}`}</p><Toggles onZh={() => setOpened(new Set())} /></div>
        <div className="ca-list">{tab.rows.map(row)}</div>
        {tab.replies.length ? <><h2 className="ca-h2">{words.replies}</h2><div className="ca-list">{tab.replies.map(row)}</div></> : null}
      </div>
    </Task>
  );
}

/** now：连着放时轮到这一句；here：从搜索点进来的就是这一句。关键词没有录音，只看，也不能记（学习本里的每一条都要能放） */
function Row({ r: { id, key, i, p }, now, here, one, kana, zh, onSay }: { r: Item; now: boolean; here: boolean; one: One; kana: boolean; zh: boolean; onSay: () => void }) {
  const tag = 'lv' in p ? <LevelTag lv={p.lv} /> : null, k = `ca:${id}`, on = one.playing === k;
  if (!p.recording) return <div className={cx('line ca-phrase', here && 'here')} data-id={id}><Words p={p} kana={kana} zh={zh} /></div>;
  return (
    <div className={cx('ca-phrase', (on || now) && 'on', here && 'here')} data-id={id}>
      <SayRow id={id} className="line" onSay={onSay}>
        <span className="ca-left"><Horn one={one} k={k} />{tag}</span>
        <span className="vh">{(on ? common.stopHear : common.hear)('')}</span>
        <Words p={p} kana={kana} zh={zh} />
      </SayRow>
      <KeepIcon note={phraseNote(key, i, p)} />
    </div>
  );
}
