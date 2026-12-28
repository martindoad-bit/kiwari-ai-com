/** 复习的一组 /review/go：八张，随时能停，停在哪都算数。?more=1 不管到没到日子；?talk=1.1-02 只有这段对话，换他说。每张怎么走在 review/Card.tsx，挑哪几张在 review/group.ts */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, Ellipsis, Volume2, VolumeX } from 'lucide-react';
import { PACES, preload, setPace } from '../audio';
import { getAsks, unitOf } from '../content';
import { askName, common, review as words } from '../copy';
import { headOf } from '../engine';
import { answer, groupOf, mute, todayKeys } from '../review';
import Card, { ToClip, toName, type Answer, type Quiet } from '../review/Card';
import { before, clipKey, glance, undo, type Lane } from '../review/cards';
import { deal, resultOf, wasMissed } from '../review/deal';
import { picFor } from '../review/pics';
import { begin, drop, ending, step, type Done as Answered } from '../review/run';
import type { Shown } from '../review/show';
import { playClip } from '../play/open';
import { back, go, replace, usePath } from '../router';
import { End, EndFoot, type Left } from '../steps/End';
import { getLearn, keep, update, useLearn } from '../store';
import type { Card as Kept, Pace } from '../types';
import { Failed, IconBtn, Loading, Pix, Seg, Sheet, Task, Zh } from '../ui';
import { PaceMark } from '../ui/PaceMark';
import { nameAt } from '../world';
import { plain } from '../world/cast';
import { thing } from '../world/things';
import { isBlank, missedOf, titleOf, type Went } from './ReviewEnd';

/** 这一张答了什么。old：答之前是什么样，改主意的时候退回去重新算 */
interface Now { a: Answer; old: Record<string, Kept | undefined> }
/** 去听那段对话了，半小时里回来接着这一张 */
let left: { run: Went; x: Shown; now: Now | null; was: boolean; at: number } | null = null;
const HOUR = 3600000;
/** 不方便开口：这回打开 App 期间都算，关了就忘 */
let hushed = false;
/** 「不再复习」点错了，这么久以内能撤销（毫秒） */
const REGRET = 7000;
/** 复习页写着「今天 n 句」，点进来就是那 n 张；more 是「再来一组」「现在复习」。今天的已经没有了，也给一组，不空着 */
const start = (more: boolean, talk: string | null = null): Went => { const now = Date.now(), l = getLearn(), got = talk ? [clipKey(talk)] : more ? groupOf(l, now, true) : todayKeys(l, now); return begin(got.length || more ? got : groupOf(l, now, true), Object.keys(l.blooms)); };
const nameOf = (x: Shown | null) => (!x || x.scene === null ? words.title : nameAt(x.scene, x.unit));
/** 自己加的、想练着说，可是没写中文的：没有题可看，改成听。练完写的也就是「听懂了」，不是「说出来了」 */
const askable = (x: Shown): Shown => (x.how === 'say' && !x.said.zh ? { ...x, how: 'ear' } : x);
/** 这一张有哪些录音，先读好 */
const sounds = (x: Shown): string[] => (x.how === 'talk' ? x.clip.lines.slice(0, 4).map((l) => l.recording) : [x.said?.recording, x.how === 'say' ? x.them?.recording : x.how === 'word' ? '' : x.reply?.recording]).filter((s): s is string => !!s);

