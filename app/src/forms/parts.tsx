// 【系统：页·变形】几页共用的：读变形库、变好的样子怎么上色、一种形的讲解。先读 docs/系统.md。
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Info, Volume2 } from 'lucide-react';
import { forms as words } from '../copy';
import { BLANK, StateTag, type Sound } from '../quiz';
import { useLearn } from '../store';
import { Failed, Ja, Loading, Zh } from '../ui';
import { picking } from '../ui/pick';
import { useSettle } from '../ui/settle';
import { BREAK, plainOf } from '../ui/text';
import { useOnline } from '../world/saved';
import type { FormRow, Look, State } from '.';
import { loadForms, type Form, type FormsData, type Line, type Of, type Rule, type Word } from './data';
import './forms.css';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
/** 网址里写的是哪一种：/forms/verb。别的不认 */
export const ofIn = (x: string): Of | null => (x === 'verb' || x === 'adj' ? x : null);

/* ---------- 读变形库 ---------- */
/** 没读到的：说清楚，能再试；没网的时候网回来了自己再读一次 */
export function useBank(): { data: FormsData | null; wait: ReactNode } {
  const [data, set] = useState<FormsData | null>(null), [bad, setBad] = useState(false), [n, setN] = useState(0), online = useOnline();
  useEffect(() => { let on = true; setBad(false); loadForms().then((x) => { if (on) set(x); }, () => { if (on) setBad(true); }); return () => { on = false; }; }, [n]);
  useEffect(() => { if (online && bad) setN(n + 1); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, wait: data ? null : bad ? <Failed retry={() => setN(n + 1)} text={online ? undefined : words.off} /> : <Loading /> };
}
/** 换了一题、按钮换了意思，0.4 秒里的点按不接（ui/settle.tsx）。顶栏上的叉、「不方便出声」不换意思，随时能按 */
export function useGuard(on: unknown) {
  const s = useSettle(on); return { ...s, onClickCapture: (e: MouseEvent) => { if (!(e.target as Element).closest('.taskbar')) s.onClickCapture(e); } };
}
export const useKana = (): boolean => useLearn().prefs.kana;

/* ---------- 一个样子 ---------- */
/** 这个词的这种形，和词尾那一截。辞书形没有另外写的，就是词自己 */
export const shapeOf = (w: Word, form: string): Look & { tail: string } => w.shapes[form] ?? { ja: w.ja, kana: w.kana, ruby: w.ruby, recording: w.recording, tail: '' };
/** 变好的样子：词尾那一截上色，一眼看出变的是哪里 */
export function Bent({ p, tail, kana }: { p: Pick<Look, 'ja' | 'ruby'>; tail: string; kana: boolean }) {
  const ruby = p.ruby ?? p.ja, stem = ruby.endsWith(tail) ? ruby.slice(0, ruby.length - tail.length) : ruby;
  // 最后一个汉字的注音比字宽：跟平常一样，可以往后面的词尾上搭一点，不然「払 います」中间空一截
  return <span className={cx('fm-bent', stem.endsWith('}') && 'lap')}>{stem ? <Ja p={{ ja: plainOf(stem), ruby: stem }} kana={kana} /> : null}{stem !== ruby ? <b className="ja fm-tail" lang="ja">{tail}</b> : null}</span>;
}
/** 空后面紧跟着的标点，跟着空走：不然换了行，一行开头是个「、」 */
const TIED = /^[、。，！？!?…」』）]+/;
/** 空后面到下一个能换行的地方，短短几个假名的（から、　よ。　です。），整个跟着空走；长的（ください。）只带标点 */
const tiedTo = (rest: string): string => { const near = rest.split(BREAK)[0]; return near.length <= 3 && !near.includes('{') ? near : TIED.exec(rest)?.[0] ?? ''; };
/** 一句话，空里填着 children。lead：他拼错的，写在空前面，放不下就跟空分两行，不顶出框去。切开的地方原来能换行的，还能换 */
export function Filled({ l, kana, lead, children }: { l: Line; kana: boolean; lead?: ReactNode; children: ReactNode }) {
  const [head, rest = ''] = l.ruby.split(BLANK), tied = tiedTo(rest), tail = rest.slice(tied.length), some = (x: string) => (x ? <Ja p={{ ja: plainOf(x), ruby: x }} kana={kana} /> : null);
  return <>{some(head)}{head.endsWith(BREAK) ? <wbr /> : null}{lead ? <>{lead}<wbr /></> : null}<span className="fm-tied">{children}{tied ? <span className="ja" lang="ja">{tied}</span> : null}</span>{tail.startsWith(BREAK) ? <wbr /> : null}{some(tail)}</>;
}
/** 点了念。放不出来的没有喇叭，也点不动。用 div 不用 button：字要能选中复制 */
export function Hear({ k, p, sound, className, children }: { k: string; p: Look; sound: Sound; className?: string; children: ReactNode }) {
  const can = !!sound.can(p), on = sound.on(k), tap = () => { if (on) sound.stop(); else void sound.play(k, p); };
  return (
    <div role={can ? 'button' : undefined} tabIndex={can ? 0 : undefined} className={cx('fm-hear', on && 'on', className)} onClick={(e) => { if (can && !picking(e)) tap(); }} onKeyDown={(e) => { if (can && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) tap(); } }}>
      {can ? <span className="fm-horn" aria-hidden="true"><Volume2 size={18} /></span> : null}{children}
    </div>
  );
}

