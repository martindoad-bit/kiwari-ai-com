/**
 * 一件事的绿键底下：拨难度的那一条，1 到 5，全 App 就这一个开关（prefs.grade），别处都跟着它。
 * 三样分开看得出：凸起来的那一格是他拨的；带小三角的那一格，是点绿键会听到的；数字淡下去的，这件事没有。没有的也拨得动，别的事有，放的是最近的一档。
 * 下面一行说的是会听到的那一档，不是他拨的那一档：点了听一句真的这么难的话，字也跟着出来。
 */
import { Play, Volume2 } from 'lucide-react';
import { Fragment } from 'react';
import { UNITS } from '../content';
import { grade } from '../copy';
import { EG, STEPS, type Step } from '../grade';
import { stepOf } from '../play/level';
import { stepIn, stepsFor } from '../play/list';
import { setPrefs, useLearn } from '../store';
import { useEar } from '../steps/ear';
import { Ja, Seg, Zh } from '../ui';
import { cx, useKept } from './ca-kit';
import { nobody } from './place-kit';
import './Unit.css';

/** 「这里没有难度 2 的对话，放的是难度 3」。文案那边正在加，合进来就直接叫 grade.instead */
const { instead } = grade as { instead?: (want: number, got: number) => string };

export function UnitDial({ unit }: { unit: string }) {
  const { prefs } = useLearn(), want = stepOf(prefs), has = stepsFor(unit), got = stepIn(unit, want), [open, setOpen] = useKept('un-eg', false), ear = useEar(); if (!got) return null;
  // 广播和机器没有「对方」，「对方问一句，你答一句」不是真的：只写几档，听那一句
  const none = nobody(UNITS[unit]), lines = [want === got ? null : instead?.(want, got) ?? grade.name(got), none ? (want === got ? grade.name(got) : null) : grade.steps[got]];
  const eg = EG[got], key = `eg/${got}`, on = ear.on(key);
  const pick = (to: Step) => { if (on) ear.stop(); setPrefs({ grade: to }); setOpen(true); };
  return (
    <div className="un-dial">
      <div className="un-pick"><span aria-hidden="true"><Zh>{grade.title.hear}</Zh></span>
        <Seg label={grade.title.hear} value={want} onPick={pick} options={STEPS.map((v) => ({ v, label: grade.name(v), name: <i className={cx(!has.includes(v) && 'none')}>{v === got ? <Play size={11} fill="currentColor" aria-hidden="true" /> : null}{v}</i> }))} />
      </div>
      <button type="button" className={cx('un-eg', on && 'on')} aria-expanded={open} onClick={() => { setOpen(true); if (on) ear.stop(); else void ear.play(key, eg); }}>
        <span className="un-horn"><Volume2 size={20} aria-hidden="true" /></span>
        <span className="un-said" aria-live="polite">{lines[0] ? <b className="un-not"><Zh>{lines[0]}</Zh></b> : null}{lines[1] ? <b><Zh>{lines[1]}</Zh></b> : null}
          {open ? <Fragment key={got}>{none ? null : <small className="un-cap"><Zh>{grade.eg}</Zh></small>}<Ja p={eg} kana={prefs.kana} /><small><Zh>{eg.zh}</Zh></small></Fragment> : null}</span>
      </button>
    </div>
  );
}
