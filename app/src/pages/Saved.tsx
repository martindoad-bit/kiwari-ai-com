/** 收藏的句子、没听清的句子，和「练这些」 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, X } from 'lucide-react';
import { preload } from '../audio';
import { UNITS, unitOf } from '../content';
import { back, replace, usePath } from '../router';
import { getLearn, isSaved, toggleSaved, useLearn } from '../store';
import type { SavedLine } from '../types';
import { Btn, IconBtn, Link, Task, Words } from '../ui';
import { SpeedBtn, Toggles, useOpened } from '../steps/practice';
import { clipName, savedRound } from '../steps/practice-rules';
import { cx, Empty, Horn, HornBtn, lineSound, useKeepScroll, useKept, useOne, warm, type One } from './ca-kit';
import './Saved.css';

type Why = SavedLine['why'];
const ROUND = 20;
const keyOf = (s: SavedLine) => `${s.why}:${s.clip}:${s.line}`;
const flip = (s: SavedLine) => toggleSaved(s.clip, s.line, s, s.why);
/** 上一版收藏的，还没有标好的读音 */
const stale = (s: SavedLine) => s.isMe === undefined || (!s.ruby && /[\u4e00-\u9fff0-9]/.test(s.ja));
const here = (s: SavedLine) => isSaved(getLearn(), s.clip, s.line, s.why);
/** 这次打开以后练过的，下一轮排到后面 */
const practiced = new Set<string>();

export default function Saved() {
  const path = usePath();
  const why = new URLSearchParams(path.split('?')[1] ?? '').get('practice');
  return why === 'saved' || why === 'missed' ? <Practice key={why} why={why} /> : <List />;
}

function source(s: SavedLine) {
  const head = UNITS[unitOf(s.clip)], c = head?.clips.find((x) => x.id === s.clip);
  return c ? `${head.name}：${c.use === 'exam' ? clipName(getLearn(), head, c) : c.title}` : '';
}
const soundOf = (s: SavedLine, speed: number) => lineSound(s.clip, s.line, speed, s.recording);

function List() {
  const learn = useLearn(), one = useOne(), opened = useOpened<string>();
  const count = (w: Why) => learn.saved.filter((s) => s.why === w).length;
  const [tab, setTab] = useKept<Why>('caTab', count('saved') || !count('missed') ? 'saved' : 'missed');
  /** 打开这一页时的样子。取消的留在原处，方便放回来 */
  const [snap, setSnap] = useState(learn.saved);
  useKeepScroll();
  const rows = useMemo(() => {
    const now = new Map(learn.saved.map((s) => [keyOf(s), s])), had = new Set(snap.map(keyOf));
    return [...snap.map((s) => now.get(keyOf(s)) ?? s), ...learn.saved.filter((s) => !had.has(keyOf(s)))].filter((s) => s.why === tab).sort((a, b) => b.at - a.at);
  }, [snap, learn.saved, tab]);
  const [more, setMore] = useKept('caMore', 50);
  useEffect(() => { void warm(rows.filter((s, i) => i < 12 || (i < more && stale(s))).map((s) => unitOf(s.clip))); }, [rows, more]);
  const n = count(tab);
  const change = (w: Why) => { if (w === tab) return; one.stop(); setSnap(getLearn().saved); setMore(50); setTab(w); };

  return (
    <main className="page ca-saved">
      <h1 className="h1">收藏</h1>
      <div className="ca-levels two" role="group" aria-label="看哪些句子">
        {(['saved', 'missed'] as const).map((w) => <button key={w} type="button" aria-pressed={w === tab} onClick={() => change(w)}>{w === 'saved' ? '收藏的' : '没听清的'} <small>{count(w)}</small></button>)}
      </div>
      {rows.length ? (
        <>
          <div className="ca-savedbar">{n ? <Link className="btn primary" to={`/saved?practice=${tab}`}>练这些</Link> : <Btn kind="primary" disabled>练这些</Btn>}<Toggles at="list" onZh={opened.clear} /></div>
          <div className="ca-list">
            {rows.slice(0, more).map((s) => { const k = keyOf(s), on = opened.has(k); return <Row key={k} s={s} one={one} off={!learn.saved.some((x) => keyOf(x) === k)} speed={learn.prefs.speed} kana={learn.prefs.kana || on} zh={learn.prefs.zh.list || on} onHear={() => opened.add(k)} />; })}
          </div>
          {rows.length > more ? <Btn wide style={{ marginTop: 14 }} onClick={() => setMore(more + 50)}>再看一些</Btn> : null}
        </>
      ) : (
        <Empty to="/" label="去练习">{tab === 'saved' ? '还没有。看原文时，点句子旁边的书签，就收到这里' : '还没有。听完选「大概懂」，点一下没听清的句子，就收到这里'}</Empty>
      )}
    </main>
  );
}

