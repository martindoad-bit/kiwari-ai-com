/** 把一步的结果记进学习记录。 */
import { UNITS, unitOf } from '../content';
import type { AskState, Learn, Spoke, StepResult, Unit, UnitState } from '../types';
import { dayNo, down, fit, levelAt, levelsIn, morning, poolOf, shaky, solid, understood, up } from './levels';

/** 自己说得出之后，隔几天再来一次 */
const GAPS = [2, 5, 12, 30];
type Of<K extends StepResult['kind']> = Extract<StepResult, { kind: K }>;

const withUnit = (learn: Learn, id: string, now: number, unit: Unit, part: Partial<UnitState> = {}): Learn => {
  const old: UnitState = learn.units[id] ?? { listen: levelAt(learn, id, levelsIn(poolOf(id, unit))), listens: 0, streak: 0, at: now };
  return { ...learn, units: { ...learn.units, [id]: { ...old, at: now, ...part } } };
};

function hear(learn: Learn, id: string, r: Of<'listen'>, unit: Unit, now: number): Learn {
  const pool = poolOf(id, unit), have = levelsIn(pool), cur = levelAt(learn, id, have);
  const own = unit.id === id ? unit : undefined;
  const lv = (own ?? UNITS[id])?.clips.find((c) => c.id === r.clip)?.lv ?? cur;
  const old = learn.units[id], prev = learn.clips[r.clip];
  const listens = (old?.listens ?? 0) + 1;
  const placing = !(old?.placed ?? listens > 3);
  const byEar = !r.aided && !r.slow;
  let full = r.feel === 2 ? old?.full ?? 0 : 0;
  let listen = cur, streak = old?.streak ?? 0, run = old?.run ?? [], miss = old?.miss ?? 0, placed = !placing || listens >= 3 || r.feel < 2;

  if (r.feel > 0 && lv >= cur) miss = 0;
  if (r.feel === 2) {
    // 看着原文听的、放慢的、比当前档容易的、以前就听懂过的，都不能说明该往上走。
    // （往上全都听懂过时例外，不然会永远停在这一档。）
    const counts = byEar && lv >= cur && (!solid(prev) || pool.every((c) => c.lv < cur || solid(learn.clips[c.id])));
    const next = up(have, cur);
    streak = Math.max(streak, 0);
    if (counts && !run.includes(r.clip)) {
      full++;
      // 找位置：到「常见」只要一段；到「进阶」要连着两段（升档前的也算）；再往上照平常的来
      const ready = streak + 1 >= 2 || (placing && (next === 2 || (next === 3 && full >= 2)));
      if (!next || !ready) { streak++; run = [...run, r.clip].slice(-4); }
      else if (!own || !shaky(learn, own, cur)) { listen = next; streak = 0; run = []; }
    }
  } else if (r.feel === 1) { streak = 0; run = []; }
  // 同一段放慢了还没听懂，不算又一段
  else if (r.slow && old?.last === r.clip) { streak = Math.min(streak, -1); run = []; }
  else {
    streak = Math.min(streak, 0) - 1; run = [];
    if (lv === cur) miss++;
    // 连着两段没听懂，或者回到这一档又没听懂
    if ((streak <= -2 && lv <= cur) || miss >= 2) { listen = down(have, cur); miss = 0; }
  }

  const { aided: _a, slow: _s, ...rest } = prev ?? { heard: 0, at: now };
  const alone = r.feel === 2 && byEar;
  const won = alone && !rest.won && rest.stuck !== undefined && dayNo(rest.stuck) < dayNo(now);
  // 放慢再听的那一遍，不另算一次
  const clip = { ...rest, heard: rest.heard + (r.slow ? 0 : 1), feel: r.feel, at: now, ...(r.aided ? { aided: true } : {}), ...(r.slow ? { slow: true } : {}), ...(alone ? {} : { stuck: now }), ...(won ? { won: now } : {}) };
  return withUnit({ ...learn, clips: { ...learn.clips, [r.clip]: clip } }, id, now, unit, { listen, listens, streak, run, miss, full, placed, last: r.clip, eased: undefined });
}

