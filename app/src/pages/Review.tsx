/**
 * 复习 /review。上面一张卡说今天的事（写什么在 ReviewToday.ts，docs/裁决.md 110）；它下面一行去词汇复习（docs/裁决.md 121），学过词的才有；课程里的整句到日子了，再多一行去看中文说；再下面是他自己的本子，分两块，都按事分：
 *   没过来的几句（没听懂、没答对、没说出来；自己也收藏了的，带书签）：今天的还没做，收成一行「未掌握的句子」，不把答案摆在题下面，已经答对的先不出；做完了、没到日子，都摊开。
 *   收藏的（有书签）：摊开。今天这一组正要考的几句先不出，答过了就回来。
 * 日文中文都写着。想考自己的，按右上角的眼睛把日文盖上，只剩中文。手动添加、日文还没有的（ReviewOwn.ts 的 isBare）只有中文，点开补。?add=日文 直接打开「加一条」
 */
import { useEffect, useMemo, useState } from 'react';
import { Bookmark, ChevronDown, ChevronRight, Eye, EyeOff, Plus, Volume2 } from 'lucide-react';
import { playOne, rateNow, say, stopAll, useCanSay, usePlaying, useSaying, whyFailed } from '../audio';
import { common, review as words } from '../copy';
import { getCourse, type CourseWord } from '../course';
import { headOf, isLong } from '../engine';
import { DAY, dayNo } from '../engine/day';
import { FLAGS } from '../flags';
import { homeOf } from '../play/list';
import { playHands } from '../play/open';
import { groupOf, todayKeys, todayOf, type Today } from '../review';
import { idOf, noteOf, topicOf } from '../review/cards';
import { plainFace, rubyOf } from '../review/face';
import { heapsIn, homeTab, itemsIn, lastHeard, tabsOf, type Heap, type Item, type Tab } from '../review/list';
import { voiceAt, type Voice } from '../review/show';
import { saysLeft, wordsDue, wordsLeft, type Due } from '../review/words';
import { go, replace, usePath } from '../router';
import { Wave } from '../steps/Bits';
import { getLearn, useLearn } from '../store';
import { useBase, type Base } from '../store/base';
import type { Learn } from '../types';
import { Btn, IconBtn, Ja, Link, Pix, Seg, toast, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { nameAt, placeAt } from '../world';
import { spotOf, thing } from '../world/things';
import { cx, useKept, useKeepScroll } from './ca-kit';
import ReviewAdd from './ReviewAdd';
import ReviewItem from './ReviewItem';
import { isBare } from './ReviewOwn';
import { both, cardOf, soonest, type Rest } from './ReviewToday';
import './Review.css';

/** 一件事先给几条 */
const FEW = 5;
/** 只听：今天这一组先，再是本子里别的，最久没见的在前 */
function handsOf(l: Learn): string[] {
  const now = Date.now(), first = groupOf(l, now, true), on = new Set(first);
  return [...first, ...[...new Set(itemsIn(l).filter((x) => !x.off).map((x) => x.key))].filter((k) => l.cards[k] && !on.has(k)).sort((a, b) => (l.cards[a].tried.at(-1)?.day ?? 0) - (l.cards[b].tried.at(-1)?.day ?? 0))].filter((k) => k[0] !== 'c').slice(0, 40);
}
/** 今天是第几天。开着不关、跨过换天的时候（早上 4 点），自己换过去；切走了再回来，也看一眼 */
function useDay(): number {
  const [day, set] = useState(() => dayNo(Date.now()));
  useEffect(() => {
    const look = () => set(dayNo(Date.now())), t = setInterval(look, 30000); document.addEventListener('visibilitychange', look); addEventListener('pageshow', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); removeEventListener('pageshow', look); };
  }, []);
  return day;
}
/** 今天这一组还没答的几张，考的就是它，或者是同一问 */
function askedToday(l: Learn): (x: Item) => boolean { const on = new Set(todayKeys(l, Date.now()).map((k) => topicOf(l, k))); return (x) => on.has(topicOf(l, x.key)); }
type Text = Pick<Voice, 'ja' | 'zh' | 'ruby'>;
/** 没收藏过的几句，字在内容文件里，要用的时候才读 */
const texts = new Map<string, Voice>();
function useText(line: string | undefined): Voice | null {
  const [, set] = useState(0), got = line ? texts.get(line) : undefined;
  useEffect(() => { if (!line || got) return; let on = true; voiceAt(line).then((x) => { if (x) { texts.set(line, x.p); if (on) set((n) => n + 1); } }, () => {}); return () => { on = false; }; }, [line, got]);
  return got ?? null;
}
const titleOf = (h: Pick<Heap, 'scene' | 'unit'>) => (h.scene === null ? words.mine : nameAt(h.scene, h.unit));

