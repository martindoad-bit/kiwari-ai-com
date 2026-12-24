/** 复习 /review：开始复习、只听；下面是他自己的本子：收藏的（有书签）、没听懂的、没说出来的，按事分，没懂的在前，日文中文都写着。想考自己的，按右上角的眼睛把日文盖上，只剩中文。?add=日文 直接打开「加一条」 */
import { useEffect, useMemo, useState } from 'react';
import { Bookmark, ChevronDown, Eye, EyeOff, Plus, Volume2 } from 'lucide-react';
import { playOne, rateNow, say, stopAll, useCanSay, usePlaying, useSaying, whyFailed } from '../audio';
import { common, review as words } from '../copy';
import { headOf } from '../engine';
import { playHands } from '../play/open';
import { groupOf, keysOf } from '../review';
import { idOf, noteOf } from '../review/cards';
import { plainFace, rubyOf } from '../review/face';
import { heapsIn, homeTab, itemsIn, lastHeard, tabsOf, type Heap, type Item, type Tab } from '../review/list';
import { voiceAt, type Voice } from '../review/show';
import { go, replace, usePath } from '../router';
import { Wave } from '../steps/Bits';
import { getLearn, useLearn } from '../store';
import type { Learn } from '../types';
import { Btn, IconBtn, Ja, Pix, Seg, toast, Zh } from '../ui';
import { nameAt } from '../world';
import { thing } from '../world/things';
import { cx, useKept, useKeepScroll } from './ca-kit';
import ReviewAdd from './ReviewAdd';
import ReviewItem from './ReviewItem';
import './Review.css';