function Row({ s, one, off, speed, kana, zh, onHear }: { s: SavedLine; one: One; off: boolean; speed: number; kana: boolean; zh: boolean; onHear?: () => void }) {
  const k = `ca:${keyOf(s)}`, from = source(s), box = useRef<HTMLDivElement>(null), was = useRef(off);
  // 按钮换了一个，键盘焦点跟过去
  useEffect(() => { if (was.current === off) return; was.current = off; if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>(':scope > button:last-child')?.focus({ preventScroll: true }); }, [off]);
  return (
    <div ref={box} className={cx('line ca-savedrow', off && 'off')}>
      <HornBtn one={one} k={k} ja={s.ja} onClick={() => { onHear?.(); void one.tap(k, () => soundOf(s, speed)); }} />
      <div className="ca-grow">
        <Words p={s} kana={kana} zh={zh} />
        {from ? <Link className="ca-from" aria-label={`打开这段对话，${from}`} to={`/play/${s.clip}/${s.line}`}><span>{from}</span></Link> : null}
      </div>
      {off ? <Btn kind="text" className="ca-putback" aria-label={`放回来：${s.ja}`} onClick={() => flip(s)}>放回来</Btn>
        : <IconBtn label={s.why === 'saved' ? '取消收藏' : '移出'} onClick={() => flip(s)}>{s.why === 'saved' ? <Bookmark size={21} fill="currentColor" /> : <X size={21} />}</IconBtn>}
    </div>
  );
}

/* ---------- 练这些 ---------- */
type Mode = 'ear' | 'zh';
const choose = (why: Why, mode: Mode) => savedRound(getLearn().saved, why, mode === 'zh', (s) => practiced.has(keyOf(s)), ROUND);