/** 小签：学习中、已掌握。没练过的不写 */
export const Tag = ({ state }: { state: State }) => <StateTag state={state === 'on' ? 'learning' : state === 'done' ? 'mastered' : 'new'} />;

/* ---------- 一条规则 ---------- */
export const wordsOf = (data: FormsData): Map<string, Word> => new Map(data.words.map((w) => [w.id, w]));
/** 这条规则管的是哪几类词：看它管的所有词，不是看例子 */
export const kindsOf = (r: Rule, of: Of, all: Map<string, Word>): string[] => [...new Set(r.eg.flatMap((id) => all.get(id)?.type ?? []))].sort().map((k) => words.types[of][k]);
const Arrow = () => <i className="fm-to" aria-hidden="true" />;
/** 几个词尾最后一样的那一截：います、きます、ぎます 都是 ます */
function endOf(xs: string[]): string { let n = 0; while (xs.every((x) => x.length > n + 1 && x[x.length - 1 - n] === xs[0][xs[0].length - 1 - n])) n++; return n ? xs[0].slice(-n) : ''; }
const isPairs = ({ ends, to }: Rule) => ends.length > 1 && ends.length === to.length, isGrid = (r: Rule) => isPairs(r) && r.ends.length > 3;
/** 词尾 → 变成什么。一对一又有好几对的（う → います，く → きます…）摆成上下两排，一列一对，一样的尾巴只写一回 */
function Ends({ rule }: { rule: Rule }) {
  const { ends, to } = rule;
  // い → い：写成「い不用变」
  if (ends.join() === to.join()) return <span className="fm-ends">{words.arrow(ends, to)}</span>;
  if (isGrid(rule)) {
    const a = endOf(ends), b = endOf(to), cut = (x: string, t: string) => x.slice(0, x.length - t.length);
    return <span className="fm-grid" style={{ gridTemplateColumns: `repeat(${ends.length},minmax(0,1fr)) auto` }} lang="ja">{ends.map((x) => <span key={`a${x}`}>{cut(x, a)}</span>)}<i>{a}</i>{to.map((x) => <b key={`b${x}`}>{cut(x, b)}</b>)}<b className="fm-same">{b}</b></span>;
  }
  return <span className="fm-ends" lang="ja">{ends.join('') ? <>{ends.map((x) => <span key={x}>{x}</span>)}<Arrow /></> : <span aria-hidden="true">＋</span>}<b>{to.join('、')}</b></span>;
}
interface Ctx { form: Form; words: Map<string, Word>; sound: Sound; kana: boolean }
/** 例子：読む → 読んで，点了念变好的那个 */
function Example({ w, form, sound, kana }: Omit<Ctx, 'words'> & { w: Word }) {
  const to = shapeOf(w, form.id), from = form.from === 'masu' ? shapeOf(w, 'masu') : w;
  return <Hear k={`e:${w.id}`} p={to} sound={sound} className="bare"><Ja p={from} kana={kana} /><Arrow /><Bent p={to} tail={to.tail} kana={kana} /></Hear>;
}
/** 日文里用到的汉字：认得出「去掉る」的 る 是词尾，「帰る」是一个词 */
const kanjiOf = new WeakMap<Map<string, Word>, Set<string>>();
/**
 * 规则的那句话，跟大字、例子说的是一样的就不写：去掉る，加て。它提到的假名、词，这一行上都已经有了，也没有说 a、i、u 这些音，就是一样的。
 * seen 这一行上看得见的字；kana 关着的时候读音看不见，「念きて」就得写
 */
