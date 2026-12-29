/**
 * 复习 /review（docs/裁决.md 132）。从上到下：
 *   今天的事，一个绿键：几个单词、几句话，大约几分钟。做完了、今天没有、头一天，各写各的（ReviewToday.ts）。一天最多一百个，排不下的写明还有几个（progress 的 todays）；做完了还想做，能再来一组。
 *   为什么做：单词、句子各掌握多少，怎么算掌握。都没学过的（只有自己收来的句子）不出：没有数，光剩一段规矩。
 *   他自己收来的句子：没听懂的、没说出来的、收藏的、手动添加的，按事分，写着哪天再来。今天要考的，答案先不写：考听的不写中文，考说的不写日文，点开还是看得见。
 *   再下面是收藏的词和说法、对话。
 * ?add=日文 直接打开「手动添加」
 */
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Plus, Volume2 } from 'lucide-react';
import { common, due as today, progress, quiz, review as words } from '../copy';
import { headOf } from '../engine';
import { FLAGS } from '../flags';
import { homeOf } from '../play/list';
import { todays, useProgress, type Progress } from '../progress';
import { Bar, QuietBtn, useDay, useQuiet, useSound, type Sound } from '../quiz';
import { idOf, noteOf } from '../review/cards';
import { plainFace, rubyOf } from '../review/face';
import { heapsIn, type Heap, type Tab } from '../review/list';
import { voiceAt, type Voice } from '../review/show';
import { go, replace, usePath } from '../router';
import { Wave } from '../steps/Bits';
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
import { ownIn, whenOf, type Own, type Side } from './ReviewList';
import { isBare } from './ReviewOwn';
import { askedOf, countOf, ownOf, stockOf, type Count } from './ReviewStock';
import { topOf, type Top } from './ReviewToday';
import './Review.css';

/** 一件事先给几条 */
const FEW = 5;
/** 等这么久内容还没读到（毫秒），就先照记录写 */
const SLOW = 1000;
interface Seen { learn: Learn; mem: MemBox; day: number; count: Count; vocab: Vocab | null; /** 今天来的句子，考听还是考说 */ today: ReadonlyMap<string, Side | undefined>; soon: ReadonlySet<string>; cant: ReadonlySet<string>; /** 句子读到了，哪天来数得准 */ read: boolean }
const NONE: ReadonlySet<string> = new Set(), NIL: ReadonlyMap<string, Side> = new Map();
/** 上一回看到的：做完一组回来，不用从头等 */
let last: Seen | null = null;
/** 今天几个，单子上每句哪天来。known：单子上哪几句今天要考，知道了没有；sure：数准了；还没读到的那一下，字先不露（地方占着），不先写一个数再改口 */
function useStock(learn: Learn, mem: MemBox, day: number) {
  const [seen, setSeen] = useState<Seen | null>(last), [slow, setSlow] = useState(false), now = useMemo(() => todays(learn, mem, day), [learn, mem, day]), rough = useMemo(() => countOf(null, now, mem, day), [now, mem, day]);
  useEffect(() => {
    let on = true; const read = async () => {
      const [a, b] = await Promise.all([stockOf(learn, mem, day), stockOf(learn, mem, day + 1)]), has = (s: typeof a, at: number, n: number, not = NONE) => new Set(s.lines ? [...ownOf(s.lines, mem, at, Infinity), ...s.lines.own.away].filter((id) => !not.has(id)).slice(0, n) : []), first = has(a, day, now.own), then = todays(learn, mem, day + 1);
      if (on) setSeen(last = { learn, mem, day, count: countOf(a, now, mem, day), vocab: a.vocab, today: new Map([...now.lines, ...first].map((id) => [id, askedOf(id, a.lines, mem)])), soon: new Set([...then.lines, ...has(b, day + 1, then.own, first)]), cant: new Set(a.lines?.own.cant), read: !!a.lines && !!b.lines });
    }, again = () => void read(); void read(); addEventListener('online', again); return () => { on = false; removeEventListener('online', again); };
  }, [learn, mem, day, now]);
  useEffect(() => { const t = setTimeout(() => setSlow(true), SLOW); return () => clearTimeout(t); }, []);
  const sure = seen?.learn === learn && seen.mem === mem && seen.day === day ? seen : null;
  // 照记录数的只会多、不会少：它说没有，就是没有
  return { count: sure?.count ?? rough, sure: !!sure || slow || !(rough.words + rough.lines), known: !!seen || slow, today: seen?.today ?? NIL, soon: seen?.soon ?? NONE, cant: seen?.cant ?? NONE, read: !!seen?.read, vocab: seen?.vocab ?? null };
}