/** 一件事先给几条 */
const FEW = 5;
/** 只听：今天这一组先，再是本子里别的，最久没见的在前 */
function handsOf(l: Learn): string[] {
  const now = Date.now(), first = groupOf(l, now, true), on = new Set(first);
  return [...first, ...[...new Set(itemsIn(l).filter((x) => !x.off).map((x) => x.key))].filter((k) => l.cards[k] && !on.has(k)).sort((a, b) => (l.cards[a].tried.at(-1)?.day ?? 0) - (l.cards[b].tried.at(-1)?.day ?? 0))].filter((k) => k[0] !== 'c').slice(0, 40);
}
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
  const path = usePath(), learn = useLearn(), query = new URLSearchParams(path.split('?')[1] ?? ''), items = useMemo(() => itemsIn(learn), [learn]);
  const tabs = useMemo(() => tabsOf(items), [items]), [want, setTab] = useKept<Tab | null>('rvTab', null), [all, setAll] = useKept<string[]>('rvAll', []), [flip, setFlip] = useKept<string[]>('rvFlip', []), [eye, setEye] = useKept('rvEye', true), [add, setAdd] = useState<string | null>(() => query.get('add')), [open, setOpen] = useState<{ key: string; line?: string } | null>(null);
  useKeepScroll();
  useEffect(() => { if (query.has('add')) replace('/review'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tab: Tab = want && tabs.includes(want) ? want : homeTab(items);
  const heaps = useMemo(() => heapsIn(items, tab), [items, tab]), can = keysOf(learn).length > 0, hands = useMemo(() => handsOf(learn).length > 0, [learn]), last = items.length ? null : lastHeard(learn);
  const turn = (id: string) => setFlip(flip.includes(id) ? flip.filter((x) => x !== id) : [...flip, id]);
  return (
    <main className="page">
      <header className="rv-top"><h1>{words.title}</h1>{items.length && tab !== 'talk' ? <IconBtn up label={words.eye} aria-pressed={eye} onClick={() => setEye(!eye)}>{eye ? <Eye size={22} /> : <EyeOff size={22} />}</IconBtn> : null}<IconBtn up label={words.add} onClick={() => setAdd('')}><Plus size={22} /></IconBtn></header>
      {!items.length && !can ? <div className="rv-none"><Pix name="wen-read" size={150} />{last ? <LastTalk id={last} /> : <><p className="rv-empty">{words.empty}</p><Btn kind="primary" big onClick={() => go('/')}>{words.listen}</Btn></>}</div> : <>
        {can ? (
          <section className="box rv-start"><Pix name="wen-read" size={104} /><div>
            <Btn kind="primary" big wide onClick={() => go('/review/go')}>{words.start}</Btn>
            {hands ? <Btn wide onClick={() => playHands(handsOf(getLearn()))}><Pix name="headphones" size={28} />{words.hands}</Btn> : null}
          </div></section>
        ) : null}
        {tabs.length > 1 ? <Seg<Tab> className="rv-tabs" label={words.tabs.label} value={tab} options={tabs.map((v) => ({ v, name: words.tabs[v] }))} onPick={setTab} /> : null}
        {heaps.map((h) => {
          const on = h.open !== flip.includes(h.id), more = !all.includes(h.id) && h.items.length > FEW + 1, xs = more ? h.items.slice(0, FEW) : h.items, name = titleOf(h);
          return (
            <section key={h.id} className={cx('rv-heap', on && 'on')}><h2><button type="button" aria-expanded={on} onClick={() => turn(h.id)}><span><Zh>{name}</Zh></span><ChevronDown size={20} aria-hidden="true" /></button></h2>
              {on ? <div className="box">
                {xs.map((x, i) => <Row key={x.id} x={x} eye={eye} label={words.aria.row(name, i + 1)} onOpen={() => { stopAll(); setOpen(x); }} />)}
                {more ? <button type="button" className="rv-more" onClick={() => setAll([...all, h.id])}>{common.showMore}</button> : null}
              </div> : null}
            </section>
          );
        })}
      </>}
      {add !== null ? <ReviewAdd ja={add} onClose={() => setAdd(null)} onOpen={(k) => { setAdd(null); setOpen({ key: k }); }} /> : null}
      {open ? <ReviewItem key={`${open.key} ${open.line}`} id={open.key} line={open.line} onClose={() => setOpen(null)} /> : null}
    </main>
  );
}

/** 还空着：最近听过的那段，换他说 */
function LastTalk({ id }: { id: string }) {
  const h = headOf(id)!, unit = id.split('-')[0];
  return <><div className="box rv-last"><Pix name={thing(unit).icon} size={46} /><p><b><Zh>{h.s ?? h.title}</Zh></b><small>{thing(unit).name}</small></p></div><Btn kind="primary" big onClick={() => go(`/review/go?talk=${id}`)}>{words.turn}</Btn></>;
}

/** 一条：点喇叭放，点别处打开。日文、中文都写着；盖上的时候只有中文。没过来的写着没听懂还是没说出来；自己收藏的，最右边有书签。说法后面跟着它的套路（〜ても） */
function Row({ x, eye, label, onOpen }: { x: Item; eye: boolean; label: string; onOpen(): void }) {
  const learn = useLearn(), playing = usePlaying(), saying = useSaying(), speaks = useCanSay(), k = `rv:${x.id}`, on = playing === k || saying === k, talk = x.tab === 'talk', head = talk ? headOf(idOf(x.key)) : undefined;
  const n = x.key[0] === 'n' && !x.line ? noteOf(learn, x.key) : undefined, tag = x.missed && !x.off ? <>{'\u2002'}<em className={cx('ca-lost', x.mended && 'ok')}>{(x.mended ? words.mended : words.tags)[x.missed]}</em></> : null, mute = !!n && !n.from.recording && !speaks, far = useText(x.line), face = n && n.kind !== 'line' ? plainFace(n) : null;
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
    <div className={cx('rv-row', on && 'on', x.off && 'off')}>
      {talk ? <Pix name={thing(x.unit ?? '').icon} size={36} /> : mute ? <span className="rv-horn" /> : <button type="button" className="rv-horn" aria-label={`${common.play}：${label}`} onClick={() => void hear()}><span><Volume2 size={22} aria-hidden="true" /></span></button>}
      <button type="button" className="rv-open" aria-label={head || text ? undefined : label} onClick={onOpen}>
        {head ? <b className="grow"><Zh>{head.s ?? head.title}</Zh></b> : !text ? <Wave ja={'あ'.repeat(x.len)} on={on} />
          : eye || !text.zh ? <><span className="grow rv-text">{/* 自己收的词、说法，一律标读音：记的就是怎么念 */}<Ja p={text} kana={learn.prefs.kana || !!face} />{text.zh || tag || at ? <small><Zh>{text.zh}</Zh>{at}{tag}</small> : null}</span>{face?.of ? <i lang="ja">{face.of.ja}</i> : null}</> : <b className="grow"><Zh>{text.zh}</Zh>{at}{tag}</b>}
        {x.kept ? <Bookmark className="rv-kept" size={18} fill="currentColor" role="img" aria-label={common.names.kept} /> : null}
      </button>
    </div>
  );
}