export default function Review() {
  const path = usePath(), learn = useLearn(), day = useDay(), query = new URLSearchParams(path.split('?')[1] ?? ''), items = useMemo(() => itemsIn(learn), [learn, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = useMemo(() => todayOf(learn, Date.now()), [learn, day]), talk = useMemo(() => (today.talk ? talkOf(learn) : null), [today, learn]), hands = useMemo(() => handsOf(learn).length > 0, [learn, day]), due = today.state === 'due', vocab = useVocab(day, today.next), says = useSays(day, today.next); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState<{ key: string; line?: string } | null>(null), [add, setAdd] = useState<string | null>(() => query.get('add')), [eye, setEye] = useKept('rvEye', true), [want, setTab] = useKept<Tab | null>('rvTab', null);
  /** 收着的那一行，哪天点开的：过了一天，又收着 */
  const [peek, setPeek] = useKept<number | null>('rvPeek', null), shown = !due || peek === day;
  useKeepScroll();
  useEffect(() => { if (query.has('add')) replace('/review'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [lost, kept] = useMemo(() => { const bad = (x: Item) => x.tab === 'line' && !!x.missed && !(x.kept && x.mended), asked = askedToday(learn); return [items.filter((x) => bad(x) && !(due && x.mended)), items.filter((x) => !bad(x) && !asked(x))]; }, [items, learn, day, due]); // eslint-disable-line react-hooks/exhaustive-deps
  const tabs = useMemo(() => tabsOf(kept), [kept]), tab: Tab = want && tabs.includes(want) ? want : homeTab(kept), last = items.length ? null : lastHeard(learn), none = today.state === 'none', onOpen = (x: Item) => { stopAll(); setOpen(x); };
  return (
    <main className="page">
      <header className="rv-top"><h1>{words.title}</h1>{(lost.length && shown) || (kept.length && tab !== 'talk') ? <IconBtn up label={words.eye} aria-pressed={eye} onClick={() => setEye(!eye)}>{eye ? <Eye size={22} /> : <EyeOff size={22} />}</IconBtn> : null}<IconBtn up label={words.add} onClick={() => setAdd('')}><Plus size={22} /></IconBtn></header>
      {!items.length && none ? <><WordRow v={vocab} />{says.left ? <SaysRow /> : null}</> : null}
      {!items.length && none ? <div className="rv-none"><Pix name="wen-read" size={150} /><p className="rv-empty">{words.empty}</p>{last ? <LastTalk id={last} /> : <Btn kind="primary" big onClick={() => go('/')}>{words.listen}</Btn>}</div> : <>
        {none ? null : <TodayCard today={today} talk={talk} hands={hands} rest={both(vocab.rest, says)} wait={vocab.wait} />}
        <WordRow v={vocab} />
        {says.left ? <SaysRow /> : null}
        {lost.length ? <section>
          {due ? <h2 className="box rv-fold"><button type="button" aria-expanded={shown} onClick={() => setPeek(shown ? null : day)}>{words.today.fold}<ChevronDown size={20} aria-hidden="true" /></button></h2> : null}
          {shown ? <Heaps id="lost" items={lost} tab="line" eye={eye} onOpen={onOpen} /> : null}
        </section> : null}
        {kept.length ? <section>
          {/* 只有收藏的，不用写：每一条都有书签 */}
          {lost.length ? <h2 className="rv-name">{common.names.keep}</h2> : null}
          {tabs.length > 1 ? <Seg<Tab> className="rv-tabs" label={words.tabs.label} value={tab} options={tabs.map((v) => ({ v, name: words.tabs[v] }))} onPick={setTab} /> : null}
          <Heaps id="kept" items={kept} tab={tab} eye={eye} onOpen={onOpen} />
        </section> : null}
      </>}
      {add !== null ? <ReviewAdd ja={add} onClose={() => setAdd(null)} onOpen={(k) => { setAdd(null); setOpen({ key: k }); }} /> : null}
      {open ? <ReviewItem key={`${open.key} ${open.line}`} id={open.key} line={open.line} onClose={() => setOpen(null)} onOpen={(key) => setOpen({ key })} /> : null}
    </main>
  );
}

/** 今天那一组里要接的一段，叫什么 */
const talkOf = (l: Learn): string | null => { const k = todayKeys(l, Date.now()).find((x) => x[0] === 'c'), h = k ? headOf(idOf(k)) : undefined; return h ? h.s ?? h.title : null; };
/** 今天的事，一次一种：今天几句 ／ 做完了，下次哪天 ／ 没到日子，哪天复习。只有今天真有要复习的，按钮才是绿的。rest：下面两行还有没有；还不知道、马上就知道（wait）的那一下，字先不露（地方占着）：不先写一句再改口 */
function TodayCard({ today, talk, hands, rest, wait }: { today: Today; talk: string | null; hands: boolean; rest: Rest; wait: boolean }) {
  const { state } = today, due = state === 'due', { title, small } = cardOf(today, talk, rest);
  return (
    <section className="box rv-start" {...useSettle(state)}><Pix name="wen-read" size={104} /><div>
      {title ? <div className={cx('rv-today', !due && !rest && wait && 'wait')}><h2><Zh>{title}</Zh></h2>{small ? <p><Zh>{small}</Zh></p> : null}</div> : null}
      <Btn kind={due ? 'primary' : 'secondary'} big wide onClick={() => go(due ? '/review/go' : '/review/go?more=1')}>{due ? words.start : state === 'done' ? common.names.again : words.today.early}</Btn>
      {hands ? <Btn wide onClick={() => playHands(handsOf(getLearn()))}><Pix name="headphones" size={28} />{words.hands}</Btn> : null}
    </div></section>
  );
}

/** 词这一头。row：这一行出不出；n：点进去一组几个，不知道是 null；rest：今天还剩几个、过几天又有；wait：课程还在读，马上就知道 */
interface Vocab { row: boolean; n: number | null; rest: Rest; wait: boolean }
/** 课程里的词。读到过就留着，再进来不用等 */
let course: Record<string, CourseWord> | null = null;
/** 等这么久还没读到（毫秒），就当读不到，先只说句子的事 */
const SLOW = 1000;
/** 往后最多看几天：最长的一关隔六十天 */
const FAR = 60;
/** 在学词没有：听过、说过的。只筛过、还没学的不算，等它到了日子再说 */
const learning = (b: Base): boolean => Object.values(b.words).some((m) => !m.off && !!(m.ear ?? m.say));
/** 放不出声的不数进去，点进去也不出（basics/Go.tsx）。next：句子最早哪天再来，词看到那天就够了 */
function useVocab(day: number, next: number | undefined): Vocab {
  const b = useBase(), can = useCanSay(), any = FLAGS.basics && Object.keys(b.words).length > 0, [all, setAll] = useState(course), [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!any || all) return; let on = true; const late = () => { if (on) setSlow(true); }, t = setTimeout(late, SLOW);
    // 没网的时候读不到，有网了再读一次
    const read = () => void getCourse().then((c) => { course = c.words; if (on) setAll(c.words); }, late); read(); addEventListener('online', read);
    return () => { on = false; clearTimeout(t); removeEventListener('online', read); };
  }, [any, all]);
  return useMemo(() => {
    if (!any) return { row: false, n: 0, rest: { left: 0 }, wait: false }; if (!all) return { row: learning(b), n: null, rest: null, wait: !slow };
    const now = Date.now(), hear = (x: Due) => x.lane === 'say' || !!all[x.id]?.recording || can, n = wordsDue(b, all, now).filter(hear).length, left = wordsLeft(b, all, now, hear);
    return { row: n > 0 || learning(b), n, rest: { left, ...(left ? {} : { next: soonest((d) => wordsLeft(b, all, now + d * DAY, hear), next ?? FAR) }) }, wait: false };
  }, [b, all, can, any, slow, day, next]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** 词汇复习：跟句子的分开排、分开练，所以单独一行，不是绿键。有到日子的才说几个。词还没读出来，先只有名字 */
function WordRow({ v: { row, n, rest } }: { v: Vocab }) {
  if (!row) return null; const small = n ? words.vocab.due(n) : rest?.left === 0 ? words.vocab.none : null;
  return <Link className="box li rv-vocab" to="/basics/go"><Pix name="notebook" size={40} /><span className="grow"><b>{common.names.wordReview}</b>{small ? <small><Zh>{small}</Zh></small> : null}</span><ChevronRight size={20} aria-hidden="true" /></Link>;
}

/** 课程里的整句，小节里「换着说」过的：今天这一组还剩几句，过几天又有。照记录就算得出来，不用等课程读完 */
function useSays(day: number, next: number | undefined): { left: number; next?: number } {
  const b = useBase();
  return useMemo(() => {
    if (!FLAGS.basics) return { left: 0 }; const now = Date.now(), left = saysLeft(b, now), soon = left ? undefined : soonest((d) => saysLeft(b, now + d * DAY), next ?? FAR); return soon === undefined ? { left } : { left, next: soon };
  }, [b, day, next]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** 去看中文说：整句只在那儿复习（docs/裁决.md 121）。今天这一组说够了就不出 */
const SaysRow = () => <Link className="box li rv-vocab rv-says" to="/speak/swap"><Pix name="notebook" size={40} /><span className="grow"><b>{common.names.swap}</b><small><Zh>{words.says.due}</Zh></small></span><ChevronRight size={20} aria-hidden="true" /></Link>;

/** 一块里的几件事，一件一堆，名字点了收起、打开。id 分得开两块：同一件事两块里都有，各开各的 */
function Heaps({ id, items, tab, eye, onOpen }: { id: string; items: Item[]; tab: Tab; eye: boolean; onOpen(x: Item): void }) {
  const [all, setAll] = useKept<string[]>(`rvAll-${id}`, []), [flip, setFlip] = useKept<string[]>(`rvFlip-${id}`, []), heaps = useMemo(() => heapsIn(items, tab), [items, tab]);
  const turn = (h: string) => setFlip(flip.includes(h) ? flip.filter((x) => x !== h) : [...flip, h]);
  return <>{heaps.map((h) => {
    const on = h.open !== flip.includes(h.id), more = !all.includes(h.id) && h.items.length > FEW + 1, xs = more ? h.items.slice(0, FEW) : h.items, name = titleOf(h);
    return (
      <section key={h.id} className={cx('rv-heap', on && 'on')}><h3><button type="button" aria-expanded={on} onClick={() => turn(h.id)}><span><Zh>{name}</Zh></span><ChevronDown size={20} aria-hidden="true" /></button></h3>
        {on ? <div className="box">
          {xs.map((x, i) => <Row key={x.id} x={x} eye={eye} label={words.aria.row(name, i + 1)} onOpen={() => onOpen(x)} />)}
          {more ? <button type="button" className="rv-more" onClick={() => setAll([...all, h.id])}>{common.showMore}</button> : null}
        </div> : null}
      </section>
    );
  })}</>;
}

/** 一段对话的小图：长对话有它自己的，跟播放页一样 */
const iconOf = (clip: string): string => spotOf(clip, homeOf(clip));
/** 还空着：最近听过的那段，换他说。长对话连着办几件，只写地方。名字只是说明下面的键说的是哪段，点不了：不画边和影，跟键挨着，离上面那句远一点，不然像是已经加进复习的一句 */
function LastTalk({ id }: { id: string }) {
  const h = headOf(id)!;
  return <div className="rv-last"><div><Pix name={iconOf(id)} size={46} /><p><b><Zh>{h.s ?? h.title}</Zh></b><small>{isLong(id) ? placeAt(id) : thing(homeOf(id)).name}</small></p></div><Btn kind="primary" big onClick={() => go(`/review/go?talk=${id}`)}>{words.turn}</Btn></div>;
}

/** 一条：点喇叭放，点别处打开。日文、中文都写着；盖上的时候只有中文。没过来的写着没听懂还是没说出来；自己收藏的，最右边有书签。说法后面跟着它的套路（〜ても）。日文还没有的（isBare）只有中文，写着未填日文，没有喇叭 */
function Row({ x, eye, label, onOpen }: { x: Item; eye: boolean; label: string; onOpen(): void }) {
  const learn = useLearn(), playing = usePlaying(), saying = useSaying(), speaks = useCanSay(), k = `rv:${x.id}`, on = playing === k || saying === k, talk = x.tab === 'talk', head = talk ? headOf(idOf(x.key)) : undefined;
  const n = x.key[0] === 'n' && !x.line ? noteOf(learn, x.key) : undefined, bare = !!n && isBare(n), tag = bare ? <>{'\u2002'}<em className="ca-lost bare">{words.bare.tag}</em></> : x.missed && !x.off ? <>{'\u2002'}<em className={cx('ca-lost', x.mended && 'ok')}>{(x.mended ? words.mended : words.tags)[x.missed]}</em></> : null, mute = !!n && !n.from.recording && (bare || !speaks), far = useText(x.line), face = n && n.kind !== 'line' ? plainFace(n) : null;
  const text: Text | null = face ? { ja: face.ja, zh: face.zh ?? '', ruby: rubyOf(n!) } : n ? { ja: n.ja, zh: n.zh, ...(n.ruby ? { ruby: n.ruby } : {}) } : far;
  /** 自己加的那条，写过在哪儿听到的 */
  const at = n?.where ? <>{text?.zh ? ' · ' : null}<span className="rv-where"><Zh>{n.where}</Zh></span></> : null;
  const hear = async () => {
    if (on) { stopAll(); return; }
    // 收藏的有录音，点了马上放；没收藏的要先读内容
    const said = n && !x.line ? { recording: n.from.recording, kana: n.read ?? n.ja } : far ?? (x.line ? (await voiceAt(x.line).catch(() => null))?.p : null);
    const ok = !said ? false : said.recording ? await playOne(said.recording, { key: k, rate: rateNow() }) : await say(said.kana, k), why = ok ? null : whyFailed(); if (!said) toast(common.failed); else if (why) toast(why);
  };
  return (
    <div className={cx('rv-row', on && 'on', x.off && !bare && 'off')}>
      {talk ? <Pix name={iconOf(idOf(x.key))} size={36} /> : mute ? <span className="rv-horn" /> : <button type="button" className="rv-horn" aria-label={`${common.play}：${label}`} onClick={() => void hear()}><span><Volume2 size={22} aria-hidden="true" /></span></button>}
      <button type="button" className="rv-open" aria-label={head || text ? undefined : label} onClick={onOpen}>
        {head ? <b className="grow"><Zh>{head.s ?? head.title}</Zh></b> : !text ? <Wave ja={'あ'.repeat(x.len)} on={on} />
          : (eye && !bare) || !text.zh ? <><span className="grow rv-text">{/* 自己收的词、说法，一律标读音：记的就是怎么念 */}<Ja p={text} kana={learn.prefs.kana || !!face} />{text.zh || tag || at ? <small><Zh>{text.zh}</Zh>{at}{tag}</small> : null}</span>{face?.of ? <i lang="ja">{face.of.ja}</i> : null}</> : <b className="grow"><Zh>{text.zh}</Zh>{at}{tag}</b>}
        {x.kept ? <Bookmark className="rv-kept" size={18} fill="currentColor" role="img" aria-label={common.names.kept} /> : null}
      </button>
    </div>
  );
}
