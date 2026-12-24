/** 两个弹层：换场景、换难度。首页在用，别的页面也能用。改的都是「开始听」放哪些（setRange），难度只在用户自己选的时候变 */
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Square, Volume2 } from 'lucide-react';
import { playOne, rateOf, stopAll, usePlaying, whyFailed } from '../audio';
import { getClip, SCENES, UNITS } from '../content';
import { common, home } from '../copy';
import { countOf, poolOf, setRange } from '../engine';
import { getLearn, update, useLearn } from '../store';
import { cx } from '../steps/practice';
import { WANTS, type Range, type Want } from '../types';
import { Cover, Sheet, toast, UnitIcon, Zh } from '../ui';
import './RangeSheet.css';

/** 一个大场景，或者只要其中一个小场景 */
export type Place = Pick<Range, 'scene' | 'unit'>;
const same = (a: Place, b?: Place | null) => !!b && a.scene === b.scene && a.unit === b.unit;
const sceneName = (no: number) => SCENES.find((s) => s.no === no)?.name ?? '';
export const placeName = (p: Place): string => (p.unit ? UNITS[p.unit]?.name : undefined) ?? sceneName(p.scene);
/** 第一次用、还没选过难度时 */
const FIRST: Want = 2;

interface PlaceProps {
  /** 现在是哪里：打上勾，不再列进「最近听的」 */
  now?: Place | null;
  /** 第一次打开 App，还没选过 */
  first?: boolean;
  /** 选好了，由外面决定做什么、什么时候关。不写就是：换成选的这个，难度不动，关掉 */
  onPick?(p: Place): void;
  onClose(): void;
}
/** 换场景。点开一个大场景，再选「整个」或者里面的一个 */
export function PlaceSheet({ now, first, onPick, onClose }: PlaceProps) {
  const learn = useLearn(), [open, setOpen] = useState<number | null>(null), box = useRef<HTMLLIElement>(null), t = home.placeSheet;
  // 展开以后，里面那几个要看得到
  useEffect(() => { if (open !== null) box.current?.scrollIntoView({ block: 'start' }); }, [open]);
  const pick = (p: Place) => { if (onPick) { onPick(p); return; } update((l) => setRange(l, { ...p, want: l.range?.want ?? FIRST })); onClose(); };
  const recent = learn.recent.filter((p) => !same(p, now)).slice(0, 4);
  return (
    <Sheet title={first ? home.first.others : t.title} onClose={onClose}>
      <div className="rs-places">
        {recent.length ? <>
          <h3>{t.recent}</h3>
          <ul>{recent.map((p) => (
            <li key={`${p.scene}/${p.unit}`}><button type="button" className="rs-row" onClick={() => pick(p)}>
              {p.unit ? <UnitIcon head={UNITS[p.unit]} /> : <Art no={p.scene} />}
              <span><strong><Zh>{placeName(p)}</Zh></strong>{p.unit ? <small>{sceneName(p.scene)}</small> : null}</span>
            </button></li>
          ))}</ul>
          <h3>{t.all}</h3>
        </> : null}
        <ul>{SCENES.map((s) => {
          const on = open === s.no;
          return (
            <li key={s.no} ref={on ? box : undefined}>
              <button type="button" className="rs-row" aria-expanded={on} onClick={() => setOpen(on ? null : s.no)}>
                <Art no={s.no} /><span><strong>{s.name}</strong></span>{now?.scene === s.no ? <Check size={20} className="on" aria-hidden="true" /> : null}<ChevronDown size={20} aria-hidden="true" />
              </button>
              {on ? (
                <div className="rs-in">
                  <One name={t.whole(s.name)} on={same({ scene: s.no, unit: null }, now)} onClick={() => pick({ scene: s.no, unit: null })} />
                  <p>{t.only}</p>
                  {s.units.map((u) => <One key={u} name={UNITS[u].name} on={now?.unit === u} none={UNITS[u].clips.length ? undefined : t.noClips} onClick={() => pick({ scene: s.no, unit: u })} />)}
                </div>
              ) : null}
            </li>
          );
        })}</ul>
      </div>
    </Sheet>
  );
}
const Art = ({ no }: { no: number }) => <Cover art={SCENES.find((s) => s.no === no)?.art ?? ''} className="uicon" />;
const One = ({ name, on, none, onClick }: { name: string; on: boolean; none?: string; onClick(): void }) => (
  <button type="button" className={cx('rs-one', on && 'on')} aria-current={on || undefined} disabled={!!none} onClick={onClick}><span><Zh>{name}</Zh>{none ? <small>{none}</small> : null}</span>{on ? <Check size={20} aria-hidden="true" /> : null}</button>
);