function say(learn: Learn, r: Of<'speak'>, review: boolean, now: number): Learn {
  const prev = learn.clips[r.clip] ?? { heard: 0, at: now };
  const put = (c: Partial<typeof prev>): Learn => ({ ...learn, clips: { ...learn.clips, [r.clip]: { ...prev, ...c } } });
  // 跳过不算失败。到期的往后放一天，免得「再来一组」马上又问
  if (r.skipped) return review && prev.due !== undefined ? put({ due: morning(now, 1) }) : learn;
  const step = prev.step ?? 0;
  if (!review) {
    // 刚听完就说，中文也给了：最多算看了提示，明天不看中文再来一遍。以前自己说出来过的，这次说得出就不动
    if (step > 0 && r.spoke > 0) return learn;
    r = { ...r, spoke: Math.min(r.spoke, 1) as Spoke };
  }
  const next = (s: Spoke) => (s === 2 ? step + 1 : s === 1 ? step : Math.max(0, step - 1));
  // 同一天里反复说，只算一次，不把下次推得太远
  const again = r.spoke === 2 && prev.spoke === 2 && prev.spokeAt !== undefined && dayNo(now) === dayNo(prev.spokeAt);
  const n = again ? step : next(r.spoke);
  const due = again && prev.due !== undefined ? prev.due : morning(now, r.spoke === 2 ? GAPS[Math.min(Math.max(n, 1), 4) - 1] : 1);
  return put({ spoke: r.spoke, cued: !review, peeked: !!r.hinted?.length, step: n, spokeAt: now, ...(understood(prev) ? { due } : {}) });
}

function quick(learn: Learn, r: Of<'quick'>, unit: Unit, now: number): Learn {
  const asks = { ...learn.asks }, asked = { ...learn.asked };
  for (const a of r.answers) {
    const have = levelsIn(unit.asks.find((x) => x.id === a.ask)?.variants.filter((v) => !v.off) ?? [a]);
    const s: AskState = asks[a.ask] ?? { lv: 1, right: 0, wrong: 0, streak: 0, at: now };
    const log = asked[a.ask] ?? { seen: [], ok: [] };
    let lv = fit(have, s.lv), streak = s.streak, ok = log.ok;
    if (a.ok) {
      streak = Math.max(streak, 0);
      if (a.lv >= lv && !ok.includes(a.variant)) { streak++; ok = [...ok, a.variant]; }
      const next = up(have, lv);
      if (streak >= 2 && next) { lv = next; streak = 0; ok = []; }
    } else {
      ok = [];
      // 夹进来的难一档的没听出来，不算退步
      streak = a.lv > lv ? Math.min(streak, 0) : Math.min(streak, 0) - 1;
      if (streak <= -2) { lv = down(have, lv); streak = 0; }
    }
    asks[a.ask] = { lv, right: s.right + (a.ok ? 1 : 0), wrong: s.wrong + (a.ok ? 0 : 1), streak, at: now };
    asked[a.ask] = { seen: [...log.seen.filter((v) => v !== a.variant), a.variant], ok };
  }
  return { ...learn, asks, asked };
}

/** review：这次开口是「到期再说一遍」 */
export function record(learn: Learn, id: string, r: StepResult, unit: Unit, now: number, review = false): Learn {
  if (r.kind === 'speak') return say(learn, r, review, now);
  // 结果属于哪一节，以内容为准，防止界面传错
  if (r.kind === 'listen') return hear(learn, unitOf(r.clip), r, unit, now);
  if (r.kind === 'quick') return withUnit(quick(learn, r, unit, now), id, now, unit);
  if (r.kind === 'check') {
    const tests = { ...learn.tests };
    for (const a of r.answers) tests[a.test] = { first: tests[a.test]?.first ?? a.ok, last: a.ok, at: now };
    // 「全懂了」是自己选的，自测是核对：当前档或以下的题错了一半以上，退一档。下面一档早就全听懂了的，退下去没东西可听，就不退，只是先不往上走
    const pool = poolOf(id, unit), have = levelsIn(pool), cur = levelAt(learn, id, have), low = down(have, cur);
    const mine = r.answers.filter((a) => (unit.tests.find((t) => t.id === a.test)?.lv ?? a.lv) <= cur);
    const off = (learn.units[id]?.listens ?? 0) > 0 && mine.length >= 2 && mine.filter((a) => a.ok).length * 2 < mine.length;
    // 退过一档、还没听的，接着做自测不再退
    return withUnit({ ...learn, tests }, id, now, unit, !off ? {} : { streak: 0, run: [], ...(low < cur && !learn.units[id]?.eased && pool.some((c) => c.lv === low && !solid(learn.clips[c.id])) ? { listen: low, eased: true } : {}) });
  }
  const bank = { ...learn.bank };
  for (const a of r.answers) {
    const b = bank[a.item];
    bank[a.item] = { right: (b?.right ?? 0) + (a.ok ? 1 : 0), wrong: (b?.wrong ?? 0) + (a.ok ? 0 : 1), last: a.ok, ms: b ? Math.round((b.ms + a.ms) / 2) : a.ms, at: now };
  }
  return withUnit({ ...learn, bank }, id, now, unit);
}
