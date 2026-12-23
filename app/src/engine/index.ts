/** 学习引擎：纯函数，不碰浏览器，时间都由参数传入。规则见 docs/产品设计.md。 */
import { SCENES, UNITS, UNIT_ORDER, sceneOf, unitOf } from '../content';
import { LEVEL_NAME, type Learn, type Level, type Session, type Step, type StepResult, type Unit, type UnitHead, type UnitState } from '../types';
import { canSpeakType, dayNo, debts, dueClips, fit, lack, levelAt, levelsIn, morning, poolOf, solid, understood, type Lack } from './levels';
import { pickBank, pickCheck, pickListen, pickQuick, slower, whyReview, worthSaying } from './pick';
import { record } from './record';

/** 一组里最多先说几段到期的：平常 2 段，积多了 3 段。done：这一组里已经说过的 */
const reviewsIn = (due: number, done = 0) => (due + done >= 5 ? 3 : 2);
/** 这一节有没有「说」。只听、题库类没有，界面上别显示「还没开口」 */
export const canSpeak = (head: Pick<UnitHead, 'type'>): boolean => canSpeakType(head.type);

export function startSession(learn: Learn, unitId: string, now: number): Session {
  return { unit: unitId, startedAt: now, done: [], from: listenLevel(learn, unitId) };
}

/** 一组听几段。前面说了 3 段旧的，就少听一段 */
const listensIn = (t: UnitHead['type'], reviews: number) => (t === '题库' ? 2 : canSpeakType(t) ? 3 : 4) - (reviews >= 3 ? 1 : 0);
/** 一组最多几轮题库 */
const banksIn = (clips: number) => (clips ? 1 : 2);

/** 这一组接下来做什么；null = 这一组结束 */
export function nextStep(learn: Learn, session: Session, unit: Unit, now: number): Step | null {
  const done = session.done, id = unit.id, speaks = canSpeak(unit), bankUnit = unit.type === '题库';
  const isReview = (s: Step) => s.kind === 'speak' && s.from === 'review';
  const count = (k: Step['kind']) => done.filter((d) => d.step.kind === k).length;
  const reviews = done.filter((d) => isReview(d.step)).length;

  // 1. 这一节到期的先说一遍。别的小节到期的不混进来，首页另外列出来
  if (reviews === done.length && reviews < reviewsIn(dueCount(learn, now, id), reviews)) {
    const stuck = (learn.units[id]?.streak ?? 0) <= -2;
    for (const clip of dueClips(learn, now, id)) {
      if (done.some((d) => 'clip' in d.step && d.step.clip === clip)) continue;
      const step: Step = { kind: 'speak', unit: id, clip, from: 'review', why: whyReview(learn.clips[clip], now) };
      // 前面连着没听懂，容易的只剩这一段：留着听，听懂了自然会请他说
      const said: Session = { ...session, done: [...done, { step, result: { kind: 'speak', clip, spoke: 2, said: [] } }] };
      if (stuck && !pickListen(learn, said, unit, now)) continue;
      return step;
    }
  }
  // 2. 刚全懂的，马上开口
  const last = done.at(-1)?.result;
  if (speaks && last?.kind === 'listen' && last.feel === 2) {
    const c = learn.clips[last.clip];
    const enough = c?.spokeAt !== undefined && (dayNo(c.spokeAt) === dayNo(now) || (c.spoke === 2 && (c.due ?? 0) > now));
    if (!enough && worthSaying(learn, unit, last.clip)) return { kind: 'speak', unit: id, clip: last.clip, from: 'fresh', why: '刚听懂，换你说' };
  }
  // 3. 题库
  const heard = done.filter((d, i) => d.step.kind === 'listen' && !repeated(done, i)).length;
  if (bankUnit && !heard && count('bank') < banksIn(unit.clips.length)) {
    const used = new Set(done.flatMap((d) => (d.step.kind === 'bank' ? d.step.items : [])));
    const step = pickBank(learn, unit, used, now, used.size > 0);
    if (step) return step;
  }
  // 4. 听，中间插一次快答
  const checked = count('check') > 0;
  const more = heard < listensIn(unit.type, reviews);
  // 最后一段没听懂，也给他放慢再听一遍，不能只剩「继续」。放慢的那遍不占名额
  const listen = checked ? null : more ? pickListen(learn, session, unit, now) : last?.kind === 'listen' && last.feel === 0 && !last.slow && !last.skipped ? slower(unit, last.clip) : null;
  // 没听懂、要放慢再听的，紧接着听，不隔着快答
  if (listen?.slow && last?.kind === 'listen' && last.clip === listen.clip) return listen;
  if (speaks && !checked && !count('quick') && (heard >= 2 || !listen)) {
    const step = pickQuick(learn, unit);
    if (step) return step;
  }
  if (listen) return listen;
  // 5. 自测。前面说了两段旧的，就少答一题
  // 一段都没听懂的那组，只考现在这一档的，不往上够
  const got = done.some((d) => d.result.kind === 'listen' && d.result.feel === 2);
  return checked ? null : pickCheck(learn, unit, speaks && reviews >= 2 ? 2 : 3, now, !heard || got);
}

