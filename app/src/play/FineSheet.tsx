/** 细调：每个开关都能单独拨，拨了马上生效，不关弹层。名字和取值连起来念得成一句话，见 docs/文案.md */
import { useId, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { common, play } from '../copy';
import { cx } from '../steps/practice';
import { getLearn, setPrefs, useLearn } from '../store';
import type { Gap, Way } from '../types';
import { Sheet } from '../ui';
import { deck, type DeckView, type Timer } from './deck';
import './FineSheet.css';

const t = play.fine;
const TIMES: Way['times'][] = [1, 2, 3, 5], GAPS: Gap[] = [0, 1, 1.5, 2, 'wait'], MINES: Way['mine'][] = ['play', 'quiet', 'after'], MINUTES = [10, 20, 30, 60];
/** 能挑的倍速，设置里也用这一份 */
export const SPEEDS = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
/** 快捷键：快一档、慢一档 */
export const stepSpeed = (by: 1 | -1) => { const { speed } = getLearn().prefs, x = by > 0 ? SPEEDS.find((s) => s > speed) : [...SPEEDS].reverse().find((s) => s < speed); if (x) setPrefs({ speed: x }); };
/** 定时停还剩多久 */
export const left = (timer: Timer): string => (timer === 'clip' ? t.leftClip : timer === null ? '' : timer <= Date.now() ? t.leftLine : t.left(Math.ceil((timer - Date.now()) / 60_000)));

/** 几选一，连成一条。grid：分几列排成几行 */
export function Seg<K extends string | number>({ label, by, items, on, onPick, grid, className }: { label?: string; by?: string; items: { key: K; name: string; /** 字缩短了的，读屏念全的 */ label?: string }[]; on: K | null; onPick(k: K): void; grid?: number; className?: string }) {
  return (
    <div className={cx('pf-seg', !!grid && 'grid', className)} style={grid ? { gridTemplateColumns: `repeat(${grid},1fr)` } : undefined} role="group" aria-label={label} aria-labelledby={by}>
      {items.map((x) => <button key={x.key} type="button" aria-pressed={x.key === on} aria-label={x.label} onClick={() => onPick(x.key)}>{x.name}</button>)}
    </div>
  );
}
export const Speeds = ({ speed, by, onPick }: { speed: number; by?: string; onPick?: () => void }) => (
  <Seg by={by} label={by ? undefined : play.speed} grid={5} on={speed} items={SPEEDS.map((s) => ({ key: s, name: play.times(s) }))} onPick={(s) => { setPrefs({ speed: s }); onPick?.(); }} />
);
/** 开着就一直慢，换一段也还在，所以倍速旁边要能关 */
export const SlowTick = ({ v }: { v: DeckView }) => <Tick name={play.slow.name} about={play.slow.about} on={v.slow} set={deck.setSlow} />;
const Row = ({ name, about, wide, children }: { name: string; about?: string; wide?: boolean; children(id: string): ReactNode }) => {
  const id = useId();
  return <section className={cx('pf-row', wide && 'wide')}><h3 id={id}>{name}</h3>{children(id)}{about ? <p>{about}</p> : null}</section>;
};
const Tick = ({ name, about, on, set }: { name: string; about?: string; on: boolean; set(on: boolean): void }) => (
  <button type="button" className="pf-tick" aria-pressed={on} onClick={() => set(!on)}><i aria-hidden="true">{on ? <Check size={15} strokeWidth={3} /> : null}</i><span>{name}{about ? <small>{about}</small> : null}</span></button>
);

/** 定时停。躺着听的人最常用，在细调最上面，一打开就看得见 */
function TimerRow({ v }: { v: DeckView }) {
  const id = useId();
  // 定的是几点停，不记选的是几分钟：离哪一个最近、又没超过，就亮哪一个
  const mins = typeof v.timer === 'number' ? (v.timer - Date.now()) / 60_000 : 0, near = typeof v.timer === 'number' ? MINUTES.find((m) => mins <= m) ?? null : null;
  const items = [{ key: 'off', name: t.timers.off }, ...MINUTES.map((m) => ({ key: String(m), name: t.short(m), label: t.minutes(m) })), { key: 'clip', name: t.timers.clip }];
  return (
    <section className="pf-row wide">
      <h3 id={id}>{t.timer}{v.timer === null ? null : <small>{left(v.timer)}</small>}</h3>
      <Seg by={id} on={v.timer === null ? 'off' : v.timer === 'clip' ? 'clip' : near && String(near)} items={items} onPick={(k) => deck.setTimer(k === 'off' ? null : k === 'clip' ? 'clip' : Date.now() + Number(k) * 60_000)} />
    </section>
  );
}

/** 倍速、循环在底栏上，一下就到，这里不再放一遍 */
export default function FineSheet({ v, onClose }: { v: DeckView; onClose(): void }) {
  const { prefs } = useLearn(), { way } = prefs, set = (p: Partial<Way>) => setPrefs({ way: { ...getLearn().prefs.way, ...p } });
  return (
    <Sheet title={t.title} onClose={onClose}>
      <div className="pf">
        <h3 className="pf-part">{t.parts.play}</h3>
        <TimerRow v={v} />
        <Row name={t.laps}>{(id) => <Seg by={id} on={way.laps} items={([1, 2, 3] as const).map((n) => ({ key: n, name: t.lapsOf(n) }))} onPick={(laps) => set({ laps })} />}</Row>
        <Row name={t.next}>{(id) => <Seg by={id} on={way.next ? 'on' : 'off'} items={(['on', 'off'] as const).map((k) => ({ key: k, name: t.nexts[k] }))} onPick={(k) => set({ next: k === 'on' })} />}</Row>
        <Row name={t.rest}>{(id) => <Seg by={id} on={way.rest} items={([0, 1, 2] as const).map((k) => ({ key: k, name: t.rests[k] }))} onPick={(rest) => set({ rest })} />}</Row>
        <h3 className="pf-part">{t.parts.say}</h3>
        <Row name={t.times}>{(id) => <Seg by={id} on={way.times} items={TIMES.map((n) => ({ key: n, name: t.timesOf(n) }))} onPick={(times) => set({ times })} />}</Row>
        <Row name={t.gap} about={t.gapAbout}>{(id) => <Seg by={id} on={way.gap} items={GAPS.map((g) => ({ key: g, name: t.gaps[g] }))} onPick={(gap) => set({ gap })} />}</Row>
        <Row name={t.mine}>{(id) => <Seg by={id} on={way.mine} items={MINES.map((k) => ({ key: k, name: t.mines[k] }))} onPick={(mine) => set({ mine })} />}</Row>
        <h3 className="pf-part">{t.parts.see}</h3>
        <div className="pf-ticks">
          <Tick name={common.kana} on={prefs.kana} set={(kana) => setPrefs({ kana })} />
          <Tick name={t.noise} on={prefs.noise} set={(noise) => setPrefs({ noise })} />
        </div>
        <section className="pf-keys"><h3>{t.keys.title}</h3><dl>{t.keys.items.map(([k, what]) => <div key={k}><dt>{k}</dt><dd>{what}</dd></div>)}</dl></section>
      </div>
    </Sheet>
  );
}
