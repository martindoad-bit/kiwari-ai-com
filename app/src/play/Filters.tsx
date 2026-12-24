/** 挑哪些：地方、难度、只要没听过的、顺序。地方页和播放列表里共用。什么都不挑 = 全部 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { SCENES, UNITS } from '../content';
import { common, place as words } from '../copy';
import { levelCounts, poolOf } from '../engine';
import { useLearn } from '../store';
import { WANTS, type Filter, type Order, type Want } from '../types';
import { Zh } from '../ui';
import './Filters.css';

const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');
const t = words.filters, ORDERS: Order[] = ['mix', 'seq', 'rand', 'met'];
export interface FiltersProps { value: Filter; onChange(f: Filter): void; /** 地方能挑哪些：全部；只有这个大场景里的小地方；不给挑 */ places: 'all' | number | 'none' }

export function Filters({ value: f, onChange, places }: FiltersProps) {
  const learn = useLearn(), levels = useMemo(() => levelCounts(learn, f), [learn, f]);
  const set = (part: Partial<Filter>) => onChange({ ...f, ...part });
  const level = (w: Want) => set({ levels: f.levels.includes(w) ? f.levels.filter((x) => x !== w) : WANTS.filter((x) => x === w || f.levels.includes(x)) });
  // 手帐里没记过词、说法，「记过的先」排出来跟平常一样，就不出
  const orders = ORDERS.filter((o) => o !== 'met' || f.order === 'met' || learn.book.some((n) => !n.known && n.kind !== 'line'));
  // 挑的几件都只有题（价格、片假名）：难度、顺序用不上，收起来
  const quiz = f.places.length > 0 && f.places.every((p) => UNITS[p] && !UNITS[p].clips.length);
  return (
    <div className="fl">
      {places === 'all' ? <Places f={f} set={set} /> : typeof places === 'number' ? <Units scene={places} f={f} set={set} name={t.units} /> : null}
      {quiz ? null : <><Row name={t.levels} clear={f.levels.length ? () => set({ levels: [] }) : undefined}>
        <div className="fl-levels" role="group" aria-label={t.levels}>
          {WANTS.map((w) => {
            const n = levels.get(w) ?? 0, on = f.levels.includes(w), { name, about } = common.levels[w];
            return <button key={w} type="button" aria-pressed={on} disabled={!n && !on} title={about} aria-label={t.count(name, n)} onClick={() => level(w)}><b>{name}</b><small>{n}</small></button>;
          })}
        </div>
      </Row>
      <div className="fl-last">
        <button type="button" className="fl-fresh" aria-pressed={f.fresh} onClick={() => set({ fresh: !f.fresh })}><i aria-hidden="true">{f.fresh ? <Check size={14} strokeWidth={3} /> : null}</i>{t.fresh}</button>
        <div className={cx('fl-order', orders.length > 3 && 'four')} role="group" aria-label={t.order}>
          {orders.map((o) => <button key={o} type="button" aria-pressed={f.order === o} title={t.ordersAbout[o]} onClick={() => set({ order: o })}>{t.orders[o]}</button>)}
        </div>
        <p>{t.ordersAbout[f.order]}</p>
      </div></>}
    </div>
  );
}

/** 开关的名字，右边写着「全部」；挑过了变成「全部」按钮，点了回到都要。不带叉：叉是去掉，全部是都要 */
const Row = ({ name, now, clear, children }: { name: string; now?: string; clear?: () => void; children: ReactNode }) => (
  <section className="fl-row">
    <h3>{name}{now ? <small>{now}</small> : null}{clear ? <button type="button" onClick={clear}>{t.all}</button> : <small>{t.all}</small>}</h3>
    {children}
  </section>
);

interface Part { f: Filter; set(p: Partial<Filter>): void }
/** 一处里有哪几件事，可以多选。横着滑，一屏放得下 */
function Units({ scene, f, set, name }: Part & { scene: number; name: string }) {
  const learn = useLearn(), all = SCENES.find((s) => s.no === scene)?.units ?? [], whole = String(scene), on = all.filter((u) => f.places.includes(u));
  const others = f.places.filter((p) => p !== whole && !all.includes(p));
  /** 这一处里一件都没挑 = 整个都要 */
  const put = (us: string[]) => set({ places: [...others, ...(us.length ? us : [whole])] });
  const n = useMemo(() => new Map(all.map((u) => [u, poolOf(learn, { ...f, places: [u] }).length])), [learn, f, all]);
  const box = useSlide(on[0]);
  return (
    <Row name={name} now={on.length ? t.picked(on.length) : undefined} clear={on.length ? () => put([]) : undefined}>
      <div className="fl-chips slide" role="group" aria-label={name} ref={box}>
        {all.map((u) => (
          <Chip key={u} id={u} on={on.includes(u)} dim={UNITS[u].clips.length > 0 && !n.get(u)} tag={UNITS[u].clips.length ? undefined : words.quizTag} label={UNITS[u].clips.length ? t.count(UNITS[u].name, n.get(u)!) : t.quizOnly(UNITS[u].name)} onClick={() => put(on.includes(u) ? on.filter((x) => x !== u) : all.filter((x) => x === u || on.includes(x)))}>{UNITS[u].name}</Chip>
        ))}
      </div>
    </Row>
  );
}

/** 几处一起挑的时候，每一处下面都能接着挑里面的几件；挑得太多就只给最后点的那一处，免得一屏全是 */
const ROWS = 4;
/** 全部 16 处，多选 */
function Places({ f, set }: Part) {
  const learn = useLearn(), sceneIn = (p: string) => (p.includes('.') ? UNITS[p]?.scene : Number(p));
  const on = [...new Set(f.places.map(sceneIn))].filter((x) => x !== undefined), n = useMemo(() => new Map(SCENES.map((s) => [s.no, poolOf(learn, { ...f, places: [String(s.no)] }).length])), [learn, f]);
  const tap = (no: number) => { const rest = f.places.filter((p) => sceneIn(p) !== no); set({ places: on.includes(no) ? rest : [...rest, String(no)] }); };
  return (
    <>
      <Row name={t.places} now={on.length ? t.pickedPlaces(on.length) : undefined} clear={on.length ? () => set({ places: [] }) : undefined}>
        <div className="fl-chips" role="group" aria-label={t.places}>
          {SCENES.map((s) => <Chip key={s.no} on={on.includes(s.no)} dim={!n.get(s.no)} label={t.count(words.signs[s.no], n.get(s.no)!)} onClick={() => tap(s.no)}>{words.signs[s.no]}</Chip>)}
        </div>
      </Row>
      {on.slice(on.length > ROWS ? -1 : 0).map((no) => <Units key={no} scene={no} f={f} set={set} name={t.inside(words.signs[no])} />)}
    </>
  );
}

const Chip = ({ id, on, dim, tag, label, onClick, children }: { id?: string; on: boolean; dim: boolean; /** 只有题、没有对话的 */ tag?: string; label: string; onClick(): void; children: string }) => (
  <button type="button" data-id={id} className={cx('fl-chip', dim && 'dim')} aria-pressed={on} aria-label={label} onClick={onClick}>{on ? <Check size={16} strokeWidth={2.6} aria-hidden="true" /> : null}<Zh>{children}</Zh>{tag ? <small>{tag}</small> : null}</button>
);
/** 挑中的那一个在屏幕外面时，一打开就滑到看得见 */
function useSlide(id?: string) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const b = box.current, x = id && b?.querySelector<HTMLElement>(`[data-id="${id}"]`); if (b && x) b.scrollLeft = x.offsetLeft - b.offsetLeft - 24; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return box;
}