interface LevelProps {
  /** 哪里的：每一行写这里有几段、听过几段，没有的选不了 */
  place: Place;
  /** 现在放的是哪个难度 */
  now?: Want | null;
  /** 第一次打开 App，刚选完场景 */
  first?: boolean;
  /** 选好了，由外面决定做什么、什么时候关。不写就是：换成这里的这个难度，关掉 */
  onPick?(want: Want): void;
  onClose(): void;
}
/** 换难度。四个难度一组；长对话说的是长短，隔开放 */
export function LevelSheet({ place, now, first, onPick, onClose }: LevelProps) {
  const learn = useLearn(), playing = usePlaying(), said = useRef(new Map<Want, Sample>());
  const mine = useRef(false); mine.current = !!playing?.startsWith(KEY);
  useEffect(() => {
    // 先找好每个难度的一句，点喇叭时马上能放
    for (const want of WANTS) sampleOf({ ...place, want }).then((s) => { if (s) said.current.set(want, s); }, () => {});
    return () => { if (mine.current) stopAll(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (want: Want) => { if (onPick) { onPick(want); return; } update((l) => setRange(l, { ...place, want })); onClose(); };
  const hear = async (want: Want) => {
    const key = KEY + want;
    if (playing === key) { stopAll(); return; }
    const s = said.current.get(want) ?? await sampleOf({ ...place, want }).catch(() => null);
    if (!s) toast(common.sound.failed);
    else if (!await playOne(s.recording, { rate: s.rate * getLearn().prefs.speed, key }) && whyFailed()) toast(whyFailed()!);
  };
  const row = (want: Want) => {
    const { name, about } = common.levels[want], { all, heard } = countOf(learn, { ...place, want }), on = playing === KEY + want;
    return (
      <li key={want} className={cx('rs-level', want === now && 'on', !all && 'none')}>
        <button type="button" className="pick" disabled={!all} aria-current={want === now || undefined} onClick={() => pick(want)}>
          <span className="top"><strong>{name}</strong><small>{all ? home.count(all, heard) : home.levelSheet.none}</small></span>
          <span className="about"><Zh>{about}</Zh></span>
        </button>
        {all ? <button type="button" className={cx('rs-horn', on && 'on')} aria-label={home.levelSheet.sample(name)} aria-pressed={on} onClick={() => void hear(want)}><i aria-hidden="true">{on ? <Square size={14} fill="currentColor" /> : <Volume2 size={20} />}</i></button> : null}
      </li>
    );
  };
  return (
    <Sheet title={first ? home.firstLevel.title : home.levelSheet.title} onClose={onClose}>
      {first ? <p className="muted rs-about">{home.firstLevel.about}</p> : null}
      <ul className="rs-levels">{WANTS.filter((w) => w !== 'long').map(row)}</ul>
      <ul className="rs-levels apart">{row('long')}</ul>
    </Sheet>
  );
}

const KEY = 'level:';
interface Sample { recording: string; rate: number }
/** 差不多多长的一句最像这个难度 */
const LONG: Record<Want, number> = { 1: 13, 2: 18, 3: 24, 4: 26, long: 24 };
/** 客套话哪个难度都一样，听不出差别 */
const GREET = /いらっしゃい|ありがとう/;
/** 这里、这个难度的一句：对方说的，快慢照那一段；实战先找说得快的 */
async function sampleOf(r: Range): Promise<Sample | null> {
  const clips = await Promise.all(poolOf(r).slice(0, 4).map((c) => getClip(c.id)));
  const xs = clips.flatMap((c) => (c ? c.lines.filter((l) => !l.isMe).map((l) => ({ c, l, far: Math.abs(l.ja.length - LONG[r.want]) + (GREET.test(l.ja) ? 20 : 0) + (r.want === 4 && c.pace !== 1 ? 50 : 0) })) : [])).sort((a, b) => a.far - b.far);
  return xs[0] ? { recording: xs[0].l.recording, rate: rateOf(xs[0].c, false, 1) } : null;
}
