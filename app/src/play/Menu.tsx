/** 顶上的两个：「字」（字给到哪）、「⋯」（这一段的几样，最多 6 行，不滚动，里面不再有「⋯」）。连着放自己会从头再来，只剩定时停 */
import { useEffect, useRef, type ReactNode } from 'react';
import { AlarmClock, Bookmark, Hourglass, ListMusic, NotebookText, Repeat, type LucideIcon } from 'lucide-react';
import { play } from '../copy';
import { toggleLater } from '../engine';
import { go, layer } from '../router';
import { keep, setPrefs, update, useLearn } from '../store';
import type { Show } from '../types';
import { Seg, Sheet } from '../ui';
import { deck, type DeckView } from './deck';
import { setHow } from './Dock';
import { isMade } from './list';
import { coverAll } from './shown';
import { playOf } from './steps';
import './Menu.css';

const t = play.menu;
/** 只看中文的那一档没有了，以前拨在那儿的当成两样都看 */
export const showNow = (s: Show) => (s === 'cn' ? 'zh' : s);
const SHOWS = ['none', 'ja', 'zh'] as const;
const setShow = (show: Show) => { coverAll(); setPrefs({ show }); };
export const nextShow = (s: Show) => setShow(SHOWS[(SHOWS.indexOf(showNow(s)) + 1) % 3]);

export const Switch = ({ on, name, icon: Icon, onClick }: { on: boolean; name: string; icon?: LucideIcon; onClick(): void }) => (
  <button type="button" className="li pm-row" role="switch" aria-checked={on} onClick={onClick}>{Icon ? <Icon size={22} aria-hidden="true" /> : null}<b className="grow">{name}</b><i className="pm-sw" aria-hidden="true" /></button>
);
/** 顶上「显示文字」那个键：描边的一个「字」，跟旁边的线条图标一样粗。露着：整块绿的；都盖着：平常的底，字淡一点、红的划一道，划了还认得出是「字」。样子在 pages/Play.css */
export const TextMark = ({ on, size = 26 }: { on: boolean; size?: number }) => (
  <svg className="lucide" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2.5v2.6M4 9V6.6a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 6.6V9M8 10h8l-4 3.6v6a1.8 1.8 0 0 1-1.8 1.8H8.6M3.5 15.4h17" />{on ? null : <path className="off" d="m3 3 18 18" />}
  </svg>
);
/** 贴着按钮掉下来的小面板：拨的时候看得见对话跟着变。按返回、点外面、按 Esc 都关 */
export function TextPanel({ onClose }: { onClose(): void }) {
  const { prefs } = useLearn(), box = useRef<HTMLDivElement>(null), shut = useRef(onClose); shut.current = onClose;
  const off = useRef<(() => void) | null>(null), here = useRef(true);
  useEffect(() => {
    here.current = true; off.current ??= layer(() => { off.current = null; shut.current(); }); box.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); shut.current(); } }; addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); here.current = false; queueMicrotask(() => { if (!here.current) { off.current?.(); off.current = null; } }); };
  }, []);
  return (
    <div className="pm-out" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="box pm-text" role="dialog" aria-label={play.text.name} tabIndex={-1} ref={box}>
        <Seg label={play.text.name} value={showNow(prefs.show)} options={SHOWS.map((s) => ({ v: s, name: play.text[s] }))} onPick={setShow} />
        {/* 只有开关本身能点：想点外面关掉的人，碰到这一行不会把读音弄没 */}
        <div className="li pm-row pm-kana"><b className="grow">{play.text.kana}</b><button type="button" role="switch" aria-checked={prefs.kana} aria-label={play.text.kana} onClick={() => setPrefs({ kana: !prefs.kana })}><i className="pm-sw" aria-hidden="true" /></button></div>
      </div>
    </div>
  );
}

const MINUTES = [15, 30, 60];
const Row = ({ icon: Icon, name, onClick, on }: { icon: LucideIcon; name: ReactNode; onClick(): void; on?: boolean }) => <button type="button" className="li pm-row" aria-pressed={on} onClick={onClick}><Icon size={22} fill={on ? 'currentColor' : 'none'} aria-hidden="true" /><b className="grow">{name}</b></button>;

export function MoreMenu({ v, title, onList, onClose }: { v: DeckView; title: string; onList(): void; onClose(): void }) {
  const learn = useLearn(), how = playOf(learn.prefs.way), id = v.clip?.id ?? '', made = isMade(id), kept = !!learn.clips[id]?.later;
  // 定的是几点停，不记选的是几分钟：离哪一个最近、又没超过，就亮哪一个
  const left = typeof v.timer === 'number' ? (v.timer - Date.now()) / 60_000 : 0, at = v.timer === null ? 0 : v.timer === 'clip' ? 1 : MINUTES.find((m) => left <= m) ?? 60;
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="pm">
        {made ? null : <Row icon={ListMusic} name={t.list} onClick={onList} />}
        {made ? null : <><Switch icon={Repeat} on={how.loop} name={t.loop} onClick={() => setHow({ loop: !how.loop })} />
        <Switch icon={Hourglass} on={how.stop} name={t.stop} onClick={() => setHow(how.stop ? { stop: false } : { mode: 'listen', stop: true })} /></>}
        <div className="li pm-row pm-timer"><AlarmClock size={22} aria-hidden="true" /><b className="grow">{t.timer}</b>
          <Seg label={t.timer} value={at} options={[{ v: 0, name: play.timers.off }, ...MINUTES.map((m) => ({ v: m, name: play.timers.min(m) })), { v: 1, name: play.timers.clip }]} onPick={(m) => deck.setTimer(!m ? null : m === 1 ? 'clip' : Date.now() + m * 60_000)} />
        </div>
        {made ? null : <><Row icon={NotebookText} name={t.tell} onClick={() => go(`/tell/${id}`)} />
          <Row icon={Bookmark} on={kept} name={kept ? t.kept : t.keep} onClick={() => { update((l) => toggleLater(l, id, Date.now())); keep(); }} /></>}
      </div>
    </Sheet>
  );
}
