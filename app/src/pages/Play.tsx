/**
 * 播放页：听、跟读、接话、看原文，都在这一页。
 * 顶上：在放哪张列表。再一条：字给到哪。中间：场合和对话，自己滚。底下：声音（play/Dock.tsx），不动。
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, ChevronDown, RotateCcw, Undo2 } from 'lucide-react';
import { unitOf } from '../content';
import { common, place, play, title } from '../copy';
import { headOf, isLong, laterClips, listOf, sceneNoOf, toggleLater } from '../engine';
import { deck, nowId, useDeck } from '../play/deck';
import Dock, { pickWay, turnLoop, WAY_KEYS } from '../play/Dock';
import { Seg, stepSpeed } from '../play/FineSheet';
import Lines from '../play/Lines';
import ListSheet from '../play/ListSheet';
import { beforeOf, headingOf, severalPlaces } from '../play/now';
import { useIntents } from '../play/useIntents';
import { isMade } from '../play/virtual';
import { back, go, replace } from '../router';
import { Clauses, cx, Kbd, useLeave } from '../steps/practice';
import { getLearn, keep, setPrefs, update, useLearn } from '../store';
import type { Clip, Show } from '../types';
import { Btn, Failed, IconBtn, LevelTag, Loading, toast } from '../ui';
import { useKeys } from '../ui/keys';
import { clipArt } from '../world';
import './Play.css';

const SHOWS: Show[] = ['none', 'ja', 'zh', 'cn'];
const leave = () => back('/');
/** 掀开正在放的这一句。掀开是对话那一块管的，这里替他点一下那个按钮 */
const peel = () => { const b = document.querySelector<HTMLButtonElement>('.ln-line.here .ln-peel'); if (!b) return false; b.click(); };

/** /play 放现在这张列表；/play/编号/第几句 是别人发的链接：打开它，再换成 /play */
export default function Play({ id, line }: { id?: string; line?: string }) {
  // 没有这一段：说一声就好，存着的列表不动
  const bad = !!id && !headOf(id);
  useLayoutEffect(() => {
    if (!id || bad) return;
    const n = line !== undefined && /^\d+$/.test(line) ? Number(line) : undefined, ids = listOf(unitOf(id));
    // 正好就是现在这一段、也没说第几句：别打断它
    if (nowId(deck.view) !== id || n !== undefined) deck.open(ids.includes(id) ? { by: 'unit', unit: unitOf(id) } : { by: 'link' }, ids.includes(id) ? ids : [id], Math.max(0, ids.indexOf(id)), { line: n, play: navigator.userActivation?.isActive ?? false });
    replace('/play');
  }, [id, line, bad]);
  const v = useDeck();
  return bad ? <Nothing text={common.noClip} /> : id ? null : v.ids.length ? <Playing /> : <Nothing />;
}

/** 直接打开、又从没放过；或者地址里那一段没有 */
const Nothing = ({ text = play.empty.title }: { text?: string }) => (
  <div className="task pl">
    <header className="pl-top"><div><IconBtn label={play.back} onClick={leave}><ArrowLeft /></IconBtn></div></header>
    <main className="pl-lost"><h1 className="h2">{text}</h1><Btn kind="primary" onClick={() => replace('/')}>{play.empty.home}</Btn></main>
  </div>
);

