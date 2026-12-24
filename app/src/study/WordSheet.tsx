/** 词卡、说法卡：点一个词，从底部出来。先说这个词的意思，再说它这样变形是什么口气 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, MessageCircleQuestion, Volume2 } from 'lucide-react';
import type { About } from '../ai';
import { playOne, rateNow, say, stopAll, useCanSay, usePlaying, whyFailed } from '../audio';
import { getSays, getWords } from '../content';
import { common, study } from '../copy';
import { wordName } from '../engine/word';
import { pickId, sayNote, wordNote, type NewNote } from '../notes';
import { KeepTool } from '../pages/ca-kit';
import { whereOf } from '../world';
import { playClip } from '../play/open';
import { cx } from '../steps/practice';
import { getLearn, useLearn } from '../store';
import type { Clip, Say, Word } from '../types';
import { Btn, Failed, Ja, Loading, Sheet, toast, Zh } from '../ui';
import { Tap, type Spot } from '../ui/Tap';
import { elsewhere } from '../useContent';
import { bare, cut, noteOf, picksAt, picksOf, sameSay } from './cut';
import './WordSheet.css';

/** 拿着这个词去问文桑。note：回答收藏时，写在哪一条上 */
export interface WordAsk { about: About; note: NewNote | undefined }
export interface WordSheetProps { clip: Clip; line: number; spot: Spot; onClose(): void; /** 点「问文桑」 */ onAsk?(x: WordAsk): void }

type Dict = [Record<string, Word>, Record<string, Say>];
let dict: Dict | null = null;
/** 词典和说法表。读过一次就留着，点词时不用等 */
export const readDict = (): Promise<Dict> => Promise.all([getWords(), getSays()]).then((d) => (dict = d));
function useDict() {
  const [st, set] = useState<{ d: Dict | null; failed: boolean }>({ d: dict, failed: false }), [n, bump] = useState(0);
  useEffect(() => { if (dict) return; let on = true; readDict().then((d) => on && set({ d, failed: false }), () => on && set({ d: null, failed: true })); return () => { on = false; }; }, [n]);
  return { ...st, retry: () => { set({ d: null, failed: false }); bump(n + 1); } };
}

/** 卡上的一格。id 就是学习本里的编号，也是「别的对话里也有」的键 */
interface Item { id: string; ja: string; /** 原形、套路 */ base?: string; /** 几乎都是店员、职员在说 */ heard?: 1; zh: string; why?: string; ex?: Say['ex']; note: NewNote }
/** 这一截里有什么：词、说法、编辑挑的。编辑为它写过为什么的，用编辑的话 */
export function itemsOf(clip: Clip, line: number, spot: Spot, [words, says]: Dict): Item[] {
  const l = clip.lines[line], here = picksAt(clip, line, spot.s, spot.e), out: Item[] = [], w = spot.w ? words[spot.w] : undefined;
  if (w) {
    const p = [...here, ...picksOf(clip)].find((x) => x.w === spot.w && !x.g), why = p?.why ?? w.note;
    out.push({ id: `w:${spot.w}`, ja: wordName(spot.w!), zh: w.zh, why, note: { ...wordNote(clip.id, line, l, spot.w!, w), ...(why ? { why } : {}) } });
  }
  // 太常见、没画线的说法排在后面
  const gs = (l.g ?? []).filter(([a, b]) => a < spot.e && spot.s < b).sort((a, b) => Number(!!a[3]) - Number(!!b[3])).map((x) => x[2]);
  for (const id of new Set([...gs, ...here.flatMap((p) => p.g ?? [])])) {
    const g = says[id]; if (!g) continue;
    const p = here.find((x) => x.g === id), n = p ? noteOf(clip, p) : sayNote(clip.id, line, l, id, g);
    out.push({ id: n.id, ja: n.ja, base: n.base, heard: g.heard, zh: n.zh, why: n.why, ex: !p || sameSay(p, g) ? g.ex : undefined, note: n });
  }
  for (const p of here) if (!p.g && !out.some((x) => x.id === pickId(p))) out.push({ id: pickId(p), ja: p.ja, base: wordName(p.base) === p.ja ? undefined : wordName(p.base), zh: p.zh, why: p.why, note: noteOf(clip, p) });
  return out.slice(0, 3);
}