export function saysMore(note: string, seen: string[], all: Map<string, Word>): boolean {
  let ks = kanjiOf.get(all); if (!ks) kanjiOf.set(all, ks = new Set([...all.values()].flatMap((w) => [...w.ja].filter((c) => /[\u4e00-\u9fff]/.test(c)))));
  const has = (s: string) => seen.some((x) => x.includes(s));
  return /[a-z]/i.test(note) || [...note.matchAll(/([\u4e00-\u9fff]?)([\u3041-\u3096]+)/g)].some(([, c, k]) => !has(ks.has(c) ? c + k : k));
}
/** 滚到看得见这一条。已经看得见的不动；要滚的，停在一行的头上，不把上面的字切成半行 */
function reveal(row: HTMLElement): void {
  const pane = row.closest<HTMLElement>('.sheet,.taskbody'); if (!pane) return;
  const head = pane.querySelector(':scope>header'), edge = () => (head ? head.getBoundingClientRect().bottom : pane.getBoundingClientRect().top), fits = () => { const r = row.getBoundingClientRect(); return r.top >= edge() - 1 && r.bottom <= pane.getBoundingClientRect().bottom - 6; };
  if (fits()) return;
  for (const e of pane.querySelectorAll('.fm-lesson h2,.fm-rule')) {
    // 弹层的标题滚到顶上才粘住，位置会变：量两回
    for (let i = 0; i < 2; i++) pane.scrollTop += e.getBoundingClientRect().top - edge() - (e.tagName === 'H2' ? 8 : 0);
    if (e === row || fits()) return;
  }
}
/**
 * 一条规则：左边词尾变成什么，右边一个例子，最右边「练」；一句话在下面，占满一行。窄的、字大的，例子自己换到下一行，话不会被它挤成一条。
 * する、くる 那条，两个例子就是规则，不再写一遍词尾；分三类没有变，摆几个词，看着像二类的那八个全摆出来，要一个一个记。
 * kinds：管的是哪一类，每条都写。る → って 和 る → て 差在这儿；「い换成くない」不写是い形容词，きれい 就变错了。分三类那一页不写，箭头后面就是
 */
