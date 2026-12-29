/** 播放页：顶上眼睛（显示文字）和「⋯」；中间一张画、场合、对话，自己滚；底下是声音（play/Dock.tsx），不动 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlarmClock, ChevronLeft, Ellipsis, Eye, EyeOff } from 'lucide-react';
import { common, play, title } from '../copy';
import { headOf } from '../engine';
import { gradeOf } from '../grade';
import { deck, nowId, useDeck } from '../play/deck';
import { AfterCard, Recap, RecapDock, ToDetail, useAfter, useDetail } from '../play/After';
import { DialFell, DialKey, DialMoved, DialPanel, useDial, type Dialing } from '../play/Dial';
import Dock, { setHow, setMode } from '../play/Dock';
import Lines from '../play/Lines';
import { homeOf, isMade, queueOf } from '../play/list';
import ListSheet from '../play/ListSheet';
import { useTurn } from '../play/Turn';
import { MoreMenu, nextShow, showNow, TextPanel } from '../play/Menu';
import { MODES, playOf } from '../play/steps';
import { mustPick, UNKNOWN } from './PlayTurn';
import { whereOf } from '../play/title';
import { back, layer, replace, up } from '../router';
import { Clauses, useLeave } from '../steps/practice';
import { getLearn, useLearn } from '../store';
import { useSpend } from '../time';
import type { Clip } from '../types';
import { Btn, Failed, IconBtn, Loading, Pix } from '../ui';
import { useKeys } from '../ui/keys';
import { clipArt } from '../world';
import { FOCUS } from '../world/art';
import { spotOf } from '../world/things';
import './Play.css';

const leave = () => back('/');

/** /play 放现在这一处；/play/编号/第几句 是别人发的链接、刷新过的：打开它，再换成 /play */
export default function Play({ id, line }: { id?: string; line?: string }) {
  // 没有这一段：说一声就好，正在放的不动
  const bad = !!id && !headOf(id);
  useLayoutEffect(() => {
    if (!id || bad) return;
    const n = line !== undefined && /^\d+$/.test(line) ? Number(line) : undefined, unit = homeOf(id), src = { by: 'unit', unit, level: gradeOf(id) } as const, ids = queueOf(src);
    // 正好就是现在这一段、也没说第几句：别打断它
    if (nowId(deck.view) !== id || n !== undefined) deck.open(src, ids, ids.indexOf(id), { line: n, play: navigator.userActivation?.isActive ?? false });
    replace('/play');
  }, [id, line, bad]);
  const v = useDeck();
  return bad ? <Nothing text={common.noClip} /> : id ? null : v.ids.length ? <Playing /> : <Nothing />;
}

/** 直接打开、又从没放过；或者地址里那一段没有 */
const Nothing = ({ text = play.nothing }: { text?: string }) => (
  <div className="task pl">
    <header className="pl-top"><IconBtn up label={common.back} onClick={leave}><ChevronLeft size={24} /></IconBtn></header>
    <main className="pl-lost"><p>{text}</p><Btn kind="primary" onClick={() => replace('/')}>{common.toHome}</Btn></main>
  </div>
);

