/** 列表里的一句：点一下放，再出这一句的工具，跟播放页是同一套。点开以后，里面的词也能点。问法、答法、你要说的都用它 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDownToLine, Copy, Eye, EyeOff, Gauge, Keyboard, MessageCircleQuestion, MessageCircleReply, Mic, Scissors, Square, Volume2, type LucideIcon } from 'lucide-react';
import { hush, say, stopAll, useCanSay, usePlaying, useSaying, whyFailed, playOne } from '../audio';
import { slower } from '../audio/timing';
import { common, lines, phrases } from '../copy';
import type { NewNote } from '../notes';
import { KeepIcon, SayRow } from '../pages/ca-kit';
import { deck, useDeck } from '../play/deck';
import Dictate from '../play/line/Dictate';
import Record from '../play/line/Record';
import { Tool } from '../play/line/Tool';
import '../play/Lines.css';
import { useLearn } from '../store';
import type { Phrase, Show } from '../types';
import { toast, Zh } from '../ui';
import type { Home } from './home';
import { useLook } from './Look';
import { cx } from './practice';
import { Text } from './show';
import { useCut } from './useCut';
import './SayLine.css';

const words = phrases.tools, { tools } = lines;
/** 图标在上、名字在下的小按钮。跟一句的工具一个样子 */
export const ToolBtn = ({ icon: Icon, on, badge, children, ...p }: { icon: LucideIcon; on?: boolean; badge?: string; onClick: () => void; disabled?: boolean; children: string }) => (
  <button type="button" className="cmp-btn" aria-pressed={on} {...p}><span className="cmp-ic"><Icon size={20} aria-hidden="true" />{badge ? <i>{badge}</i> : null}</span><span>{children}</span></button>
);

/** 放一句：有录音放录音，没有的手机念。[正在放没有, 点一下, 放不放得了] */
export function useHear(key: string, p: Pick<Phrase, 'ja' | 'kana' | 'recording'>, rate: number): { on: boolean; can: boolean; play(): void; stop(): void } {
  const playing = usePlaying() === key, saying = useSaying() === key, canSay = useCanSay();
  return {
    on: playing || saying, can: !!p.recording || canSay,
    play: () => {
      if (!p.recording) { void say(p.kana || p.ja, key, 0.9 * rate); return; }
      hush(); void playOne(p.recording, { key, rate }).then((ok) => { const why = whyFailed(); if (!ok && why) toast(why); });
    },
    stop: () => { hush(); stopAll(); },
  };
}

/** 点开的这一句、下面展开的工具，整个露在底下大按钮的上面。放不下时先顾工具：它在下面，字往回滚一点就有 */
export function useInSight(on: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current, box = el?.closest<HTMLElement>('.taskbody'); if (!on || !el || !box) return;
    const fit = () => {
      const vv = window.visualViewport, b = box.getBoundingClientRect(), bar = box.querySelector('.ph-bar')?.getBoundingClientRect().height ?? 0, r = el.getBoundingClientRect();
      const top = b.top + bar + 6, bottom = Math.min(b.bottom, vv ? vv.offsetTop + vv.height : innerHeight) - 12, over = r.bottom - bottom;
      const by = over > 0 ? Math.min(over, el.contains(document.activeElement) && document.activeElement?.matches('textarea') ? over : Math.max(r.top - top, 0) || over) : r.top < top && r.height < bottom - top ? r.top - top : 0;
      if (Math.abs(by) > 1) box.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    };
    // 展开录音对比、对完答案，都会变高
    const ro = new ResizeObserver(() => requestAnimationFrame(fit)); ro.observe(el);
    // 键盘上来，底下垫一块，最后一句也滚得上去
    const vv = window.visualViewport, keys = () => { const up = innerHeight - (vv?.height ?? innerHeight); box.style.paddingBottom = up > 120 ? `${up}px` : ''; fit(); };
    vv?.addEventListener('resize', keys);
    return () => { ro.disconnect(); vv?.removeEventListener('resize', keys); box.style.paddingBottom = ''; };
  }, [on]);
  return ref;
}