function Playing() {
  const v = useDeck(), learn = useLearn(), { prefs } = learn, id = nowId(v)!, made = isMade(id), intents = useIntents(id);
  const [list, setList] = useState(false), flash = useFlash(), { say } = flash;
  const { name, at } = headingOf(v, v.clip, intents), later = !!learn.clips[id]?.later, sure = !!learn.clips[id]?.sure;
  // 去别的页面，插进来的这一段就到此为止；去「讲一遍」「接着聊」不算，还要回来
  useLeave(() => { if (!/^#\/(play|tell|talk)\b/.test(location.hash)) deck.leave(); });
  const [gone, setGone] = useState<{ id: string; i: number } | null>(null);
  useEffect(() => { if (!gone) return; const t = setTimeout(() => setGone(null), 8000); return () => clearTimeout(t); }, [gone]);
  const known = () => { if (sure) { deck.unsure(id, v.at); return; } setGone(deck.sure()); };

  // 放不出来、自己跳过去了：说一声
  const skipped = useRef(v.skipped);
  useEffect(() => { if (v.skipped && v.skipped !== skipped.current) say({ line: play.now.skipLine, clip: play.now.skipClip, stored: play.now.stored }[v.skipped.what], 4000); skipped.current = v.skipped; }, [v.skipped, say]);
  // 标签页上只写地方，标题常常就是答案。等一下再写：换页面时 App 也写一次，它在后面
  useEffect(() => { const t = setTimeout(() => { document.title = name ? title.page(name) : title.home; }); return () => clearTimeout(t); }, [name]);

  const setLater = () => {
    const first = !later && !laterClips(getLearn()).length;
    update((l) => toggleLater(l, id, Date.now())); if (first) { toast(play.laterFirst); keep(); }
  };
  const setShow = (show: Show) => setPrefs({ show });
  const nextShow = () => setShow(SHOWS[(SHOWS.indexOf(prefs.show) + 1) % SHOWS.length]), loop = () => { turnLoop(v); };
  const ways = Object.fromEntries(WAY_KEYS.map((k, i) => [String(i + 1), () => pickWay(k)]));
  useKeys({ ' ': deck.toggle, ArrowLeft: deck.back, ArrowRight: deck.forward, ArrowDown: peel, '[': () => stepSpeed(-1), ']': () => stepSpeed(1), '/': () => go('/find'), Enter: v.ids.length > 1 && deck.next, Escape: leave, s: nextShow, S: nextShow, l: loop, L: loop, ...ways });

  return (
    // 用鼠标、手指点过的，焦点不留在上面：空格一直是放和停。用 capture：里面有的按钮不往外传点击
    <div className="task pl" onClickCapture={(e) => { if (e.detail && !document.querySelector('[role=dialog]')) { const b = document.activeElement; if (b instanceof HTMLElement && b.matches('button,a,[role=button]')) b.blur(); } }}>
      <header className="pl-top"><div>
        <IconBtn label={play.back} onClick={leave}><ArrowLeft /></IconBtn>
        <h1><button type="button" aria-haspopup="dialog" aria-label={play.head.open(name, at)} title={common.names.list} onClick={() => setList(true)}><strong>{name}<ChevronDown size={18} aria-hidden="true" /></strong><small>{at}</small></button></h1>
        {made ? <span /> : <button type="button" className="pl-sure" aria-pressed={sure} disabled={!v.clip} onClick={known}><span>{play.sure.name}</span></button>}
        {made ? <span /> : <IconBtn className={cx('pl-later', later && 'on')} label={play.later} aria-pressed={later} onClick={setLater}><Bookmark size={23} fill={later ? 'currentColor' : 'none'} /></IconBtn>}
      </div></header>
      <div className="pl-show"><div>
        <span aria-hidden="true">{play.show.label}<Kbd>S</Kbd></span>
        <Seg label={play.show.label} on={prefs.show} items={SHOWS.map((s) => ({ key: s, name: play.show[s] }))} onPick={setShow} />
      </div></div>
      {v.before && (!v.before.trial || deck.failing()) ? <button type="button" className="pl-before" onClick={() => deck.goBack()}><Undo2 size={18} aria-hidden="true" />{beforeOf(v.before)}</button> : null}
      <main className="pl-body"><div>
        {v.clip ? <><Stage key={v.clip.id} clip={v.clip} sign={severalPlaces(v) ? place.signs[sceneNoOf(id)] : undefined} resumed={v.resumed} /><Lines key={`${v.clip.id}/${v.visit}`} clip={v.clip} /></>
          : v.lost === 'failed' ? <Failed retry={deck.reload} text={navigator.onLine ? undefined : common.offline.clip} />
          : v.lost ? <div className="pl-lost"><p>{made ? play.now.noVoice : common.noClip}</p>{v.ids.length > 1 ? <Btn onClick={deck.next}>{play.nextClip}</Btn> : <Btn onClick={() => replace('/')}>{play.empty.home}</Btn>}</div>
          : <div className="pl-wait"><Loading text={v.offline && !v.weak ? play.now.offline : undefined} /></div>}
      </div></main>
      <div className="pl-over">
        {v.resumed !== null && v.clip && v.line <= v.resumed + 1 ? <button type="button" onClick={deck.restart}><RotateCcw size={16} aria-hidden="true" />{play.restart}</button> : null}
        {gone ? <p role="status"><span>{play.sure.done}</span><button type="button" onClick={() => { deck.unsure(gone.id, gone.i); setGone(null); }}>{play.sure.undo}</button></p> : null}
      </div>
      <Dock v={v} flash={flash} />
      {list ? <ListSheet v={v} intents={intents} onClose={() => setList(false)} /> : null}
    </div>
  );
}

/** 在哪儿、什么场合。放之前就看得见；标题不在这里写，它常常就是答案 */
function Stage({ clip, sign, resumed }: { clip: Clip; sign?: string; /** 从第几句接着放的 */ resumed: number | null }) {
  const art = isMade(clip.id) ? null : clipArt(clip), [bad, setBad] = useState(false);
  if (!clip.scene) return null;
  return (
    <section className={cx('pl-stage', art && !bad && 'pic')}>
      {art && !bad ? <div className="art"><img src={art} alt="" onError={() => setBad(true)} /></div> : null}
      <div>
        <p className="pl-meta">{sign ? <b>{sign}</b> : null}{isLong(clip.id) ? <span>{common.levels.long.name}</span> : <LevelTag lv={headOf(clip.id)?.lv ?? clip.lv} />}</p>
        <p className="pl-scene"><Clauses seg={clip.seg ?? clip.scene} /></p>
        {resumed !== null ? <p className="pl-from">{play.resumed(resumed + 1)}<button type="button" onClick={deck.restart}>{play.restart}</button></p> : null}
      </div>
    </section>
  );
}

/** 在大按钮上面那一行里说一声，过一会儿自己没有 */
function useFlash() {
  const [text, set] = useState(''), timer = useRef(0);
  const say = useCallback((s: string, ms = 2200) => { set(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => set(''), ms); }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { text, say };
}
