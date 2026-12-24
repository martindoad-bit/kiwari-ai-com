/** 听一段。/listen 按选好的场景和难度，一段接一段给；/play/编号 是从场景、搜索、学习本点进来的，照那个列表往下走。同一个页面 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, } from 'react';
import { Bookmark, ChevronDown, FileText, LoaderCircle, MessageCircle, Pause, Play as PlayIcon, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { BLOCKED, preload, useClipPlayer, type ClipPlayer } from '../audio';
import { getClip, getHas, getUnit, SCENES, UNITS, unitOf } from '../content';
import { common, listen } from '../copy';
import { fitWant, headOf, hear, isLong, laterClips, listenMore, metIn, nextClip, pass, poolOf, setRange, study, toggleLater, unitsIn, type Has } from '../engine';
import { advance, around, current, finish, sceneNoOf } from '../queue';
import { back, go, lineIn, replace, usePath } from '../router';
import { Bars, Broken, Clauses, cx, Kbd, Main, SpeedBtn, Wave, Where } from '../steps/practice';
import { flush, getLearn, heardCount, keep, update, useLearn } from '../store';
import Script from '../study/Script';
import { placeOf } from '../title';
import type { Clip, Learn, Line, Range, Want } from '../types';
import { Btn, Cover, Failed, IconBtn, Loading, Task, toast, who } from '../ui';
import { useKeys } from '../ui/keys';
import { useClip, useHas } from '../useContent';
import { Empty } from './ca-kit';
import { PlaceSheet, placeName } from './RangeSheet';
import './Listen.css';

/* ---------- 提前读好 ---------- */
const ready = new Map<string, Clip>();
/** 先把一段的内容和录音读好：点「下一段」当场就换、当场出声，中间不闪「加载中」 */
export async function warm(id: string) {
  const clip = ready.get(id) ?? await getClip(id).catch(() => null);
  if (clip) { ready.set(id, clip); preload([clip.track.path]); }
}

/* ---------- 离开再回来 ----------
   这一条返回记录上记着放的是哪一段、放完过没有：听完去「复述」，再按返回，还是这一段、还是听完的样子，不是下一段 */
interface Mark { clip?: string; again?: boolean; told?: boolean; layer?: true }
const here = (): Mark => (history.state && typeof history.state === 'object' ? history.state : {}) as Mark;
const jot = (m: Mark) => { if (!here().layer) history.replaceState({ ...here(), ...m }, ''); };
/** 哪几段开着原文。存起来：手机切走再回来，页面常常是重新打开的 */
const TEXT = 'kiwari.text';
const texts = (): string[] => { try { return (sessionStorage.getItem(TEXT) ?? '').split(' '); } catch { return []; } };
const setText = (id: string, on: boolean) => { try { sessionStorage.setItem(TEXT, [...texts().filter((x) => x !== id), ...(on ? [id] : [])].slice(-20).join(' ')); } catch { /* 存不了，回来时就是收着的 */ } };

export default function Listen({ id }: { id?: string }) {
  const line = lineIn(usePath());
  return id ? <Picked key={line} id={id} from={line} /> : <Flow />;
}

/** 从列表里点进来的 */
function Picked({ id, from }: { id: string; from?: number }) {
  const next = useMemo(() => { const { ids, at } = around(id); return at >= 0 ? ids[at + 1] : undefined; }, [id]);
  const up = UNITS[unitOf(id)] ? `/unit/${unitOf(id)}` : headOf(id) ? `/scene/${sceneNoOf(id)}` : '/scenes';
  return <One id={id} from={from} next={next ? () => replace(`/play/${next}`) : undefined} peek={() => [next]} leave={() => back(up)} />;
}

/* ---------- 按场景和难度给 ---------- */
interface Now { id: string; /** 这里都听过了，这是再听一遍 */ again: boolean; turn: number; /** 停在三个去处那一屏。all 刚好都听过了；only 只有这一段，没有别的 */ stop?: 'all' | 'only' }
/** 打开 App 以后放过的，旧的在前。都听过以后一直点「下一段」，不在两段之间来回 */
let gone: string[] = [];
const notNow = (r: Range, id: string) => { const pool = poolOf(fitWant(r)), xs = [...gone.filter((x) => x !== id && pool.some((c) => c.id === x)), id]; return xs.slice(-Math.max(1, pool.length - 1)); };
function begin(r: Range, has?: Has) {
  const l = getLearn(), x = current(l, r, Date.now(), has);
  // 在别处（泛听、场景里）已经听过它了，给新的
  if (!x || x.again || !l.clips[x.id]?.heard) return x;
  finish(x.id);
  return current(l, r, Date.now(), has);
}