function RuleLi({ rule: r, form, words: all, sound, kana, kinds, tag, only, now }: Ctx & { rule: Rule; kinds: string[]; tag: ReactNode; only: ReactNode; /** 他刚错的就是这一条：标出来，滚到看得见 */ now: boolean }) {
  const box = useRef<HTMLDivElement>(null); useEffect(() => { if (now && box.current) reveal(box.current); }, [now]);
  const eg = r.eg.flatMap((id) => all.get(id) ?? []), sort = form.id === 'type', grid = isGrid(r), two = isPairs(r) && !grid && !sort;
  /** 词尾写法跟别的规则一样、词又少的：是那条的例外 */
  const odd = form.rules.some((x) => x !== r && x.ends.join() === r.ends.join() && x.eg.length > r.eg.length), from = (w: Word) => (form.from === 'masu' ? shapeOf(w, 'masu') : w).kana;
  const shown = sort ? (odd ? eg : eg.slice(0, 3)) : two ? r.ends.flatMap((e) => eg.find((w) => from(w) === e) ?? eg.find((w) => from(w).endsWith(e)) ?? []) : eg.slice(0, 1);
  const egs = <span className="fm-egs">{shown.map((w) => (sort ? <Hear key={w.id} k={`e:${w.id}`} p={w} sound={sound} className="bare"><Ja p={w} kana={kana} /></Hear> : <Example key={w.id} w={w} form={form} sound={sound} kana={kana} />))}</span>;
  const seen = [...(two ? [] : [...r.ends, ...r.to]), ...shown.flatMap((w) => [w, shapeOf(w, form.id), ...(form.from === 'masu' ? [shapeOf(w, 'masu')] : [])]).flatMap((x) => (kana ? [x.ja, x.kana] : [x.ja]))], note = r.note && (sort || kinds.length > 1 || saysMore(r.note, seen, all)) ? r.note : '';
  return (
    <div className={cx('fm-rule', now && 'now')} ref={box}>
      <div className="fm-top"><div className="fm-map">{kinds.length ? <em className="fm-kind">{kinds.join('、')}</em> : null}{two ? egs : grid ? null : <Ends rule={r} />}{tag}</div>{two || sort ? null : egs}</div>{only}
      {grid ? <div className="fm-full"><Ends rule={r} /></div> : null}
      {sort ? <div className="fm-full">{egs}</div> : null}
      {note ? <p className="fm-note fm-full"><Zh>{note}</Zh></p> : null}
    </div>
  );
}

/* ---------- 讲解 ---------- */
/**
 * 一种形：什么时候用、怎么变、注意。一种形那一页、头一回碰到先出的、答错了点开的，都是它。
 * row、onOnly 只有一种形那一页给：每条规则练得怎么样，点「练」只练这一条（rule 是 use 就是只练放进句子）
 */
export function Lesson({ data, form, sound, row, now, onOnly }: { data: FormsData; form: Form; sound: Sound; row?: FormRow; /** 刚错的是哪一条规则：点开来看的时候标出来 */ now?: string; onOnly?(rule: string): void }) {
  const kana = useKana(), [about, setAbout] = useState(false), all = wordsOf(data), t = words.page;
  const only = (rule: string, name: string) => (onOnly ? <button type="button" className="btn secondary fm-only" aria-label={t.onlyOf(name)} onClick={() => onOnly(rule)}>{t.only}</button> : null);
  return (
    <div className="fm-lesson">
      <p className="fm-zh"><Zh>{form.zh}</Zh></p>
      {form.use.length ? <section><h2>{t.use}</h2><div className="box fm-use">{form.use.map((l) => { const s = shapeOf(all.get(l.word)!, l.form); return (
        <Hear key={l.id} k={`u:${l.id}`} p={l.full} sound={sound}><span className="fm-tx"><span className="fm-line"><Filled l={l} kana={kana}><Bent p={s} tail={s.tail} kana={kana} /></Filled></span><span className="zh"><Zh>{l.zh}</Zh></span></span></Hear>
      ); })}</div></section> : null}
      <section>
        <h2>{form.id === 'type' ? t.sort : t.how}{row ? <button type="button" className="fm-ask" aria-expanded={about} onClick={() => setAbout(!about)}><Info size={18} aria-hidden="true" />{t.ask}</button> : null}</h2>
        {about ? <p className="fm-about"><Zh>{t.about + (row?.use ? t.blame : '')}</Zh></p> : null}
        <div className="box fm-rules">
          {form.rules.map((r) => <RuleLi key={r.id} rule={r} now={r.id === now} kinds={form.id === 'type' ? [] : kindsOf(r, form.of, all)} form={form} words={all} sound={sound} kana={kana} tag={row ? <Tag state={row.rules.find((x) => x.rule.id === r.id)?.state ?? 'new'} /> : null} only={only(r.id, words.arrow(r.ends, r.to))} />)}
          {row?.use ? <div className="fm-rule fm-uses"><div className="fm-top fm-map"><b>{t.line}</b><Tag state={row.use} /></div>{only('use', t.line)}</div> : null}
        </div>
      </section>
      {form.note ? <section className="fm-more"><h2>{t.note}</h2><ul>{form.note.split('\n').filter(Boolean).map((x) => <li key={x}><Zh>{x}</Zh></li>)}</ul></section> : null}
    </div>
  );
}