export interface LineProps {
  id: string; p: Phrase; home: Home; note: NewNote | null;
  show: Show; kana: boolean; /** 几种问法里都有的词，在这一句的哪里 */ mark?: { s: number; e: number } | null;
  /** 正点着这一句：下面有工具。不给 onActive 的（怎么答里的那几句）点了只放，词直接能点 */
  active: boolean; onActive?(): void;
  /** 只掀开这一句 */
  open: boolean; onOpen?(on: boolean): void;
  /** 从搜索、手帐点进来的就是这一句 */
  here?: boolean;
  /** 盖着时读屏念第几句 */
  no: number;
  /** 这一句底下的一行小字：答「はい」等于什么 */
  sub?: ReactNode;
  /** 右边、记下来的底下 */
  side?: ReactNode;
  /** 去播放页，从这句往下放 */
  from?: () => void;
  /** 这一句怎么答 */
  answer?: ReactNode;
}
export function SayLine({ id, p, home, note, show, kana, mark, active, onActive, open, onOpen, here, no, sub, side, from, answer }: LineProps) {
  const { prefs } = useLearn(), { slow } = useDeck(), look = useLook(), rate = slow ? slower(prefs.speed) : prefs.speed, ear = useHear(`say:${id}`, p, rate);
  const [more, setMore] = useState<'record' | 'dictate' | 'answer' | null>(null), [copied, setCopied] = useState(false), [ping, setPing] = useState(0), box = useInSight(active);
  // 听写的时候字要盖着
  const now: Show = more === 'dictate' ? 'none' : open ? 'zh' : show, line = home.clip.lines[home.line], bare = !onActive, cut = useCut(id, line, rate, kana);
  useEffect(() => { if (!active) { setMore(null); cut.end(); } }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  const tap = () => {
    if (!ear.can) { onActive?.(); return; }
    if (active && more === 'record') { setPing(ping + 1); return; }
    if (active && cut.on) { cut.toggle(more === 'dictate'); return; }
    if (ear.on && (active || bare)) ear.stop(); else ear.play();
    onActive?.();
  };
  const slower1 = () => { deck.setSlow(!slow); if (more === 'record') setPing(ping + 1); else if (cut.part) cut.once(); else { const r = slow ? prefs.speed : slower(prefs.speed); if (p.recording) void playOne(p.recording, { key: `say:${id}`, rate: r }); else void say(p.kana || p.ja, `say:${id}`, 0.9 * r); } };
  const copy = () => navigator.clipboard.writeText(p.ja).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); }, () => toast(common.copyFailed));
  const shut = () => setMore(null);
  return (
    <div className={cx('sl', active && 'on', here && 'here', ear.on && 'play', bare && 'bare')} data-id={id} ref={box}>
      <div className="sl-top">
        <SayRow id={id} className="sl-say" onSay={tap}>
          {ear.can ? <span className="sl-horn" aria-hidden="true">{ear.on ? <Square size={14} fill="currentColor" /> : <Volume2 size={19} />}</span> : <span className="sl-horn none" aria-hidden="true" />}
          {ear.can ? <span className="vh">{(ear.on ? common.stopHear : common.hear)('')}</span> : null}
          <span className="sl-tx">{cut.on && more !== 'dictate' ? <span className="sl-cut">{cut.text}{show === 'ja' ? null : <span className="zh"><Zh>{p.zh}</Zh></span>}</span> : <Text p={p} show={now} kana={kana} home={home} still={!active && !bare} mark={mark} label={phrases.covered(no)} />}
            {sub || (!p.recording && ear.can) ? <span className="sl-sub">{sub}{!p.recording && ear.can ? <small>{phrases.phone}</small> : null}</span> : null}</span>
        </SayRow>
        {note ? <span className="sl-side"><KeepIcon note={note} />{side}</span> : null}
      </div>
      {active && !bare ? (
        <div className="sl-tools ln">
          {cut.bar}
          {more === 'record' ? <Record key={`${cut.part?.span}`} line={cut.part?.line ?? line} part={cut.part?.span} no={no} rate={rate} slow={slow} onSlow={slower1} ping={ping} onClose={shut} />
            : more === 'dictate' ? <Dictate key={`${cut.part?.span}`} line={cut.part?.line ?? line} loud={ear.on} slow={slow} onSlow={slower1} onHear={() => (cut.part ? cut.once() : ear.play())} onClose={shut} />
            : <div className="ln-tools" role="group" aria-label={words.label}>
              {ear.can ? <Tool icon={Gauge} label={tools.slow} on={slow} onClick={slower1} /> : null}
              {ear.can ? <Tool icon={Mic} label={tools.record} onClick={() => { cut.stop(); setMore('record'); }} /> : null}
              {ear.can ? <Tool icon={Keyboard} label={tools.dictate} onClick={() => { cut.stop(); setMore('dictate'); if (cut.part) cut.once(); else ear.play(); }} /> : null}
              {cut.can && !cut.on ? <Tool icon={Scissors} label={tools.cut} onClick={() => { setMore(null); cut.start(); }} /> : null}
              {answer ? <Tool icon={MessageCircleReply} label={words.answer} on={more === 'answer'} onClick={() => setMore(more === 'answer' ? null : 'answer')} /> : null}
              {show === 'zh' ? null : <Tool icon={open ? EyeOff : Eye} label={open ? words.shut : words.open} onClick={() => onOpen?.(!open)} />}
              <Tool icon={MessageCircleQuestion} label={tools.ask} badge="AI" onClick={() => { ear.stop(); look.ask(home); }} />
              {from ? <Tool icon={ArrowDownToLine} label={tools.from} onClick={from} /> : null}
              <Tool icon={Copy} label={copied ? tools.copied : tools.copy} onClick={() => void copy()} />
            </div>}
          {more === 'answer' ? <div className="sl-answer">{answer}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
