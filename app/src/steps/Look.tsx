/** 点词出词卡、问文桑：问法、一问一答、做题的说明，凡是日文都用这一套。外面包一层 Look，里面随处能点 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { About } from '../ai';
import { useKept, type NewNote } from '../notes';
import AskSheet from '../study/AskSheet';
import WordSheet, { readDict } from '../study/WordSheet';
import type { Word } from '../types';
import { later } from '../quiet';
import { useWords } from '../useContent';
import { Zh } from '../ui';
import { Tap, type Spot } from '../ui/Tap';
import { bitsOf, homeOf, lineOf, type Home } from './home';

interface Api { words: Record<string, Word> | null; kept(id: string): boolean; word(h: Home, s: Spot): void; ask(h: Home): void }
const Ctx = createContext<Api>({ words: null, kept: () => false, word: () => {}, ask: () => {} });
export const useLook = () => useContext(Ctx);

export function Look({ children }: { children: ReactNode }) {
  const words = useWords(), kept = useKept(), [card, setCard] = useState<{ h: Home; s: Spot } | null>(null), [ask, setAsk] = useState<{ about: About; note?: NewNote } | null>(null);
  useEffect(() => later(readDict), []);
  return (
    <Ctx.Provider value={{ words, kept, word: (h, s) => setCard({ h, s }), ask: (h) => setAsk({ about: { clip: h.clip, line: h.line } }) }}>
      {children}
      {card ? <WordSheet clip={card.h.clip} line={card.h.line} spot={card.s} onClose={() => setCard(null)} onAsk={(x) => setAsk(x)} /> : null}
      {ask ? <AskSheet about={ask.about} note={ask.note} onClose={() => setAsk(null)} /> : null}
    </Ctx.Provider>
  );
}

/** 一句日文，每个词都能点。still：先不能点（这一句还没点开）。mark：垫一块底色的那一截 */
export function JaTap({ home, kana, still, lit = !still, mark }: { home: Home; kana: boolean | 'line'; still?: boolean; lit?: boolean; mark?: Pick<Spot, 's' | 'e'> | null }) {
  const look = useLook(), l = home.clip.lines[home.line];
  return <>
    {kana === 'line' && l.kana !== l.ja ? <span className="kana" lang="ja">{l.kana}</span> : null}
    <Tap line={l} kana={kana === true} still={still} lit={lit} keys={!still} kept={look.kept} on={mark} onPick={(s) => look.word(home, s)} />
  </>;
}
/** 中文的说明，里面「」括着的日文也能点。原句里有的，点的就是原句那一截 */
export function Why({ text, home }: { text: string; home: Home }) {
  const { words } = useLook(), l = home.clip.lines[home.line];
  const bits = useMemo(() => bitsOf(text).map((b) => {
    if (!b.ja) return { b };
    const at = l.ja.indexOf(b.s); if (at < 0) return { b, h: homeOf(home.clip.id, home.clip.scene, [lineOf({ ja: b.s, zh: '', kana: b.s }, l.isMe, words)], 0) };
    // 只露出那一截，别的字不画
    return { b, h: homeOf(home.clip.id, home.clip.scene, [{ ...l, w: l.w, g: l.g }], 0), at };
  }), [text, l, words]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{bits.map(({ b, h, at }, i) => (!h ? <Zh key={i}>{b.s}</Zh> : <span key={i} className="lk-bit">「{at === undefined ? <JaTap home={h} kana={false} lit={false} /> : <Piece home={h} s={at} e={at + b.s.length} />}」</span>))}</>;
}
/** 原句里的一截：点了照样按整句去查、去记 */
function Piece({ home, s, e }: { home: Home; s: number; e: number }) {
  const look = useLook(), l = home.clip.lines[0], move = (xs: Line3[] | undefined) => xs?.flatMap(([a, b, id]): Line3[] => (a >= s && b <= e ? [[a - s, b - s, id]] : []));
  return <Tap line={{ ja: l.ja.slice(s, e), w: move(l.w as Line3[] | undefined), g: move(l.g as Line3[] | undefined) }} kana={false} keys kept={look.kept} onPick={(x) => look.word(home, { ...x, s: x.s + s, e: x.e + s })} />;
}
type Line3 = [number, number, string];