/** 第 i 步是不是「同一段放慢再听」 */
const repeated = (done: Session['done'], i: number, step = done[i]?.step) => { const p = done[i - 1]?.step; return step?.kind === 'listen' && !!step.slow && p?.kind === 'listen' && p.clip === step.clip; };

/** 记下一步的结果（组内） */
export function applyResult(learn: Learn, session: Session, step: Step, result: StepResult, unit: Unit, now: number): { learn: Learn; session: Session } {
  return {
    learn: record(learn, step.unit, result, unit, now, step.kind === 'speak' && step.from === 'review'),
    session: { ...session, done: [...session.done, { step, result }] },
  };
}
/** 单独练（不在一组里）时记结果 */
export function applyFree(learn: Learn, unitId: string, result: StepResult, unit: Unit, now: number): Learn {
  return record(learn, unitId, result, unit, now);
}

export function listenLevel(learn: Learn, unitId: string): Level { return levelAt(learn, unitId, levelsIn(poolOf(unitId))); }
/** 0 = 还没有自己说出来过（只听、题库类永远是 0，用 canSpeak 区分；开没开过口看 progress().tried） */
export function speakLevel(learn: Learn, unitId: string): Level | 0 {
  const head = UNITS[unitId];
  if (!head || !canSpeak(head)) return 0;
  const pool = poolOf(unitId), mine = pool.filter((c) => learn.clips[c.id]?.spoke !== undefined);
  // 说出来过就算数：复习时看了一眼提示，不会让进度倒回去
  const said = mine.filter((c) => learn.clips[c.id].spoke === 2 || (learn.clips[c.id].step ?? 0) > 0).map((c) => c.lv).sort((a, b) => b - a);
  // 第二高的那段：这一档或更难的，至少说出了两段。只说出过一段，算在最容易的一档
  return said.length > 1 ? said[1] : said.length ? levelsIn(pool)[0] : 0;
}

/** 用户自己指定从哪一档练；null = 交给产品安排 */
export function pinLevel(learn: Learn, unitId: string, lv: Level | null, now: number): Learn {
  const old = learn.units[unitId] as UnitState | undefined;
  const put = (s: UnitState): Learn => ({ ...learn, units: { ...learn.units, [unitId]: s } });
  // 从选的这一档重新来：之前连着几段懂不懂、最后听的是哪段，都不再算数
  if (lv) return put({ listens: old?.listens ?? 0, at: old?.at ?? now, listen: fit(levelsIn(poolOf(unitId)), lv), streak: 0, placed: true, pinned: true, before: old?.before ?? { listen: listenLevel(learn, unitId), listens: old?.listens ?? 0 } });
  if (!old?.pinned) return learn;
  const { pinned: _, before, ...rest } = old;
  // 只是点了一下看看、没真听，就还原
  return put({ ...rest, ...(before && before.listens === old.listens ? { listen: before.listen } : {}), placed: old.listens > 0 });
}