export default function WordSheet({ clip, line, spot, onClose, onAsk }: WordSheetProps) {
  const l = clip.lines[line], { d, failed, retry } = useDict(), items = useMemo(() => (d ? itemsOf(clip, line, spot, d) : []), [clip, line, spot, d]);
  // 「〜て大丈夫」从词的半截起：大字从那个词的开头写，「起きて大丈夫ですよ」
  const from0 = (!spot.w && l.w?.find(([a, b]) => a < spot.s && spot.s < b)?.[0]) || spot.s, shown = l.ja.slice(from0, spot.e);
  const face = cut(l, from0, spot.e), word = spot.w ? d?.[0][spot.w] : undefined, base = spot.w ? wordName(spot.w) : items[0]?.ja, read = face.read ?? word?.read, canSay = useCanSay();
  // 「あります ← ある（ある）」不用再写一遍读音
  const from = base && bare(base) !== bare(shown) ? `${base}${word && bare(word.read) !== bare(base) ? `（${word.read}）` : ''}` : null;
  const ask = () => { const it = items.find((x) => x.id === `w:${spot.w}`) ?? items[0]; // 问的是哪个词，回答就记到哪个词上
    onAsk?.({ about: { clip, line, word: { ja: spot.ja, base, zh: word?.zh ?? items[0]?.zh } }, note: it?.note }); };
  const box = useRef<HTMLDivElement>(null);
  // 上面还叠着「问文桑」时按 Esc，两层都会收到；只关最上面的
  const close = () => { const top = [...document.querySelectorAll('[role=dialog]')].at(-1); if (top && !top.contains(box.current)) return; stopAll(); onClose(); };
  return (
    <Sheet title={shown} onClose={close}>
      <div className="ws" ref={box}>
        <div className="ws-head">
          <p className={cx('ws-word', shown.length > 9 && 'long')}><Ja p={{ ja: face.ja, ruby: face.ruby, kana: word?.read }} kana={!!face.ruby?.includes('{')} /></p>
          {read && canSay ? <button type="button" className="ws-horn" aria-label={study.card.hearWord} onClick={() => say(read)}><Volume2 size={20} /></button> : null}
          {from ? <p className="ws-from" aria-label={study.card.from(shown, base!)}><span aria-hidden="true">←</span> <span lang="ja">{from}</span></p> : null}
        </div>
        {failed ? <Failed retry={retry} /> : !d ? <Loading /> : items.length ? items.map((x, i) => (
          <section key={x.id} className="ws-item">
            <div className="ws-mean">
              <p>{i || (base && bare(x.ja) !== bare(base)) ? <b lang="ja">{x.ja}</b> : null}<Zh>{x.zh}</Zh>{x.base ? <small lang="ja">{x.base}</small> : null}</p>
              <KeepTool note={x.note} />
            </div>
            {x.why ? <p className="ws-why"><Zh>{x.why}</Zh></p> : null}
            {x.heard ? <p className="ws-why"><Zh>{study.card.heard}</Zh></p> : null}
          </section>
        )) : <p className="muted">{study.card.none}</p>}
        {onAsk && !failed ? <Btn kind={d && !items.length ? 'primary' : 'secondary'} small wide className="ws-ask" onClick={ask}><MessageCircleQuestion size={18} />{study.card.ask}</Btn> : null}
        {items.length ? <Elsewhere clip={clip} line={line} items={items} /> : null}
      </div>
    </Sheet>
  );
}

interface Found { clip: Clip; line: number; key: string }
/** 别的对话里也有：点的那个词的在前，不够三句再用说法的补 */
function Elsewhere({ clip, line, items }: { clip: Clip; line: number; items: Item[] }) {
  const [xs, set] = useState<Found[] | null>(null), learn = useLearn(), playing = usePlaying();
  const key = items.map((x) => x.id).join();
  useEffect(() => {
    let on = true;
    const heard = (c: string) => !!getLearn().clips[c]?.heard, same = clip.lines[line].ja;
    (async () => {
      const out: Found[] = [];
      // 点的是哪个，先给哪个的例子：itemsOf 里词排在前面，光点在说法上的没有词
      for (const it of items) {
        // 长对话是短的接起来的：接它的那几段里，是同一句
        for (const x of await elsewhere(it.id, clip.id, heard, 3 + (clip.parts ? 2 : 0))) if (x.clip.lines[x.line].ja !== same && !clip.parts?.some((p) => p.id === x.clip.id) && !out.some((o) => o.clip.id === x.clip.id)) out.push({ ...x, key: it.id });
        if (out.length >= 3) break;
      }
      if (on) set(out.slice(0, 3));
    })().catch(() => { if (on) set([]); });
    return () => { on = false; };
  }, [key, clip.id, line]); // eslint-disable-line react-hooks/exhaustive-deps

  const ex = items.find((x) => x.ex)?.ex;
  if (!xs) return null;
  if (!xs.length) return ex ? <section className="ws-ex"><h3>{study.card.usage}</h3><p lang="ja">{ex.ja}</p><p className="muted"><Zh>{ex.zh}</Zh></p></section> : null;
  const hear = (x: Found) => {
    const l = x.clip.lines[x.line], k = `ws:${x.clip.id}`;
    if (playing === k) { stopAll(); return; }
    void playOne(l.recording, { key: k, rate: rateNow(x.clip, l.isMe) }).then((ok) => { const why = whyFailed(); if (!ok && why) toast(why); });
  };
  return (
    <section className="ws-else">
      <h3>{study.card.elsewhere}</h3>
      <ul>
        {xs.map((x) => {
          const l = x.clip.lines[x.line], on = playing === `ws:${x.clip.id}`, id = x.key.slice(2);
          const hit = (x.key[0] === 'w' ? l.w : l.g)?.find((m) => m[2] === id), p = hit ? null : x.clip.picks?.find((m) => m.line === x.line && m.base === id);
          return (
            <li key={x.clip.id} onClick={() => hear(x)}>
              <button type="button" className={cx('ws-spk', on && 'on')} aria-label={on ? common.stopHear(l.ja) : common.hear(l.ja)} onClick={(e) => { e.stopPropagation(); hear(x); }}><span><Volume2 size={18} /></span></button>
              <div>
                <Tap line={l} still kana={learn.prefs.kana} onPick={() => {}} on={hit ? { s: hit[0], e: hit[1] } : p ? { s: p.s, e: p.s + p.ja.length } : null} />
                <p className="muted"><Zh>{l.zh}</Zh></p>
                <button type="button" className="ws-go" onClick={(e) => { e.stopPropagation(); playClip(x.clip.id, x.line); }}><Zh>{whereOf(x.clip.id)}</Zh><ChevronRight size={16} aria-hidden="true" /></button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
