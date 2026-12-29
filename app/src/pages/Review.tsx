/**
 * 复习 /review（docs/裁决.md 132）。从上到下：
 *   今天的事，一个绿键：几个单词、几句话，大约几分钟。做完了、今天没有、头一天，各写各的（ReviewToday.ts）。
 *   为什么做：单词、句子各掌握多少，怎么算掌握。
 *   他自己收来的句子：没听懂的、收藏的、手动添加的，按事分，写着哪天再来。今天要考的，中文先不写：不把答案摆在题下面，点开还是看得见。
 *   再下面是收藏的词和说法、对话。
 * ?add=日文 直接打开「手动添加」
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Plus, Volume2 } from 'lucide-react';
import { playOne, rateNow, say, stopAll, useCanSay, usePlaying, useSaying, whyFailed } from '../audio';
import { common, due as today, progress, quiz, review as words } from '../copy';
import { headOf } from '../engine';
import { dayNo } from '../engine/day';
import { FLAGS } from '../flags';
import { homeOf } from '../play/list';
import { useProgress, type Bar, type Progress } from '../progress';
import { idOf, noteOf } from '../review/cards';
import { plainFace, rubyOf } from '../review/face';
import { heapsIn, type Heap, type Item, type Tab } from '../review/list';
import { voiceAt, type Voice } from '../review/show';
import { go, replace, usePath } from '../router';
import { Wave } from '../steps/Bits';
import { spoken } from '../steps/ear';
import { useLearn, useMem, type MemBox } from '../store';
import type { Learn } from '../types';
import { Btn, Ja, Pix, toast, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { find, keyOf, type Vocab } from '../vocab';
import { nameAt } from '../world';
import { spotOf } from '../world/things';
import { cx, useKept, useKeepScroll } from './ca-kit';
import ReviewAdd from './ReviewAdd';
import ReviewItem from './ReviewItem';
import { memId, ownIn, whenOf } from './ReviewList';
import { isBare } from './ReviewOwn';
import { countOf, stockOf, type Count } from './ReviewStock';
import { nextIn, topOf, type Top } from './ReviewToday';
import './Review.css';

/** 一件事先给几条 */
const FEW = 5;
/** 等这么久内容还没读到（毫秒），就先照记录写 */
const SLOW = 1000;
/** 今天是第几天。开着不关、跨过换天的时候（早上 4 点），自己换过去；切走了再回来，也看一眼 */
function useDay(): number {
  const [day, set] = useState(() => dayNo(Date.now()));
  useEffect(() => {
    const look = () => set(dayNo(Date.now())), t = setInterval(look, 30000); document.addEventListener('visibilitychange', look); addEventListener('pageshow', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); removeEventListener('pageshow', look); };
  }, []);
  return day;
}

interface Seen { learn: Learn; mem: MemBox; day: number; count: Count; vocab: Vocab | null; today: ReadonlySet<string>; soon: ReadonlySet<string> }
const NONE: ReadonlySet<string> = new Set();
/** 上一回看到的：做完一组回来，不用从头等 */
let last: Seen | null = null;
/** 今天几个，单子上每句哪天来。known：单子上哪几句今天要考，知道了没有；sure：数准了；还没读到的那一下，字先不露（地方占着），不先写一个数再改口 */
function useStock(learn: Learn, mem: MemBox, day: number) {
  const [seen, setSeen] = useState<Seen | null>(last), [slow, setSlow] = useState(false), rough = useMemo(() => countOf(null, learn, mem, day), [learn, mem, day]);
  useEffect(() => {
    let on = true; const read = async () => {
      const [a, b] = await Promise.all([stockOf(learn, mem, day), stockOf(learn, mem, day + 1)]), has = (s: typeof a) => new Set(s.lines ? [...s.lines.own.due, ...s.lines.own.away] : []);
      if (on) setSeen(last = { learn, mem, day, count: countOf(a, learn, mem, day), vocab: a.vocab, today: has(a), soon: has(b) });
    }, again = () => void read(); void read(); addEventListener('online', again); return () => { on = false; removeEventListener('online', again); };
  }, [learn, mem, day]);
  useEffect(() => { const t = setTimeout(() => setSlow(true), SLOW); return () => clearTimeout(t); }, []);
  const now = seen?.learn === learn && seen.mem === mem && seen.day === day ? seen : null;
  // 照记录数的只会多、不会少：它说没有，就是没有
  return { count: now?.count ?? rough, sure: !!now || slow || !(rough.words + rough.lines), known: !!seen || slow, today: seen?.today ?? NONE, soon: seen?.soon ?? NONE, vocab: seen?.vocab ?? null };
}

