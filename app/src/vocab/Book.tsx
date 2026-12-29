// 【系统：页·单词】先读 docs/系统.md。
/**
 * 一本词书 /words/book/c1：学到哪了，新词从不从这本里出；往下一组一组的词，每个学到哪了，能只看没学的、在学的、掌握的。
 * 点喇叭听，点字打开看它的全部：读音、意思、说明、例句（能听，能去那段对话），哪天再来，还要不要它来。看完对话点返回，还在原来的地方。
 */
import { memo, startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, MessagesSquare, Volume2 } from 'lucide-react';
import { common, due, review, vocab as words } from '../copy';
import { stateOf } from '../memory';
import { Empty, Top, useKeepScroll, useKept } from '../pages/ca-kit';
import { playClip } from '../play/open';
import { useProgress } from '../progress';
import { backOf, Bar, SetTag, StateTag, useDay, useSound, type Sound } from '../quiz';
import { back, go } from '../router';
import { PaceBtn } from '../steps/Bits';
import { updateMem, useMem, type Mem } from '../store';
import { Btn, Ja, Seg, Sheet, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { books, keyOf, news, setsOf, type State, type Vocab, type Word } from '.';
import { extraFor } from './group';
import { cx, useVocab, wake, WordFace } from './parts';

export function WordsBook({ id }: { id: string }) {
  const { all, wait } = useVocab(), book = all?.books.find((b) => b.id === id);
  return (
    <main className="page vc-page">
      <div className="vc-top"><Top title={book?.name ?? words.title} to="/words" />{book ? <PaceBtn /> : null}</div>
      {!all ? wait : book ? <Page key={id} id={id} all={all} /> : <Empty to="/words" label={due.go} onGo={() => back('/words')} title>{common.noPage}</Empty>}
    </main>
  );
}

type Only = 'all' | 'new' | 'learning' | 'mastered';
const T = words.books.tabs, TABS: [Only, string][] = [['all', T.all], ['new', T.unseen], ['learning', T.learning], ['mastered', T.known]];

function Page({ id, all }: { id: string; all: Vocab }) {
  useKeepScroll();
  const b = useMem(), day = useDay(), sound = useSound(), [only, setOnly] = useKept<Only>('vcOnly', 'all'), [open, setOpen] = useState<Word | null>(null);
  const r = books(b, all, stateOf).find((x) => x.id === id)!, sets = useMemo(() => setsOf(b, all, id, stateOf), [b, all, id]), fresh = news(b, all, day).length, settle = useSettle(`${r.on}/${fresh}`);
  const learn = (more: boolean) => { wake(sets.flatMap((s) => s.words.map((x) => x.word)).slice(0, 20)); go(more ? '/words/learn?more=1' : '/words/learn'); }, extra = extraFor(b, all, day).n, /** 有到日子的，先复习：学新的不是绿的（裁决 140） */ old = useProgress().due.words > 0;
  /** 点进来先画头一组，马上看得见；别的接着画。返回回来的一次画全，好卷到原来的地方 */
  const [full, setFull] = useKept('vcFull', false); useEffect(() => { if (!full) startTransition(() => setFull(true)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** 一行上点了什么。一直是同一个：放一个词的时候，别的一百多行不用重画 */
  const act = useRef<Tap>(() => {}), tap = useRef<Tap>((w, what) => act.current(w, what)).current;
  act.current = (w, what) => { const k = rowOf(w); if (what === 'open') { sound.stop(); setOpen(w); } else if (sound.on(k)) sound.stop(); else void sound.play(k, w); };
  /** 每一栏几个：一个都没有的，点进去空着也看得懂 */
  const many = (v: Only) => sets.reduce((n, s) => n + s.words.filter((x) => v === 'all' || x.state === v).length, 0);
  const shown = sets.map((s) => ({ ...s, seen: s.words.filter((x) => x.state !== 'new').length, all: s.words.length, words: s.words.filter((x) => only === 'all' || x.state === only) })).filter((s) => s.words.length);
  return <>
    <div className="box vc-head" {...settle}>
      <div className="vc-line"><span>{words.books.seen(r.seen, r.all)}</span><SetTag on={r.on} done={r.done} /></div>
      <Bar seen={r.seen} mastered={r.mastered} all={r.all} />
      {r.done ? null : !r.on ? <Btn big wide kind="primary" data-main onClick={() => updateMem((x) => ({ ...x, set: { ...x.set, book: id } }))}>{words.books.use}</Btn>
        : fresh ? <Btn big wide kind={old ? 'secondary' : 'primary'} data-main={!old || undefined} onClick={() => learn(false)}>{words.learn(fresh)}</Btn> : <Btn big wide onClick={() => learn(true)}>{words.extra(extra)}</Btn>}
    </div>
    <div className="vc-tabs"><Seg<Only> label={T.label} value={only} options={TABS.map(([v, name]) => ({ v, name: <>{name}<small>{many(v)}</small></>, label: `${name} ${many(v)}` }))} onPick={setOnly} /></div>
    {(full ? shown : shown.slice(0, 1)).map((s) => (
      <section key={s.name} className="vc-set"><h2 className="vc-h2"><Zh>{s.name}</Zh><small>{words.books.seen(s.seen, s.all)}</small></h2>
        <div className="box">{s.words.map(({ word, state }) => <Line key={word.id} w={word} state={state} off={!!b.items[keyOf(word.id)]?.off} can={!!sound.can(word)} on={sound.on(rowOf(word))} tap={tap} />)}</div></section>
    ))}
    {open ? <WordSheet w={open} m={b.items[keyOf(open.id)]} day={day} sound={sound} onClose={() => { sound.stop(); setOpen(null); }} /> : null}
  </>;
}

type Tap = (w: Word, what: 'hear' | 'open') => void;
const rowOf = (w: Word) => `t:${w.id}`;
/** 表里的一行：左边喇叭，点字打开。放不出声音的没有喇叭 */
const Line = memo(function Line({ w, state, off, can, on, tap }: { w: Word; state: State; off: boolean; can: boolean; on: boolean; tap: Tap }) {
  return (
    <div className={cx('vc-li', on && 'on', off && 'off')}>
      {can ? <button type="button" className="vc-lhorn" aria-label={(on ? common.stopHear : common.hear)(w.ja)} onClick={() => tap(w, 'hear')}><span className="vc-horn"><Volume2 size={21} aria-hidden="true" /></span></button> : <span className="vc-lhorn" />}
      <button type="button" className="vc-lopen" onClick={() => tap(w, 'open')}><span className="grow"><Ja p={w} kana /><small><Zh>{w.zh}</Zh></small></span>{off ? null : <StateTag state={state} />}<ChevronRight size={18} aria-hidden="true" /></button>
    </div>
  );
});

/** 一个词的全部。学过的：哪天再来；不想再见到的，从这儿拿掉，又想要了从这儿放回来 */
function WordSheet({ w, m, day, sound, onClose }: { w: Word; m: Mem | undefined; day: number; sound: Sound; onClose(): void }) {
  const { clip, line } = w.ex, turn = (off: boolean) => updateMem((x) => { const { off: _, ...was } = x.items[keyOf(w.id)]; return { ...x, items: { ...x.items, [keyOf(w.id)]: off ? { ...was, off: true } : was } }; });
  return (
    <Sheet title={common.names.vocab} onClose={onClose}>
      <div className="vc-sheet">
        <WordFace w={w} sound={sound}>{clip ? <button type="button" className="vc-clip" onClick={() => playClip(clip, line)}><MessagesSquare size={18} aria-hidden="true" />{review.toClip}<ChevronRight size={18} aria-hidden="true" /></button> : null}</WordFace>
        {m ? <div className="vc-when">{m.off ? null : <><StateTag state={stateOf(m)} /><span>{backOf(m.due - day)}</span></>}<Btn small kind={m.off ? 'secondary' : 'text'} onClick={() => turn(!m.off)}>{m.off ? review.askAgain : review.noMore}</Btn></div> : null}
      </div>
    </Sheet>
  );
}