/** total / heard / understood / spoken 都是「段」，不算 exam。题库的题数用 bankProgress */
export interface Progress { started: boolean; /** 开过口（看着中文说的也算） */ tried: boolean; listen: Level | 0; speak: Level | 0; have: Level[]; total: number; heard: number; understood: number; spoken: number; done: boolean }
export function progress(learn: Learn, head: UnitHead): Progress {
  const pool = poolOf(head.id, head), have = levelsIn(pool), st = learn.units[head.id];
  const n = (f: (id: string) => boolean, xs = pool) => xs.filter((c) => f(c.id)).length;
  const got = (id: string) => understood(learn.clips[id]), spoke = (id: string) => learn.clips[id]?.spoke === 2 || (learn.clips[id]?.step ?? 0) > 0;
  const heard = n((id) => !!learn.clips[id]?.heard), spoken = n(spoke);
  // 只是点着看看、还没真听的档，不算听到了
  const peek = st?.pinned && st.before?.listens === st.listens;
  const listen = !st || !st.listens ? 0 : peek ? fit(have, st.before!.listen) : levelAt(learn, head.id, have);
  const top = pool.filter((c) => c.lv === have.at(-1));
  const bank = head.bank ? bankProgress(learn, head) : null;
  const main = pool.filter((c) => c.use === 'main').length;
  // 不能只凭自己说「全懂了」：自测、问法快答也要对得上
  const tests = Object.entries(learn.tests).filter(([id]) => id.startsWith(head.id + '-'));
  const tested = !head.tests || (tests.length >= Math.min(4, head.tests) && tests.filter(([, t]) => t.last).length >= tests.length * 0.6);
  const answered = Object.entries(learn.asks).filter(([id, a]) => id.startsWith(head.id + '-') && a.right > 0).length;
  const done = head.type === '题库' ? !!bank && bank.done >= bank.total * 0.8 && bank.right >= bank.done * 0.8
    : top.length > 0 && listen === have.at(-1) && n(got, top) >= Math.min(2, top.length) && n(got) >= Math.min(8, main) && tested
      && (!canSpeak(head) || (spoken >= Math.min(5, main) && answered >= Math.ceil(head.asks * 0.7)));
  return { tried: pool.some((c) => learn.clips[c.id]?.spoke !== undefined), started: !!st?.listens || heard > 0 || !!bank?.done, listen, speak: speakLevel(learn, head.id), have, total: pool.length, heard, understood: n(got), spoken, done };
}
/** 题库做到哪了：一共几题、做过几题、最近一次答对几题 */
export function bankProgress(learn: Learn, head: UnitHead): { total: number; done: number; right: number } {
  const mine = Object.entries(learn.bank).filter(([id]) => id.startsWith(head.id + '-'));
  return { total: head.bank, done: mine.length, right: mine.filter(([, b]) => b.last).length };
}

/** 现在这一档的段落都听懂过了，但还没练完整节：该提醒可以换一节，不用硬听更难的 */
export function ranOut(learn: Learn, head: UnitHead): boolean {
  const p = progress(learn, head);
  if (!p.started || p.done || !head.clips.length) return false;
  const lv = listenLevel(learn, head.id);
  return poolOf(head.id, head).filter((c) => c.lv <= lv && c.lv >= lv - 1).every((c) => solid(learn.clips[c.id]));
}
/** 自测错得多，刚退了一档：说一声，不然档位自己掉下来，不知道为什么 */
export const easedTo = (learn: Learn, unitId: string): Level | null => (learn.units[unitId]?.eased ? listenLevel(learn, unitId) : null);
/** 到时间该再说一遍的段落数；不给 unitId 就是全部 */
export function dueCount(learn: Learn, now: number, unitId?: string): number { return dueClips(learn, now, unitId).length; }