function Playing() {
  const v = useDeck(), id = nowId(v)!, name = whereOf(v), note = useSkipped(v.skipped), { show, way } = useLearn().prefs, d = useDial(v), a = useAfter(v), { quiz } = a, turning = useTurn(v), detail = useDetail(v), must = mustPick(turning.stage);
  const [pop, setPop] = useState<'text' | 'more' | 'list' | 'dial' | null>(null), shut = () => setPop(null);
  // 跟读、换你说的来回，算开口（裁决 130）；停在段尾、一句都没有「你」的广播、复习的连续播放，还是听
  useSpend(playOf(way).mode !== 'listen' && !v.ended && !isMade(id) && v.clip?.lines.some((l) => l.isMe) ? 'say' : null);
  // 去别的页面，点出去听的那一段就到此为止；去「复述」、听力题不算，还要回来
  useLeave(() => { if (!/^#\/(play|tell|talk|detail)\b/.test(location.hash)) deck.leave(); });
  // 点出去听别的时，按返回（左上角、手机的返回）是回到刚才那里，不是离开这一页
  const aside = !!v.before;
  useEffect(() => (aside ? layer(() => deck.goBack()) : undefined), [aside]);
  // 标签页上只写地方和事，对话的标题常常就是答案。等一下再写：换页面时 App 也写一次，它在后面
  useEffect(() => { const t = setTimeout(() => { document.title = name ? title.page(name) : title.home; }); return () => clearTimeout(t); }, [name]);
  /** 往下走。答满五句的，先停下来看一眼小结 */
  const [then, setThen] = useState<(() => void) | null>(null), next = (go: () => void) => { if (!a.full) { go(); return; } setThen(() => go); a.openRecap(); }, more = () => { a.closeRecap(); then?.(); };
  // 一段放完留着的那几秒、问他一句的时候：碰一下屏幕、滚一下、按个键，就不自己往下接了
  const resting = (v.phase === 'rest' && v.playing) || v.asking !== null, poke = useRef(a.poke); poke.current = a.poke;
  useEffect(() => {
    if (!resting) return; const on = ['pointerdown', 'wheel', 'touchmove', 'keydown'];
    const f = (e: Event) => poke.current(e); for (const e of on) document.addEventListener(e, f, { capture: true, passive: true }); return () => { for (const e of on) document.removeEventListener(e, f, { capture: true }); };
  }, [resting]);
  useKeys(a.recap ? { Enter: more, ArrowRight: more, Escape: leave } : {
    ' ': must ? () => {} : quiz && a.sealed ? deck.replayAsked : deck.toggle, ArrowLeft: deck.back, ArrowRight: a.full ? () => next(deck.next) : deck.forward, ArrowDown: a.lost, Enter: () => next(deck.next), Escape: leave,
    s: () => nextShow(getLearn().prefs.show), l: () => setHow({ loop: !playOf(getLearn().prefs.way).loop }), ...Object.fromEntries(MODES.map((m, i) => [String(i + 1), () => setMode(m)])),
    // 问的时候，数字键是选第几个。揭开以后也不还回去：手慢半拍，不能变成换放法
    // 换你说的时候也是。早按了半拍的，也不能变成换放法
    ...(playOf(getLearn().prefs.way).mode === 'role' && !v.ended ? { 0: () => turning.choose(UNKNOWN), 1: () => turning.choose(0), 2: () => turning.choose(1), 3: () => turning.choose(2) } : {}),
    ...(quiz ? { 0: a.lost, 1: () => a.choose(0), 2: () => a.choose(1), 3: () => a.choose(2) } : {}),
  });
  return (
    // 用鼠标、手指点过的，焦点不留在上面：空格一直是放和停。用 capture：里面有的按钮不往外传点击
    <div className="task pl" onClickCapture={(e) => { if (e.detail && !document.querySelector('[role=dialog]')) { const b = document.activeElement; if (b instanceof HTMLElement && b.matches('button,a,[role=button]')) b.blur(); } }}>
      <header className="pl-top">
        <IconBtn up label={common.back} onClick={leave}><ChevronLeft size={24} /></IconBtn>
        <div className="pl-name"><h1>{name}</h1>{d ? <DialKey d={d} onOpen={() => setPop('dial')} /> : null}</div>
        {isMade(id) ? null : <IconBtn up label={play.text.name} aria-haspopup="dialog" onClick={() => setPop('text')}>{showNow(show) === 'none' ? <EyeOff size={22} /> : <Eye size={22} />}</IconBtn>}
        <IconBtn up label={isMade(id) ? play.menu.timer : play.more} aria-haspopup="dialog" onClick={() => setPop('more')}>{isMade(id) ? <AlarmClock size={22} /> : <Ellipsis size={22} />}</IconBtn>
      </header>
      <main className="pl-body"><div>
        {a.recap ? <Recap a={a} rows={a.recap} /> : v.clip ? <><Stage key={v.clip.id} clip={v.clip} d={d} /><Lines key={`${v.clip.id}/${v.visit}`} clip={v.clip} asked={quiz?.after.line ?? null} sealed={a.sealed} turning={turning} after={quiz ? <AfterCard key={quiz.key} a={a} v={v} /> : null} head={detail ? <ToDetail id={detail} /> : null} /></>
          : v.bad === 'failed' ? <Failed retry={deck.reload} text={navigator.onLine ? undefined : common.offline.clip} />
          : v.bad ? <div className="pl-lost"><p>{common.noClip}</p><Btn onClick={() => replace('/')}>{common.toHome}</Btn></div>
          : <div className="pl-wait"><Loading text={v.offline && !v.weak ? play.now.offline : undefined} /></div>}
      </div></main>
      {a.recap ? <RecapDock onMore={more} onLeave={() => up('/')} /> : <Dock v={v} d={d} note={d?.moved ? <DialMoved m={d.moved} /> : note ? <span>{note}</span> : null} must={must} ask={{ asking: v.asking !== null, choosing: a.choosing, streak: a.streak, wrong: a.wrong, onLost: a.lost, onNext: next }} />}
      {pop === 'text' ? <TextPanel onClose={shut} /> : pop === 'dial' ? d && !d.fixed ? <DialPanel d={d} onClose={shut} /> : null : pop === 'more' ? <MoreMenu v={v} title={name} onList={() => setPop('list')} onClose={shut} /> : pop === 'list' ? <ListSheet onClose={shut} /> : null}
    </div>
  );
}

/** 在哪儿、什么场合。放之前就看得见。没有对得上的画，就放这件事的小图；没网、小图也读不到，就只有字 */
function Stage({ clip, d }: { clip: Clip; d: Dialing | null }) {
  const url = isMade(clip.id) ? null : clipArt(clip), [bad, setBad] = useState(0), art = url && !bad;
  if (!clip.scene) return null;
  return (
    <section className={`box pl-stage${art ? '' : ' plain'}`} onErrorCapture={() => setBad(art ? 1 : 2)}>
      {art ? <img className="art" src={url} alt="" style={{ objectPosition: `50% ${FOCUS[/([\w-]+)\.webp$/.exec(url)?.[1] ?? ''] ?? 50}%` }} /> : bad < 2 ? <Pix name={spotOf(clip.id, homeOf(clip.id))} size={46} /> : null}
      <p><Clauses seg={clip.seg ?? clip.scene} />{d ? <DialFell d={d} /> : null}</p>
    </section>
  );
}

/** 放不出来、自己跳过去了：说一声，过一会儿自己没有 */
function useSkipped(x: { what: 'line' | 'clip' | 'stored' } | null): string {
  const [text, set] = useState(''), was = useRef(x);
  useEffect(() => {
    if (!x || x === was.current) return; was.current = x;
    set({ stored: play.now.stored, line: play.now.skipped, clip: play.now.gone }[x.what]); const t = setTimeout(() => set(''), 4000); return () => clearTimeout(t);
  }, [x]);
  return text;
}