export default function Review() {
  const path = usePath(), query = new URLSearchParams(path.split('?')[1] ?? ''), learn = useLearn(), mem = useMem(), day = useDay(), stock = useStock(learn, mem, day), { count } = stock, p = useProgress(count), sound = useSound();
  const top = topOf(p.due, count.own);
  const items = useMemo(() => ownIn(learn, mem, Date.now()), [learn, mem, day]), of = (t: Tab) => items.filter((x) => x.tab === t), lines = of('line'), kept = { word: of('word'), talk: of('talk') }; // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState<Pick<Own, 'key' | 'line'> | null>(null), [add, setAdd] = useState<string | null>(() => query.get('add'));
  useKeepScroll();
  useEffect(() => { if (query.has('add')) replace('/review'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** 哪天再来：句子照它自己；收藏的词，在 2000 个里、学过的才有，单词关了的不来 */
  const when = (x: Own): number | null => {
    if (x.off || x.tab === 'talk') return null; if (x.tab === 'line') return whenOf(x.mem, mem, day, stock.today, stock.soon); if (!FLAGS.words) return null;
    const n = noteOf(learn, x.key), w = n && stock.vocab && find(stock.vocab, { id: n.id.replace(/^w:/, ''), read: n.read ?? n.ja, zh: n.zh }), m = w && mem.items[keyOf(w.id)]; return m && !m.off ? Math.max(0, m.due - day) : null;
  };
  const list = { sound, known: stock.known, when, side: (x: Own) => (x.mem && stock.today.get(x.mem)) || x.side, none: (x: Own) => (!x.mem || x.off || mem.items[x.mem]?.off ? '' : stock.cant.has(x.mem) ? today.own.cant : stock.read ? today.own.wait : ''), onOpen: (x: Own) => { sound.stop(); setOpen(x); } };
  return (
    <main className="page rv">
      <header className="rv-top"><h1>{words.title}</h1></header>
      <TopCard top={top} sure={stock.sure} more={p.due.later > 0} />
      <Goal p={p} />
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
/** 今天的事。有要复习的，绿键是「开始复习」；头一天是「去学单词」；做完了的，后面几天还排着的能再来一组，不是绿的；别的没有键：到这儿就完了 */
function TopCard({ top, sure, more }: { top: Top; sure: boolean; more: boolean }) {
  const { state, title, small } = top, start = state === 'due', learn = state === 'empty' && FLAGS.words, [quiet, turn] = useQuiet();
  return (
    <section className="box rv-start" {...useSettle(state)}>
      <Pix name={state === 'done' ? 'wen-done' : 'wen-read'} size={88} />
      <div className={cx('rv-today', !sure && 'wait')}><h2><Title>{title}</Title></h2>{small.map((x) => <p key={x}><Zh>{x}</Zh></p>)}</div>
      {start ? <Btn kind="primary" big wide onClick={() => go('/review/go')}>{today.start}</Btn> : learn ? <Btn kind="primary" big wide onClick={() => go('/words')}>{today.go}</Btn> : state === 'done' && more ? <Btn wide onClick={() => go('/review/go?more=1')}>{common.names.again}</Btn> : null}
      {start ? <QuietBtn on={quiet} turn={turn} /> : null}
    </section>
  );
}

/** 为什么做：掌握了几个，怎么算掌握。条画成两截，深的是已掌握，浅的到学过的（progress/sum.ts 的 Bar）：头一个多星期怎么练，已掌握都是 0。没学过的、开关关了的那一样不摆，两样都没有就整块不出 */
function Goal({ p }: { p: Progress }) {
  const rows = [{ name: common.names.vocab, bar: p.words, on: FLAGS.words }, { name: common.names.sentences, bar: p.lines, on: FLAGS.lines }].filter((x) => x.on && x.bar.seen); if (!rows.length) return null;
  return (
    <section className="box rv-goal">
      {rows.map(({ name, bar }) => <div key={name}><b>{name}</b><span><i className="known" aria-hidden="true" />{progress.known(bar.known, bar.all)}</span><span><i aria-hidden="true" />{common.names.learning} {bar.learning}</span><Bar seen={bar.seen} mastered={bar.known} all={bar.all} /></div>)}
      <p><Zh>{progress.about}</Zh></p>
    </section>
  );
}
/** 没收藏过的几句，字在内容文件里，要用的时候才读 */
const texts = new Map<string, Voice>();
function useText(line: string | undefined): Voice | null {
  const [, set] = useState(0), got = line ? texts.get(line) : undefined;
  useEffect(() => { if (!line || got) return; let on = true; voiceAt(line).then((x) => { if (x) { texts.set(line, x.p); if (on) set((n) => n + 1); } }, () => {}); return () => { on = false; }; }, [line, got]);
  return got ?? null;
}
const titleOf = (h: Pick<Heap, 'scene' | 'unit'>) => (h.scene === null ? words.mine : nameAt(h.scene, h.unit));

interface List { sound: Sound; known: boolean; when(x: Own): number | null; /** 考听还是考说 */ side(x: Own): Side; /** 没有日子的写什么：出不了题的，还在排队的（一天先来十句）；不来的、还没数好的不写 */ none(x: Own): string; onOpen(x: Own): void }
/** 一样东西的几件事，一件一堆，名字点了收起、打开。先打开哪几堆，照 review/list.ts */
function Heaps({ items, tab, when, side, none, onOpen, ...rest }: List & { items: Own[]; tab: Tab }) {
  const [all, setAll] = useKept<string[]>(`rvAll-${tab}`, []), [flip, setFlip] = useKept<string[]>(`rvFlip-${tab}`, []), heaps = useMemo(() => heapsIn(items, tab), [items, tab]);
  const turn = (h: string) => setFlip(flip.includes(h) ? flip.filter((x) => x !== h) : [...flip, h]);
  return <>{heaps.map((h) => {
    const on = h.open !== flip.includes(h.id), more = !all.includes(h.id) && h.items.length > FEW + 1, xs = (more ? h.items.slice(0, FEW) : h.items) as Own[], name = titleOf(h);
    return (
      <section key={h.id} className={cx('rv-heap', on && 'on')}><h3><button type="button" aria-expanded={on} onClick={() => turn(h.id)}><span><Zh>{name}</Zh></span><ChevronDown size={20} aria-hidden="true" /></button></h3>
        {on ? <div className="box">
          {xs.map((x, i) => <Row key={x.id} x={x} {...rest} when={when(x)} side={side(x)} none={none(x)} label={words.aria.row(name, i + 1)} onOpen={() => onOpen(x)} />)}
          {more ? <button type="button" className="rv-more" onClick={() => setAll([...all, h.id])}>{common.showMore}</button> : null}
        </div> : null}
      </section>
    );
  })}</>;
}

/** 一段对话的小图：长对话有它自己的，跟播放页一样 */
const iconOf = (clip: string): string => spotOf(clip, homeOf(clip));
/** 小签：现在怎么样了（ReviewList.ts 的 ownIn）。还没考过的收藏写「收藏」；「不再复习」的不写；手动添加的有自己的一堆，不用写 */
function tagOf(x: Own, own: boolean) {
  if (x.off || x.tab !== 'line') return null; const k = x.missed === 'word' ? undefined : x.missed;
  return k ? <em className={cx('ca-lost', x.mended && 'ok')}>{(x.mended ? words.mended : words.tags)[k]}</em> : x.kept && !own ? <em className="ca-lost bare">{common.names.keep}</em> : null;
}
/**
 * 一条：点喇叭放，点别处打开。右边是哪天再来，今天的不把答案写出来：考听的不写中文，考说的只写中文；还不知道哪天的那一下也不写，不先闪一下。
 * 日文还没有的（isBare）只有中文，写着未填日文，没有喇叭
 */
function Row({ x, sound, known, when, side, none, label, onOpen }: { x: Own; sound: Sound; known: boolean; when: number | null; side: Side; none: string; label: string; onOpen(): void }) {
  const learn = useLearn(), k = `rv:${x.id}`, on = sound.on(k), talk = x.tab === 'talk', head = talk ? headOf(idOf(x.key)) : undefined;
  const n = x.key[0] === 'n' && !x.line ? noteOf(learn, x.key) : undefined, bare = !!n && isBare(n), far = useText(x.line), face = n && n.kind !== 'line' ? plainFace(n) : null;
  const text: Pick<Voice, 'ja' | 'zh' | 'ruby'> | null = face ? { ja: face.ja, zh: face.zh ?? '', ruby: rubyOf(n!) } : n ? { ja: n.ja, zh: n.zh, ...(n.ruby ? { ruby: n.ruby } : {}) } : far;
  const tag = bare ? <em className="ca-lost bare">{words.bare.tag}</em> : tagOf(x, !!n?.own), mute = bare || (!!n && !sound.can({ ja: n.ja, kana: n.read ?? n.ja, recording: n.from.recording })), veil = when === 0 || !known, say = veil && side === 'say' && !!text?.zh, zh = veil ? '' : text?.zh ?? '';
  const hear = async () => {
    if (on) { sound.stop(); return; }
    // 收藏的有录音，点了马上放；没收藏的要先读内容
    const said = n ? { ja: n.ja, recording: n.from.recording, kana: n.read ?? n.ja } : far ?? (x.line ? (await voiceAt(x.line).catch(() => null))?.p : null);
    if (said) void sound.play(k, said); else toast(common.failed);
  };
  return (
    <div className={cx('rv-row', on && 'on', x.off && !bare && 'off')}>
      {talk ? <Pix name={iconOf(idOf(x.key))} size={36} /> : mute ? <span className="rv-horn" /> : <button type="button" className="rv-horn" aria-label={`${common.play}：${label}`} onClick={() => void hear()}><span><Volume2 size={22} aria-hidden="true" /></span></button>}
      <button type="button" className="rv-open" aria-label={head || text ? undefined : label} onClick={onOpen}>
        {head ? <b className="grow"><Zh>{head.s ?? head.title}</Zh></b> : !text ? <Wave ja={'あ'.repeat(x.len)} on={on} />
          : bare ? <b className="grow"><Zh>{text.zh}</Zh>{tag}</b>
          : <span className="grow rv-text">{/* 自己收的词、说法，一律标读音：记的就是怎么念 */}{say ? <b><Zh>{text.zh}</Zh></b> : <Ja p={text} kana={learn.prefs.kana || !!face} />}{zh || tag || n?.where ? <small>{zh ? <Zh>{zh}</Zh> : null}{n?.where ? <span className="rv-where"><Zh>{n.where}</Zh></span> : null}{tag}</small> : null}</span>}
        {when !== null || none ? <em className="rv-day" data-now={when === 0 || undefined}>{when === null ? none : when ? quiz.day(when) : today.own.now}</em> : null}
      </button>
    </div>
  );
}