/** 首页「继续练习」下面那行小字，例如「先说一遍以前听懂的 2 段，再听新的」 */
export function preview(learn: Learn, head: UnitHead, now: number): string {
  const all = dueCount(learn, now, head.id), due = Math.min(reviewsIn(all), all), p = progress(learn, head);
  const first = due ? `先说 ${due} 段听懂过的，再` : '';
  const pool = poolOf(head.id, head), cur = levelAt(learn, head.id, p.have);
  if (head.type === '题库') {
    const b = bankProgress(learn, head), todo = b.total - b.right;
    if (p.total) return `${first || '先'}答 ${Math.min(10, b.total)} 道题，最后听 2 段对话`;
    return `${first}答${todo > 10 ? '两轮题，每轮 10 道' : ` ${Math.min(10, b.total)} 道题`}，${todo > 0 ? '新的和答错的在前' : '先练反应慢的'}`;
  }
  const n = listensIn(head.type, due);
  if (!p.started) return `${first || '先'}听 ${n} 段${canSpeak(head) ? '，听懂的接着自己说' : '，最后答几道题'}`;
  const eased = easedTo(learn, head.id);
  if (eased) return `${first}听 ${n} 段，从「${LEVEL_NAME[eased]}」开始`;
  // 昨天没听懂的，说清楚今天第一段就是它
  if (debts(learn, head.id, now).length) return due ? `${first}听上次没全懂的` : '先听上次没全懂的，再听新的';
  const news = pool.filter((c) => c.lv === cur && !learn.clips[c.id]?.heard).length;
  const kind = news >= n ? '新的' : p.heard === p.total ? '听过的' : '';
  return `${first}听 ${n} 段${kind}${due || kind === '听过的' ? '' : canSpeak(head) ? '，听懂的接着自己说' : '，最后答几道题'}`;
}

/** 这一节练得差不多时，推荐接下来的 1–3 节 */
export function suggest(learn: Learn, _now: number, n = 3): UnitHead[] {
  const cur = learn.unit && UNITS[learn.unit] ? learn.unit : learn.recent.find((id) => UNITS[id]) ?? null;
  const seen = new Map<string, ReturnType<typeof progress>>();
  const p = (id: string) => seen.get(id) ?? seen.set(id, progress(learn, UNITS[id])).get(id)!;
  /** 从现在这一节往后找，到头再从前面补 */
  const after = (ids: string[]) => { const i = cur ? ids.indexOf(cur) : -1; return [...ids.slice(i + 1), ...ids.slice(0, Math.max(i, 0))]; };
  const open = (ids: string[]) => ids.filter((id) => id !== cur && UNITS[id] && !p(id).done);
  const scene = cur ? sceneOf(cur) : undefined;
  const shelf = SCENES.filter((s) => s.shelf === (scene ?? SCENES[0]).shelf).flatMap((s) => s.units);
  const half = open(UNIT_ORDER).filter((id) => p(id).started).sort((a, b) => (learn.units[b]?.at ?? 0) - (learn.units[a]?.at ?? 0));
  const ids = [...open(after(scene?.units ?? [])).slice(0, 1), ...half, ...open(after(shelf)), ...open(after(UNIT_ORDER))];
  return [...new Set(ids)].slice(0, n).map((id) => UNITS[id]);
}