export default function ReviewGo() {
  const query = new URLSearchParams(usePath().split('?')[1] ?? ''), more = query.get('more') === '1', [kept] = useState(() => (left && Date.now() - left.at < HOUR / 2 ? left : null));
  const [run, setRun] = useState<Went>(() => kept?.run ?? start(more, query.get('talk'))), [x, setX] = useState<Shown | null>(kept?.x ?? null), [bad, setBad] = useState(false), [menu, setMenu] = useState(false), [n, setN] = useState(0), [quiet, setQuiet] = useState(hushed), [gone, setGone] = useState<string | null>(null);
  const said = useRef<Now | null>(kept?.now ?? null), was = useRef(kept?.was ?? false), pic = useRef<string | null>(kept?.x.pic ?? null), prev = useRef<Shown['how'] | null>(kept?.x.how ?? null), going = useRef(false);
  const key = run.keys[run.at] as string | undefined, over = !key, blank = isBlank(run), close = () => back('/review'), hush = { on: quiet, set: (on: boolean) => { hushed = on; setQuiet(on); } };

  useEffect(() => { left = null; }, []);
  // 点了「再来一组」，一张都排不出来的也一样
  useEffect(() => { if (blank) replace('/review'); }, [blank]);
  // 这一张、下一张
  useEffect(() => {
    if (!key) return; let on = true; going.current = false;
    const next = (r: Went, y: Shown) => void deal({ ...r, at: r.at + 1 }, getLearn(), Date.now(), y.how).then(({ x: z }) => { if (z) preload(sounds(z)); }, () => {});
    // 回来的这一张，还是刚才的样子
    if (kept && !n && run.at === kept.run.at && run.keys === kept.run.keys) { next(run, kept.x); return; }
    setX(null); setBad(false); said.current = null;
    deal(run, getLearn(), Date.now(), prev.current).then(({ run: r, x: z }) => {
      if (!on) return; const y = z && askable(z);
      // 跟出过的一样，换了一张：照新的排，再来一次
      if (r.keys !== run.keys) { setRun((o) => ({ ...o, keys: r.keys })); return; }
      if (!y) return;
      preload(sounds(y)); const p = picFor(y, pic.current); pic.current = p; prev.current = y.how; was.current = wasMissed(getLearn(), y, Date.now()); setRun((o) => ({ ...o, heard: r.heard })); setX({ ...y, pic: p }); next(r, y);
    }, () => { if (on) setBad(true); });
    return () => { on = false; };
  }, [run.at, key, n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!gone) return; const t = setTimeout(() => setGone(null), REGRET); return () => clearTimeout(t); }, [gone]);

  /** 答了马上记，停在哪都算数 */
  const onAnswer = (a: Answer) => { if (!key) return; const old = said.current?.old ?? before(getLearn(), key); said.current = { a, old }; update((l) => answer(undo(l, old), key, x ? resultOf(x, a) : a, Date.now())); keep(); };
  const pass = (skipped: boolean) => {
    if (going.current) return; going.current = true; const now = said.current;
    // 先不出声、又没有三句可选的，过了一眼：不算说出来，今天不再来
    if (!now && key && quiet && (x?.how === 'say' || x?.how === 'talk')) { update((l) => glance(l, key, Date.now())); keep(); }
    setRun((r) => ({ ...r, ...step(r, now && x && key ? { key, ok: now.a.ok, x, was: was.current, ...(x.how === 'say' && now.a.how === 'pick' ? { picked: true } : {}) } : null), ...(skipped ? { skipped, ...(x ? { missed: [...(r.missed ?? []), x] } : {}) } : {}) }));
  };
  const onNext = () => pass(false), onSkip = () => pass(true);
  const toClip = () => { if (!x?.to) return; left = { run, x, now: said.current, was: was.current, at: Date.now() }; if (typeof x.to === 'string') go(x.to); else playClip(x.to.clip, x.to.line); };
  const never = () => { setMenu(false); if (key) { setGone(key); update((l) => mute(l, key, Date.now())); keep(); setX(null); setRun((r) => ({ ...r, ...drop(r, key), out: [...(r.out ?? []), key], ...(x ? { missed: [...(r.missed ?? []), x] } : {}) })); } };
  const regret = () => { if (!gone) return; update((l) => mute(l, gone, Date.now(), false)); keep(); setGone(null); setX(null); setRun((r) => ({ ...r, out: r.out?.filter((k) => k !== gone), missed: r.missed?.filter((y) => y.key !== gone), keys: [...r.keys.slice(0, r.at), gone, ...r.keys.slice(r.at)] })); };
  const link = x?.to ? <ToClip x={x} onGo={toClip} /> : null, grave = !x || plain(x.clip?.id ?? x.unit ?? ''), sorry = gone ? <div className="rg-gone" role="status"><span>{words.gone}</span><button type="button" onClick={regret}>{words.undo}</button></div> : null;

  if (over) return !blank ? <Done run={run} sorry={sorry} onClose={close} onMore={() => { setGone(null); setRun(start(true)); setN(n + 1); }} /> : null;
  return (
    <Task title={nameOf(x)} onClose={close} foot={<div id="rg-foot" />} right={<IconBtn up label={words.more} onClick={() => setMenu(true)}><Ellipsis size={20} /></IconBtn>}>
      <div className="wk-path rg-path" role="img" aria-label={words.aria.along(run.at + 1)}>
        {run.keys.map((_, i) => <i key={i} className={i < run.at ? 'past' : i === run.at ? 'here' : undefined} />)}
        {grave ? null : <span style={{ left: `${((run.at + 0.5) / run.keys.length) * 100}%` }}><Pix key={run.at} name="huahua" size={38} /></span>}
      </div>
      <div className="rg">{x ? <Card key={`${n}/${run.at}/${key}`} x={x} was={kept?.x === x ? kept.now?.a ?? null : null} last={run.at === run.keys.length - 1} quiet={hush} link={link} onAnswer={onAnswer} onNext={onNext} onSkip={onSkip} /> : bad ? <Failed retry={() => setN(n + 1)} /> : <Loading />}</div>
      {sorry}
      {menu && x ? <Menu name={toName(x)} to={x.to ? toClip : null} quiet={hush} onNever={getLearn().cards[key] ? never : null} onClose={() => setMenu(false)} /> : null}
    </Task>
  );
}