function Flow() {
  const range = useLearn().range, has = useHas();
  const [now, set] = useState<Now | null>(() => {
    const l = getLearn(), m = here(); if (!l.range) return null;
    if (m.clip && poolOf(fitWant(l.range)).some((c) => c.id === m.clip)) return { id: m.clip, again: !!m.again, turn: 0 };
    if (l.book.some((n) => !n.known)) return null;
    const x = begin(l.range); return x && { ...x, turn: 0 };
  });
  useEffect(() => {
    if (now) return;
    if (!range || !poolOf(fitWant(range)).length) { replace('/'); return; }
    // 学习本里有东西：先查哪几段里有，第一段就能给到。首页已经读过，多半不用等；读得慢就不管它
    let on = true;
    void Promise.race([getHas().catch(() => undefined), new Promise<undefined>((r) => { setTimeout(r, 400); })]).then((h) => { const x = on && begin(range, h); if (x) set({ ...x, turn: 0 }); });
    return () => { on = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 这个范围的文字一个接一个先读好：一直点「下一段」，或者进了隧道，画面都不断
  useEffect(() => {
    let on = true;
    void (async () => { for (const u of range ? unitsIn(range) : []) { if (!on) return; await getUnit(u).then((x) => x.clips.forEach((c) => ready.set(c.id, c)), () => {}); } })();
    return () => { on = false; };
  }, [range]);
  if (!range || !now) return <Task title={range ? placeName(range) : ''} onClose={() => back('/')} closeIcon="back">{null}</Task>;

  const next = () => {
    const l = getLearn(), not = notNow(range, now.id), x = advance(l, range, Date.now(), not, has);
    gone = [...gone.filter((g) => g !== now.id), now.id].slice(-200);
    if (!x) return;
    const done = x.again;
    set({ ...x, turn: now.turn + 1, stop: done && (!now.again || x.id === now.id) ? 'all' : x.id === now.id ? 'only' : undefined });
  };
  if (now.stop) return <Stop range={range} why={now.stop} again={() => set({ ...now, again: true, stop: undefined })} change={(r) => { update((l) => setRange(l, r)); const x = begin(r, has); if (x) set({ ...x, turn: now.turn + 1 }); }} />;
  /** 听完了去哪、没听完去哪，两种都先读好 */
  const peek = () => { const l = getLearn(), t = Date.now(), not = notNow(range, now.id); return [hear(l, now.id, 0, t, has), pass(l, now.id, t)].map((x: Learn) => nextClip(x, range, t, not, has)?.id); };
  return <One key={now.turn} id={now.id} fresh={now.turn > 0} again={now.again} next={next} peek={peek} leave={() => back('/')} />;
}

/** 这里都听过一遍了：说一声，给三个去处 */
function Stop({ range, why, again, change }: { range: Range; why: 'all' | 'only'; again(): void; change(r: Range): void }) {
  const [sheet, setSheet] = useState(false), fit = fitWant(range), t = listen.allHeard;
  const harder = fit.want === 'long' ? undefined : ([2, 3, 4] as Want[]).find((w) => w > fit.want && poolOf({ ...range, want: w }).length);
  // 一直点「下一段」点到这里的，这一下不算
  const [at] = useState(() => performance.now()), late = (f: () => void) => () => { if (performance.now() - at > 400) f(); };
  return (
    <Task title={placeName(range)} onClose={() => back('/')} closeIcon="back" foot={<Main at="stop" className="wide" onClick={late(again)}>{t.again}</Main>}>
      <div className="ls-stop" role="status">
        <h1 className="h2">{why === 'all' ? t.title(placeName(range), common.levels[fit.want].name) : listen.last}</h1>
        {harder ? <Btn wide onClick={() => change({ ...range, want: harder })}>{t.harder(common.levels[harder].name)}</Btn> : null}
        <Btn wide onClick={() => setSheet(true)}>{t.place}</Btn>
      </div>
      {sheet ? <PlaceSheet now={range} onPick={(p) => { setSheet(false); change({ ...p, want: range.want }); }} onClose={() => setSheet(false)} /> : null}
    </Task>
  );
}

/* ---------- 一段 ---------- */
interface OneProps {
  id: string;
  /** 从搜索、学习本点了哪一句进来的：原文开着，从这句放 */
  from?: number;
  /** 点「下一段」过来的，一定自动放 */
  fresh?: boolean;
  again?: boolean;
  /** 没有就是列表到头了 */
  next?: () => void;
  leave: () => void;
  /** 接下来可能放哪几段，先读好 */
  peek: () => (string | undefined)[];
}
function One(o: OneProps) {
  const { id, fresh, again, next, leave } = o;
  const got = useClip(ready.has(id) ? null : id), clip = ready.get(id) ?? got.clip;
  if (got.clip) ready.set(id, got.clip);
  // 点进来的自动放；按返回回来的、刷新的不突然出声
  const [was] = useState(() => (!fresh && here().clip === id ? here() : null)), [told, setTold] = useState(!!was?.told);
  const [auto] = useState(() => !was && navigator.userActivation?.hasBeenActive !== false);
  useEffect(() => {
    // 弹层刚关、它垫的那一条还没退掉时，等退了再记
    const path = location.hash, f = () => { if (location.hash === path) jot({ clip: id, again, told }); };
    f(); addEventListener('popstate', f); return () => removeEventListener('popstate', f);
  }, [id, again, told]);
  if (clip) return <Play {...o} clip={clip} auto={auto} told={told} setTold={setTold} />;
  const go1 = next && !got.missing ? <Btn className="ls-wait" kind={got.failed ? 'secondary' : 'primary'} wide onClick={next}>{listen.next}</Btn> : undefined;
  return (
    <Task title={placeOf(id) ?? ''} onClose={leave} closeIcon="back" foot={go1}>
      {got.missing ? <Empty to="/scenes" label={common.toScenes} onGo={() => replace('/scenes')}>{common.noClip}</Empty> : got.failed ? <Failed retry={got.retry} /> : <div className="ls-wait"><Loading /></div>}
    </Task>
  );
}

/** 真放了这么多，才算听过一遍 */
const ENOUGH = 0.6;
/** 记这一段听了没有。手机随时会把页面关掉，所以够了马上记，后面放的秒数离开时补上；重听完一遍再记一次 */
function useTally(clip: Clip, player: { current: ClipPlayer | null }, has: Has) {
  const s = useRef({ /** 已经记进去的秒数 */ paid: 0, /** 这一遍从第几秒数起 */ from: 0, heard: false }), sec = headOf(clip.id)?.sec ?? (clip.track.starts.at(-1) ?? 0) + 3;
  const check = () => {
    const n = player.current?.played() ?? 0, t = s.current, at = Date.now();
    if (n - t.from < sec * ENOUGH || (t.heard && !player.current?.ended)) return;
    const secs = n - t.paid;
    s.current = { paid: n, from: n, heard: true };
    update((l) => hear(l, clip.id, secs, at, has)); finish(clip.id);
    if (heardCount() >= 3) keep();
  };
  const settle = (skip?: boolean) => {
    check();
    const n = player.current?.played() ?? 0, secs = n - s.current.paid, at = Date.now();
    if (secs >= 1) { s.current.paid = n; update((l) => listenMore(l, secs, at)); }
    if (skip && !s.current.heard) update((l) => pass(l, clip.id, at));
  };
  return { check, settle };
}

function Play({ clip, from, auto, told, setTold, next, leave, peek }: OneProps & { clip: Clip; auto: boolean; /** 放完过一遍：标题常常就是答案，这时候才写 */ told: boolean; setTold(on: boolean): void }) {
  const learn = useLearn(), has = useHas(), { prefs } = learn, { lines } = clip, state = learn.clips[clip.id];
  const player = useRef<ClipPlayer | null>(null), { check, settle } = useTally(clip, player, has);
  const live = useRef({ check, settle, peek }); live.current = { check, settle, peek };
  // 写在 useClipPlayer 前面：离开时它先清掉播放器，就不知道放了几秒了
  useLayoutEffect(() => () => live.current.settle(), []);
  const p = useClipPlayer(clip, { speed: prefs.speed, noise: prefs.noise }); player.current = p;

  const [open, setOpen] = useState(() => from !== undefined || texts().includes(clip.id));
  const [furthest, setFurthest] = useState(0);
  const startedAt = useRef(0);
  const start = from !== undefined && lines[from] ? from : 0;

  useEffect(() => { if (auto) { startedAt.current = performance.now(); player.current?.playFrom(start); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { check(); if (p.ended) setTold(true); if (p.touched) setFurthest((f) => Math.max(f, p.ended ? lines.length : p.line)); }, [p.line, p.playing, p.ended]); // eslint-disable-line react-hooks/exhaustive-deps
  // 这一段放起来了再去读后面的，别跟它抢网
  const sounding = p.playing && !p.loading;
  useEffect(() => { if (sounding || p.error) for (const id of live.current.peek()) if (id && id !== clip.id) void warm(id); }, [sounding, !!p.error]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setText(clip.id, open); if (open) update((l) => study(l, clip.id, Date.now())); }, [open, clip.id]);
  useEffect(() => {
    // 切到别的 App、关掉页面：可能不会再回来，先记下
    const save = () => { live.current.settle(); flush(); }, hide = () => { if (document.visibilityState === 'hidden') save(); };
    addEventListener('pagehide', save); document.addEventListener('visibilitychange', hide);
    return () => { removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', hide); };
  }, []);

  /** 浏览器没让自己放，或者是刷新、返回来的：等人点一下 */
  const waiting = !open && (p.error === BLOCKED || (!auto && !told && !p.touched));
  const press = () => {
    // 刚自己放起来就点下来的，是想点播放，不当成暂停
    if (p.playing && performance.now() - startedAt.current < 400) return;
    if (p.touched) p.toggle(); else p.playFrom(start);
  };
  /** 放不出来才走的，不算跳过 */
  const forward = () => { settle(!p.error); setText(clip.id, false); p.pause(); next?.(); };
  const later = () => { const first = !state?.later && !laterClips(getLearn()).length; update((l) => toggleLater(l, clip.id, Date.now())); if (first) { toast(listen.laterFirst); keep(); } };
  const toggle = () => setOpen(!open);
  const last = p.line >= lines.length - 1;
  useKeys({ ' ': press, ArrowLeft: p.touched && p.back, ArrowRight: !last && p.forward, s: toggle, S: toggle, Enter: waiting && press });

  /** 在哪儿的一张画。没有合适的就不放，放错地方的比没有更糟（打车那几段不能配车站） */
  const art = isLong(clip.id) ? SCENES.find((s) => s.no === sceneNoOf(clip.id))?.art : UNITS[unitOf(clip.id)]?.art, pic = art && !art.startsWith('i:') ? art : null;
  /** 长对话换了地方：现在在哪 */
  const gap = p.touched && !p.ended ? clip.parts?.filter((x) => x.from <= p.line).at(-1)?.gap : undefined;
  const met = useMemo(() => (told ? metIn(learn, clip.id, has).map((n) => n.ja) : []), [told, has, learn.book, clip.id]); // eslint-disable-line react-hooks/exhaustive-deps
  /** 开着原文时不出这一块：会把原文往下推，正在放的那一句底下已经写了 */
  const broken = p.error && !waiting && !open ? <Broken text={p.error} retry={() => p.playFrom(p.touched ? p.line : start)} /> : null;
  const label = p.playing ? common.pause : p.ended ? common.replay : common.play, Icon = p.loading ? LoaderCircle : p.playing ? Pause : p.ended ? RotateCcw : PlayIcon;

  const foot = (
    <div className="ls-dock">
      <Strip lines={lines} now={p.touched && !p.ended ? p.line : p.touched ? null : from ?? null} played={furthest} onPick={p.playFrom} />
      <div className="ls-keys">
        <button type="button" className="ls-key" disabled={!p.touched} onClick={p.back}><SkipBack size={24} fill="currentColor" /><span>{common.prevLine}</span><Kbd>←</Kbd></button>
        <span className="ls-play"><button type="button" data-main className={cx('ls-big', p.playing && 'on', waiting && 'first')} aria-label={label} onClick={press}><Icon className={p.loading ? 'spin' : undefined} fill={p.loading || (p.ended && !p.playing) ? 'none' : 'currentColor'} /></button><Kbd>{common.spaceKey}</Kbd></span>
        <button type="button" className="ls-key" disabled={last || p.ended} onClick={p.forward}><SkipForward size={24} fill="currentColor" /><span>{common.nextLine}</span><Kbd>→</Kbd></button>
      </div>
      <div className="pair">
        <Btn aria-expanded={open} onClick={toggle}>{open ? <ChevronDown size={20} /> : <FileText size={20} />}{open ? listen.hideText : listen.showText}<Kbd>S</Kbd></Btn>
        <Main at={clip.id} kind={waiting ? 'soft' : 'primary'} onClick={next ? forward : leave}>{next ? listen.next : common.back}</Main>
      </div>
    </div>
  );
  const right = (
    <div className="ls-right">
      <SpeedBtn speed={prefs.speed} />
      <IconBtn className={cx('ls-later', !!state?.later && 'on')} label={listen.later} aria-pressed={!!state?.later} onClick={later}><Bookmark size={22} fill={state?.later ? 'currentColor' : 'none'} /></IconBtn>
    </div>
  );
  return (
    <Task title={placeOf(clip.id) ?? ''} sub={open ? clip.title : common.levels[isLong(clip.id) ? 'long' : clip.lv].name} onClose={leave} closeIcon="back" right={right} foot={foot}>
      {open ? (
        <>
          <Where clip={clip} small />
          <Script clip={clip} player={p} from={from} />
        </>
      ) : (
        <>
          {broken}
          <section className="card ls-stage" aria-label={listen.aria.player}>
            {pic ? <Cover art={pic} className="ls-pic" /> : null}
            <div className="ls-where"><p className={cx('ls-scene', clip.scene.length > 44 && 'long')}><Clauses seg={clip.seg ?? clip.scene} /></p><div aria-live="polite">{gap ? <p className="ls-gap" key={gap}>{gap}</p> : null}</div></div>
            <div className="ls-now" aria-live="polite">
              {told ? <>
                <h1 className="h2">{clip.title}</h1>
                {met.length ? <p>{listen.met(met)}</p> : !next ? <p>{listen.last}</p> : null}
                <Btn kind="text" onClick={() => go(`/play/${clip.id}/say`)}><MessageCircle size={18} />{listen.retell}</Btn>
              </> : waiting ? <p className="tap">{listen.tapToPlay}</p> : p.loading ? <p>{listen.loading}</p> : p.touched && !p.error ? <p aria-hidden="true" className="who"><Wave on={p.playing} />{who(lines[p.line])}</p> : null}
            </div>
          </section>
        </>
      )}
    </Task>
  );
}

/** 句子条：对方的在上面，你的在下面。整条能按住拖：长对话一格只有几像素，按下去先看到是第几句，松手才放 */
function Strip({ lines, now, played, onPick }: { lines: Line[]; now: number | null; played: number; onPick(i: number): void }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState<{ i: number; x: number } | null>(null), n = lines.length;
  const find = (e: PointerEvent) => {
    const bars = [...box.current!.querySelectorAll('.pr-bars>*')].map((b) => b.getBoundingClientRect()), hit = bars.findIndex((b) => e.clientX < b.right + 1), i = hit < 0 ? n - 1 : hit;
    setAt({ i, x: (bars[i].left + bars[i].right) / 2 - box.current!.getBoundingClientRect().left });
  };
  const tip = at && `${common.lineNo(at.i + 1)} · ${who(lines[at.i])}`;
  return (
    <div className={cx('ls-strip', n > 16 && 'many')} ref={box} role="slider" tabIndex={0} aria-label={listen.aria.lines} aria-valuemin={1} aria-valuemax={n} aria-valuenow={(now ?? 0) + 1} aria-valuetext={common.lineOf((now ?? 0) + 1, n)}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); find(e); }} onPointerMove={(e) => { if (at) find(e); }} onPointerUp={() => { if (at) { setAt(null); onPick(at.i); } }} onPointerCancel={() => setAt(null)}>
      {at ? <span className="ls-tip" style={{ left: `clamp(56px, ${at.x}px, 100% - 56px)` }}>{tip}</span> : null}
      <Bars lines={lines} now={at?.i ?? now} played={played} />
    </div>
  );
}