export default function Review() {
  const path = usePath(), query = new URLSearchParams(path.split('?')[1] ?? ''), learn = useLearn(), mem = useMem(), day = useDay(), stock = useStock(learn, mem, day), { count } = stock, p = useProgress(count);
  const next = useMemo(() => nextIn(learn, mem, day), [learn, mem, day]), top = topOf({ ...count, mins: p.due.mins, did: p.due.state === 'done', next, any: Object.keys(mem.items).length > 0 });
  const items = useMemo(() => ownIn(learn, mem, Date.now()), [learn, mem, day]), of = (t: Tab) => items.filter((x) => x.tab === t), lines = of('line'), kept = { word: of('word'), talk: of('talk') }; // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState<{ key: string; line?: string } | null>(null), [add, setAdd] = useState<string | null>(() => query.get('add'));
  useKeepScroll();
  useEffect(() => { if (query.has('add')) replace('/review'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** 哪天再来：句子照它自己；收藏的词，在 2000 个里、学过的才有 */
  const when = (x: Item): number | null => {
    if (x.off || x.tab === 'talk') return null; if (x.tab === 'line') return whenOf(memId(learn, x), mem, day, stock.today, stock.soon);
    const n = noteOf(learn, x.key), w = n && stock.vocab && find(stock.vocab, { id: n.id.replace(/^w:/, ''), read: n.read ?? n.ja, zh: n.zh }), m = w && mem.items[keyOf(w.id)]; return m && !m.off ? Math.max(0, m.due - day) : null;
  };
  const list = { known: stock.known, when, onOpen: (x: Item) => { stopAll(); setOpen(x); } };
  return (
    <main className="page rv">
      <header className="rv-top"><h1>{words.title}</h1></header>
      <TopCard top={top} sure={stock.sure} />
      {top.state === 'empty' ? null : <Goal p={p} />}
      <section className="rv-own">
        <div className="rv-head"><div><h2 className="rv-name">{today.own.title}</h2>{lines.length ? <p><Zh>{today.own.about}</Zh></p> : null}</div><Btn small onClick={() => setAdd('')}><Plus size={18} aria-hidden="true" />{words.add}</Btn></div>
        {lines.length ? <Heaps items={lines} tab="line" {...list} /> : <div className="box rv-empty"><p><Zh>{words.empty}</Zh></p><Btn wide onClick={() => go('/')}>{words.listen}</Btn></div>}
      </section>
      {(['word', 'talk'] as const).map((t) => (kept[t].length ? <section key={t}><h2 className="rv-name">{words.tabs[t]}</h2><Heaps items={kept[t]} tab={t} {...list} /></section> : null))}
      {add !== null ? <ReviewAdd ja={add} onClose={() => setAdd(null)} onOpen={(k) => { setAdd(null); setOpen({ key: k }); }} /> : null}
      {open ? <ReviewItem key={`${open.key} ${open.line}`} id={open.key} line={open.line} onClose={() => setOpen(null)} onOpen={(key) => setOpen({ key })} /> : null}
    </main>
  );
}

/** 「286 个单词、」不拆开：折行折在两样中间 */
const Title = ({ children }: { children: string }) => <>{children.split(/(\d+ 个[^、]+、?)/).map((x, i) => (i % 2 ? <span key={i} className="rv-one">{x}</span> : <Zh key={i}>{x}</Zh>))}</>;
/** 今天的事。有要复习的，绿键是「开始复习」；头一天是「去学单词」；做完了、今天没有的，没有键：到这儿就完了 */
function TopCard({ top, sure }: { top: Top; sure: boolean }) {
  const { state, title, small } = top, start = state === 'due', learn = state === 'empty' && FLAGS.words;
  return (
    <section className="box rv-start" {...useSettle(state)}>
      <Pix name={state === 'done' ? 'wen-done' : 'wen-read'} size={88} />
      <div className={cx('rv-today', !sure && 'wait')}><h2><Title>{title}</Title></h2>{small.map((x) => <p key={x}><Zh>{x}</Zh></p>)}</div>
      {start ? <Btn kind="primary" big wide onClick={() => go('/review/go')}>{today.start}</Btn> : learn ? <Btn kind="primary" big wide onClick={() => go('/words')}>{today.go}</Btn> : null}
    </section>
  );
}

/** 为什么做：掌握了几个，怎么算掌握。条画成两截，深的是已掌握，浅的到学过的（progress/sum.ts 的 Bar）：头一个多星期怎么练，已掌握都是 0。没学过的那一样不摆 */
function Goal({ p }: { p: Progress }) {
  const rows = [{ name: common.names.vocab, bar: p.words }, { name: common.names.sentences, bar: p.lines }].filter((x) => x.bar.seen);
  return (
    <section className="box rv-goal">
      {rows.map(({ name, bar }) => <div key={name}><b>{name}</b><span><i className="known" aria-hidden="true" />{progress.known(bar.known, bar.all)}</span><span><i aria-hidden="true" />{common.names.learning} {bar.learning}</span><Line bar={bar} /></div>)}
      <p><Zh>{progress.about}</Zh></p>
    </section>
  );
}
const Line = ({ bar: { known, seen, all } }: { bar: Bar }) => <span className="rv-bar" aria-hidden="true"><i style={{ width: `${(seen / all) * 100}%` }} />{known ? <i className="known" style={{ width: `${(known / all) * 100}%` }} /> : null}</span>;

/** 没收藏过的几句，字在内容文件里，要用的时候才读 */
const texts = new Map<string, Voice>();
function useText(line: string | undefined): Voice | null {
  const [, set] = useState(0), got = line ? texts.get(line) : undefined;
  useEffect(() => { if (!line || got) return; let on = true; voiceAt(line).then((x) => { if (x) { texts.set(line, x.p); if (on) set((n) => n + 1); } }, () => {}); return () => { on = false; }; }, [line, got]);
  return got ?? null;
}
const titleOf = (h: Pick<Heap, 'scene' | 'unit'>) => (h.scene === null ? words.mine : nameAt(h.scene, h.unit));

interface List { known: boolean; when(x: Item): number | null; onOpen(x: Item): void }
/** 一样东西的几件事，一件一堆，名字点了收起、打开。先打开哪几堆，照 review/list.ts */
function Heaps({ items, tab, known, when, onOpen }: List & { items: Item[]; tab: Tab }) {
  const [all, setAll] = useKept<string[]>(`rvAll-${tab}`, []), [flip, setFlip] = useKept<string[]>(`rvFlip-${tab}`, []), heaps = useMemo(() => heapsIn(items, tab), [items, tab]);
  const turn = (h: string) => setFlip(flip.includes(h) ? flip.filter((x) => x !== h) : [...flip, h]);
  return <>{heaps.map((h) => {
    const on = h.open !== flip.includes(h.id), more = !all.includes(h.id) && h.items.length > FEW + 1, xs = more ? h.items.slice(0, FEW) : h.items, name = titleOf(h);
    return (
      <section key={h.id} className={cx('rv-heap', on && 'on')}><h3><button type="button" aria-expanded={on} onClick={() => turn(h.id)}><span><Zh>{name}</Zh></span><ChevronDown size={20} aria-hidden="true" /></button></h3>
        {on ? <div className="box">
          {xs.map((x, i) => <Row key={x.id} x={x} known={known} when={when(x)} label={words.aria.row(name, i + 1)} onOpen={() => onOpen(x)} />)}
          {more ? <button type="button" className="rv-more" onClick={() => setAll([...all, h.id])}>{common.showMore}</button> : null}
        </div> : null}
      </section>
    );
  })}</>;
}

/** 一段对话的小图：长对话有它自己的，跟播放页一样 */
const iconOf = (clip: string): string => spotOf(clip, homeOf(clip));
/**
 * 一条：点喇叭放，点别处打开。右边是哪天再来，今天的中文先不写；还不知道哪天的那一下也不写，不先闪一下答案。没听懂的有小签，后来听懂了的换成「听懂了」。
 * 日文还没有的（isBare）只有中文，写着未填日文，没有喇叭
 */
function Row({ x, known, when, label, onOpen }: { x: Item; known: boolean; when: number | null; label: string; onOpen(): void }) {
  const learn = useLearn(), playing = usePlaying(), saying = useSaying(), speaks = useCanSay(), k = `rv:${x.id}`, on = playing === k || saying === k, talk = x.tab === 'talk', head = talk ? headOf(idOf(x.key)) : undefined;
  const n = x.key[0] === 'n' && !x.line ? noteOf(learn, x.key) : undefined, bare = !!n && isBare(n), far = useText(x.line), face = n && n.kind !== 'line' ? plainFace(n) : null;
  const text: Pick<Voice, 'ja' | 'zh' | 'ruby'> | null = face ? { ja: face.ja, zh: face.zh ?? '', ruby: rubyOf(n!) } : n ? { ja: n.ja, zh: n.zh, ...(n.ruby ? { ruby: n.ruby } : {}) } : far;
  const tag = bare ? <em className="ca-lost bare">{words.bare.tag}</em> : x.missed === 'ear' && !x.off ? <em className={cx('ca-lost', x.mended && 'ok')}>{(x.mended ? words.mended : words.tags).ear}</em> : null, mute = !!n && !n.from.recording && (bare || !speaks), zh = when === 0 || !known ? '' : text?.zh ?? '';
  const hear = async () => {
    if (on) { stopAll(); return; }
    // 收藏的有录音，点了马上放；没收藏的要先读内容
    const said = n ? { ja: n.ja, recording: n.from.recording, kana: n.read ?? n.ja } : far ?? (x.line ? (await voiceAt(x.line).catch(() => null))?.p : null);
    const ok = !said ? false : said.recording ? await playOne(said.recording, { key: k, rate: rateNow() }) : await say(spoken(said), k), why = ok ? null : whyFailed(); if (!said) toast(common.failed); else if (why) toast(why);
  };
  return (
    <div className={cx('rv-row', on && 'on', x.off && !bare && 'off')}>
      {talk ? <Pix name={iconOf(idOf(x.key))} size={36} /> : mute ? <span className="rv-horn" /> : <button type="button" className="rv-horn" aria-label={`${common.play}：${label}`} onClick={() => void hear()}><span><Volume2 size={22} aria-hidden="true" /></span></button>}
      <button type="button" className="rv-open" aria-label={head || text ? undefined : label} onClick={onOpen}>
        {head ? <b className="grow"><Zh>{head.s ?? head.title}</Zh></b> : !text ? <Wave ja={'あ'.repeat(x.len)} on={on} />
          : bare ? <b className="grow"><Zh>{text.zh}</Zh>{tag}</b>
          : <span className="grow rv-text">{/* 自己收的词、说法，一律标读音：记的就是怎么念 */}<Ja p={text} kana={learn.prefs.kana || !!face} />{zh || tag || n?.where ? <small>{zh ? <Zh>{zh}</Zh> : null}{n?.where ? <span className="rv-where"><Zh>{n.where}</Zh></span> : null}{tag}</small> : null}</span>}
        {when !== null ? <em className="rv-day" data-now={when === 0 || undefined}>{quiz.day(when)}</em> : null}
      </button>
    </div>
  );
}