function Menu({ name, to, quiet, onNever, onClose }: { name: string; to: (() => void) | null; quiet: Quiet; /** 还没进复习的（最后那段接话）没有 */ onNever: (() => void) | null; onClose(): void }) {
  const { pace } = useLearn().prefs;
  return (
    <Sheet title={words.more} onClose={onClose}>
      <div className="rg-menu">
        <Seg<Pace> label={words.pace.label} value={pace} options={[...PACES].sort((a, b) => 'snf'.indexOf(a[0]) - 'snf'.indexOf(b[0])).map((v) => ({ v, name: <PaceMark pace={v} />, label: words.pace[v] }))} onPick={setPace} />
        <div className="box">
          {to ? <button type="button" className="li" onClick={to}><b className="grow">{name}</b><ChevronRight size={20} aria-hidden="true" /></button> : null}
          <button type="button" className="li" aria-pressed={quiet.on} onClick={() => { quiet.set(!quiet.on); onClose(); }}><b className="grow">{quiet.on ? words.loud : words.quiet}</b>{quiet.on ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}</button>
          {onNever ? <button type="button" className="li" onClick={onNever}><b className="grow">{words.noMore}</b></button> : null}
        </div>
      </div>
    </Sheet>
  );
}

/** 练完：不打分，好消息在前。写什么看 review/run.ts 的 ending、图下面那一句看 ReviewEnd.ts，样子跟练一练是同一个（steps/End.tsx） */
function Done({ run, sorry, onClose, onMore }: { run: Went; sorry: ReactNode; onClose(): void; onMore(): void }) {
  const [{ blooms, weak, better, wrong = [], all }] = useState(() => ending(run, Object.keys(getLearn().blooms))), names = useAskNames(blooms), title = titleOf(run, all);
  const piles = (title: Record<Lane, string>, xs: Record<Lane, Answered[]>) => (['ear', 'say', 'word'] as const).map((k) => ({ title: title[k], xs: xs[k].flatMap(leftOf) })), did = [...piles(words.better, better), ...piles(words.weak, weak), { title: words.tags.wrong, xs: wrong.flatMap(leftOf) }];
  // 一张都没练成的、别的都对只跳过了一段的：没有话可说，也不能只剩一张画。跳过了哪段、哪几句不再复习，列出来
  const { skipped, out } = missedOf(run), bare = !title && !names.length && !did.some((y) => y.xs.length), lists = bare ? [{ title: common.names.noMore, xs: out.flatMap((x) => leftOf({ x })) }] : did;
  /** 能跳过的只有对话：写叫什么，点了去听 */
  const talks = (bare ? [{ title: words.skip, xs: skipped.flatMap(talkIn) }, { title: common.names.noMore, xs: out.flatMap(talkIn) }] : []).filter((y) => y.xs.length);
  return (
    <Task title={words.title} onClose={onClose} foot={<EndFoot onAgain={onMore} onLeave={onClose} />}>
      <End blooms={names} lists={lists}><header className={names.length || talks.length || lists.some((y) => y.xs.length) ? 'rg-over few' : 'rg-over'}>{title ? <h1>{title}</h1> : null}</header>
        {talks.map((y) => <section key={y.title}><h2>{y.title}</h2><div className="box">{y.xs.map((t) => <button key={t.id} type="button" className="li" onClick={() => { replace('/review'); playClip(t.id, t.line); }}><Pix name={thing(unitOf(t.id)).icon} size={40} /><b className="grow"><Zh>{t.name}</Zh></b><ChevronRight size={20} aria-hidden="true" /></button>)}</div></section>)}
      </End>
      {sorry}
    </Task>
  );
}
/** 列出来的一句。词写眼前那一截和它的意思；那一截没有人写过中文的，写说法本身；对话没有哪一句，不列 */
function leftOf({ x }: Pick<Answered, 'x'>): Left[] {
  if (x.how === 'talk') return [];
  if (x.how === 'word') { const f = x.face, w = f.zh === undefined && f.of ? { ja: f.of.ja, zh: f.of.zh ?? '' } : { ja: f.ja, zh: f.zh ?? '', ...(f.ruby ? { ruby: f.ruby } : {}) }; return [{ p: { ...w, kana: f.read ?? f.ja, recording: x.said?.recording ?? '' } }]; }
  return [{ p: x.said, me: x.how === 'say', ...('yes' in x && x.yes ? { yes: x.yes } : {}) }];
}
/** 没练成的一段对话：叫什么、从第几句起。点了去听 */
function talkIn(x: Shown): { id: string; line: number; name: string }[] { const to = x.how === 'talk' && typeof x.to === 'object' ? x.to : null, h = to ? headOf(to.clip) : undefined; return to && h ? [{ id: to.clip, line: to.line, name: h.s ?? h.title }] : []; }
/** 今天开了花的几问叫什么 */
function useAskNames(ids: string[]): { id: string; name: string }[] {
  const [all, set] = useState<Record<string, string>>({}); useEffect(() => { if (ids.length) void getAsks().then((xs) => set(Object.fromEntries(xs.map((a) => [a.id, askName(a.intent)]))), () => {}); }, [ids]);
  return useMemo(() => ids.flatMap((id) => (all[id] ? [{ id, name: all[id] }] : [])), [ids, all]);
}