function Practice({ why }: { why: Why }) {
  const learn = useLearn(), one = useOne(), speed = learn.prefs.speed;
  const mine = learn.saved.some((x) => x.why === why && x.isMe);
  const [kept, setMode] = useKept<Mode>('caMode', 'ear'), mode = mine ? kept : 'ear';
  const [round, setRound] = useState(() => choose(why, mode));
  const [at, setAt] = useState(0), [open, setOpen] = useState(false), [failed, setFailed] = useState(false);
  const [out, setOut] = useState<string[]>([]);
  const foot = useRef<HTMLDivElement>(null);
  // 以前收藏的，读音是后来补上的，所以每次拿最新的
  const s = round[at] && (learn.saved.find((x) => keyOf(x) === keyOf(round[at])) ?? round[at]), k = s ? `ca:p:${keyOf(s)}` : '';

  const close = () => back('/saved');
  useEffect(() => { if (!round.length) replace('/saved'); }, [round.length]);
  // 盖住整页时，后面的导航不能点到
  useEffect(() => {
    const behind = [...document.querySelectorAll<HTMLElement>('.mast,.tabbar')];
    behind.forEach((x) => { x.inert = true; });
    document.body.style.overflow = 'hidden';
    return () => { behind.forEach((x) => { x.inert = false; }); document.body.style.overflow = ''; };
  }, []);
  // 以前收藏的句子不知道是谁说的，读到内容才知道
  useEffect(() => { void warm(getLearn().saved.filter((x) => x.why === why && stale(x)).map((x) => unitOf(x.clip))); }, [why]);
  useEffect(() => { const soon = round.slice(at, at + 4); void warm(soon.map((x) => unitOf(x.clip))); preload(soon.map((x) => x.recording)); }, [round, at]);

  const play = async (x: SavedLine) => { setFailed(false); if (await one.run(`ca:p:${keyOf(x)}`, () => soundOf(x, speed)) === 'failed') setFailed(true); };
  // 「听了想意思」一上来就放；「看中文说日语」翻开答案才放
  useEffect(() => {
    setFailed(false);
    if (!s || mode !== 'ear') return;
    // 换页时会先停掉所有声音，等那之后再放
    const t = setTimeout(() => void play(s), 30);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, mode]);
  useEffect(() => { foot.current?.querySelector<HTMLElement>('.primary')?.focus({ preventScroll: true }); }, [at, open]);

  const show = () => { setOpen(true); if (mode === 'zh' && s) void play(s); };
  const step = (gone: boolean) => {
    if (!s) return;
    one.stop();
    practiced.add(keyOf(s));
    if (gone && here(s)) { flip(s); setOut([...out, keyOf(s)]); }
    setOpen(false); setFailed(false); setAt(at + 1);
  };
  const again = (m = mode) => { setRound(choose(why, m)); setAt(0); setOut([]); setOpen(false); };
  const swap = (m: Mode) => { if (m === mode) return; one.stop(); setMode(m); again(m); };
  if (!round.length) return null;

  if (!s) {
    const left = learn.saved.filter((x) => x.why === why && (mode === 'ear' || x.isMe)).length, gone = round.filter((x) => out.includes(keyOf(x)));
    const now = gone.filter((x) => !learn.saved.some((y) => keyOf(y) === keyOf(x))).length;
    return (
      <div className="ca-over"><Task title={why === 'saved' ? '收藏的句子' : '没听清的句子'} onClose={close}
        foot={<><Btn kind="primary" wide onClick={close}>回到收藏</Btn>{left ? <Btn wide onClick={() => again()}>再练 {Math.min(left, ROUND)} 句</Btn> : null}</>}>
        <div className="ca-end"><h1 className="h1">这一轮 {round.length} 句练完了</h1><p>{now ? `移出 ${now} 句，还留着 ${left} 句` : `这 ${left} 句都还留着`}</p></div>
        {gone.length ? <section><h2 className="ca-h2">{now ? `移出的 ${now} 句` : '都放回来了'}</h2><div className="ca-list">{gone.map((x) => <Row key={keyOf(x)} s={x} one={one} off={!learn.saved.some((y) => keyOf(y) === keyOf(x))} speed={speed} kana={learn.prefs.kana} zh />)}</div></section> : null}
      </Task></div>
    );
  }
  const on = one.playing === k;
  return (
    <div className="ca-over"><Task title={why === 'saved' ? '收藏的句子' : '没听清的句子'} sub={`第 ${at + 1} 句，共 ${round.length} 句`} along={{ at: at + 1, of: round.length }} onClose={close} right={<SpeedBtn speed={speed} />}
      foot={<div ref={foot} className={open ? 'pair' : undefined}>{open ? <><Btn onClick={() => step(true)}>记住了，移出</Btn><Btn kind="primary" onClick={() => step(false)}>{at + 1 < round.length ? '留着，下一句' : '留着'}</Btn></> : <Btn kind="primary" wide onClick={show}>看答案</Btn>}</div>}>
      {mine ? (
        <div className="ca-levels two" role="group" aria-label="怎么练">
          <button type="button" aria-pressed={mode === 'ear'} onClick={() => swap('ear')}>听了想意思</button>
          <button type="button" aria-pressed={mode === 'zh'} onClick={() => swap('zh')}>看中文说日语</button>
        </div>
      ) : null}
      <section className="card ca-ask" aria-live="polite">
        {mode === 'zh' ? <p className="ca-q">{s.zh}</p> : null}
        {mode === 'ear' || open ? (
          <button type="button" className="ca-bighorn" onClick={() => { if (on) one.stop(); else void play(s); }}>
            <Horn one={one} k={k} big={!open} /><span>{failed ? '没放出来，点这里再试' : on ? '正在放，点一下停' : one.loading === k ? '录音加载中…' : '再听一遍'}</span>
          </button>
        ) : null}
        {open ? <div className="line ca-answer in-view"><Words p={s} kana={learn.prefs.kana} zh={mode === 'ear'} /></div>
          : null}
        {open ? <p className="tiny muted">{source(s)}</p> : null}
      </section>
    </Task></div>
  );
}