/** understood：没看原文、没放慢就全懂的段数；helped：看了原文或放慢才全懂的；up：升了档，而且这一组答题没有错一大半；said：说得出的每一句；quick / check / bank：[答对, 一共] */
export interface Summary {
  /** 以前没听懂、这一组里听懂了的段落 */
  won: string[];
  /** 明天这一节最先听的那一段（没有自己听懂、欠着的）。跟第二天真的放的是同一段 */
  next: { clip: string; lack: Lack } | null;
  /** 说出来几句（想不起来的、标了没说好的不算） */
  told: number;
  /** 想不起来、没说好的那几句 */
  unsaid: { clip: string; line: number }[];
  /** 不看中文说的（到期再说的那几段）：[说出几句, 一共几句] */
  alone: [number, number];
  listened: number; understood: number; helped: number; up: boolean; said: { clip: string; line: number }[]; quick: [number, number]; check: [number, number]; bank: [number, number]; from: Level; to: Level; minutes: number;
}
/** 顶上的进度：第几格、一共几格、写什么 */
export interface Where { at: number; of: number; label: string }
export function where(learn: Learn, session: Session, unit: Unit, step: Step, now: number): Where {
  const n = (f: (s: Step) => boolean) => session.done.filter((d) => f(d.step)).length;
  const review = (s: Step) => s.kind === 'speak' && s.from === 'review';
  const told = n(review), due = dueCount(learn, now, unit.id), old = review(step) ? Math.min(reviewsIn(due, told), Math.max(told + 1, told + due)) : told;
  const L = unit.type === '题库' && !unit.clips.length ? 0 : listensIn(unit.type, old);
  const banks = unit.type === '题库' ? Math.max(banksIn(unit.clips.length), n((s) => s.kind === 'bank')) : 0;
  const quick = canSpeak(unit) && unit.asks.length ? 1 : 0, of = old + banks + L + quick + (unit.tests.length ? 1 : 0);
  const heard = session.done.filter((d, i) => d.step.kind === 'listen' && !repeated(session.done, i)).length, asked = n((s) => s.kind === 'quick');
  // 同一段放慢再听，还是那一段
  const again = repeated(session.done, session.done.length, step);
  const put = (at: number, label: string): Where => ({ at: Math.min(at, of), of: Math.max(of, 1), label });
  switch (step.kind) {
    case 'speak': return review(step) ? put(told + 1, `先说听懂过的${old > 1 ? `，第 ${told + 1} 段` : ''}`) : put(old + banks + heard + asked, `第 ${heard} 段`);
    case 'listen': { const k = heard + (again ? 0 : 1); return put(old + banks + k + asked, `第 ${k} 段`); }
    case 'quick': return put(old + banks + heard + 1, '一问一答');
    case 'bank': { const i = n((s) => s.kind === 'bank') + 1; return put(old + i, banks > 1 ? `第 ${i} 轮` : '先答题'); }
    case 'check': return put(of, '自测');
  }
}
export function summary(learn: Learn, session: Session, now: number): Summary {
  const rs = session.done.map((d) => d.result);
  const listens = rs.flatMap((r) => (r.kind === 'listen' && !r.skipped ? [r] : [])), speaks = session.done.flatMap(({ step, result: r }) => (r.kind === 'speak' && step.kind === 'speak' && !r.skipped ? [{ ...r, from: step.from, n: new Set(r.said).size, all: Math.max(r.total ?? 0, new Set(r.said).size) }] : []));
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0), old = speaks.filter((r) => r.from === 'review');
  const first = debts(learn, session.unit, morning(now, 1))[0];
  const ids = [...new Set(listens.map((r) => r.clip).reverse())];
  const score = (k: 'quick' | 'check' | 'bank'): [number, number] => {
    const xs = rs.flatMap((r) => (r.kind === k ? (r.answers as { ok: boolean }[]) : []));
    return [xs.filter((a) => a.ok).length, xs.length];
  };
  const [right, asked] = [score('quick'), score('check')].reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
  return {
    won: ids.filter((id) => (learn.clips[id]?.won ?? 0) >= session.startedAt),
    next: first ? { clip: first, lack: lack(learn.clips[first]) } : null,
    told: sum(speaks.map((r) => r.n)), alone: [sum(old.map((r) => r.n - r.said.filter((i) => r.hinted?.includes(i)).length)), sum(old.map((r) => r.all))],
    // 同一段放慢再听一遍，只算一段
    listened: ids.length, understood: ids.filter((id) => solid(learn.clips[id])).length, helped: ids.filter((id) => understood(learn.clips[id]) && !solid(learn.clips[id])).length,
    said: speaks.flatMap((r) => [...new Set(r.said)].map((line) => ({ clip: r.clip, line }))),
    unsaid: speaks.flatMap((r) => [...new Set(r.bad ?? [])].map((line) => ({ clip: r.clip, line }))),
    quick: score('quick'), check: score('check'), bank: score('bank'),
    // 刚答错一大半，就先不报「能听更难的了」
    from: session.from, to: listenLevel(learn, session.unit), up: listenLevel(learn, session.unit) > session.from && right * 2 >= asked,
    // 中途离开过的，不把离开的时间算进去太多：平均一步最多算 4 分钟
    minutes: Math.max(1, Math.min(Math.round((now - session.startedAt) / 60000), rs.length * 4)),
  };
}

/** 别的小节里到期该再说的，多的在前。首页列出来，点了就换过去 */
export function dueElsewhere(learn: Learn, unitId: string, now: number): { head: UnitHead; n: number }[] {
  const m = new Map<string, number>();
  for (const c of dueClips(learn, now)) if (unitOf(c) !== unitId) m.set(unitOf(c), (m.get(unitOf(c)) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ head: UNITS[id], n }));
}
