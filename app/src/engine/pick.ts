/** 挑下一段、下一组问法、下一组题，并写出为什么。同样的输入永远得到同样的结果。 */
import { LEVEL_NAME, type BankItem, type Clip, type ClipState, type Learn, type Level, type QuickItem, type Session, type Step, type Unit } from '../types';
import { DAY, dayNo, debts, dueClips, fit, lack, levelAt, levelsIn, poolOf, shaky, solid, understood, up, type Lack } from './levels';

type Of<K extends Step['kind']> = Extract<Step, { kind: K }>;
const daysAgo = (from: number, now: number) => {
  const n = Math.max(0, dayNo(now) - dayNo(from));
  return n === 0 ? '今天' : n === 1 ? '昨天' : n === 2 ? '两天前' : n < 7 ? `${n} 天前` : '之前';
};

/* ---------- 听一段 ---------- */
export const LACK: Record<Lack, string> = { none: '没听懂', part: '大概懂', slow: '放慢了才听懂', read: '看了原文才懂' };
const how = (c: ClipState) => LACK[lack(c)];

/** 同一段放慢再听 */
export function slower(unit: Unit, id: string): Of<'listen'> {
  return { kind: 'listen', unit: unit.id, clip: id, lv: unit.clips.find((c) => c.id === id)!.lv, why: '还是刚才那段，放慢一点', slow: true };
}

const SMALL = /^(はい|ええ|うん|いえ|いいえ|あ|え|どうも|そうです|そうですね)+$/;
/** 光应一声的话。不停下来让人说 */
export const tiny = (ja: string) => SMALL.test(ja.replace(/[\s、。……！？!?ー〜]/g, ''));
/** 值不值得开口：只有「はい」这类的不用练；每一句都在别的段落里说过的，也不再说一遍 */
export function worthSaying(learn: Learn, unit: Unit, id: string): boolean {
  const mine = (c?: Clip) => c?.lines.filter((l) => l.isMe).map((l) => l.ja) ?? [];
  const said = new Set(unit.clips.filter((c) => c.id !== id && learn.clips[c.id]?.spoke !== undefined).flatMap(mine));
  const clip = unit.clips.find((c) => c.id === id);
  // 没有台词数据时不拦
  return !clip?.lines.length || mine(clip).some((x) => !tiny(x) && !said.has(x));
}

export function pickListen(learn: Learn, session: Session, unit: Unit, now: number): Of<'listen'> | null {
  const all = poolOf(unit.id, unit) as Clip[], have = levelsIn(all);
  const state = (c: Clip): ClipState | undefined => learn.clips[c.id];
  const st = learn.units[unit.id], cur = levelAt(learn, unit.id, have);
  const used = new Set(session.done.flatMap((d) => ('clip' in d.step ? [d.step.clip] : [])));
  // 到期该说的那几段，留给「只放对方的话」，不在这里整段重放
  const due = new Set(dueClips(learn, now, unit.id));
  const rest = all.filter((c) => !used.has(c.id)), free = rest.filter((c) => !due.has(c.id)), left = free.length ? free : rest;
  const heard = session.done.flatMap((d) => (d.result.kind === 'listen' && !d.result.skipped ? [d.result] : []));
  const prev = heard.at(-1), word = prev ? '上一段' : '上次';
  const go = (clip: Clip, why: string, slow = false): Of<'listen'> => ({ kind: 'listen', unit: unit.id, clip: clip.id, lv: clip.lv, why, ...(slow ? { slow: true } : {}) });

  const oldest = (xs: Clip[]) => [...xs].sort((a, b) => (state(a)?.at ?? 0) - (state(b)?.at ?? 0))[0] as Clip | undefined;
  const short = (xs: Clip[]) => [...xs].sort((a, b) => a.lines.length - b.lines.length)[0] as Clip | undefined;
  const at = (lv: Level) => left.filter((c) => c.lv === lv);
  /** 没听过的：主要的在前 */
  const unheard = (xs: Clip[]) => { const n = xs.filter((c) => !state(c)?.heard); return n.find((c) => c.use === 'main') ?? n[0]; };
  /** 没听过的，然后是还没听懂的里最久的 */
  const fresh = (xs: Clip[]) => unheard(xs) ?? oldest(xs.filter((c) => !understood(state(c))));
  const first = <T,>(xs: Level[], f: (lv: Level) => T | undefined) => { for (const lv of xs) { const x = f(lv); if (x) return x; } };

  // 0. 刚因为自测退了一档：说好先听那一档的，就先听。没听过的在前，然后是没有自己听懂的
  if (!prev && st?.eased) {
    const back = fresh(at(cur)) ?? oldest(at(cur).filter((c) => !solid(state(c)))) ?? oldest(at(cur));
    if (back) return go(back, `自测错得多，先听一段${LEVEL_NAME[cur]}的`);
  }
  // 1. 先还账：最近一次没有自己听懂、隔了一夜的。第一段不是没听懂，第二段再还一段，第三段听新的
  if (!prev || (heard.length === 1 && prev.feel > 0 && !prev.slow)) {
    const id = debts(learn, unit.id, now, unit).find((x) => !used.has(x)), back = all.find((c) => c.id === id);
    if (back) return go(back, `${daysAgo(state(back)!.at, now)}${how(state(back)!)}，再听一遍`);
  }

  // 2. 上一段没听懂：换容易的；没有更容易的，就同一段放慢，再换一段也放慢。绝不给更难的
  const last = unit.clips.find((c) => c.id === st?.last), lastFeel = last && state(last)?.feel;
  if (last && st && st.streak < 0) {
    const easier = first(have.filter((l) => l < last.lv && l <= cur).reverse(), (lv) => fresh(at(lv)) ?? oldest(at(lv)));
    if (easier) return go(easier, `${word}没听懂，${understood(state(easier)) ? '听一段以前听懂过的' : '换一段简单的'}`);
    if (prev?.clip === last.id && !prev.slow) return slower(unit, last.id);
    // 同一档里没有更容易的，就挑句子最少的
    const same = short(at(last.lv).filter((c) => !state(c)?.heard)) ?? fresh(at(last.lv)) ?? oldest(at(last.lv));
    if (same) return go(same, prev?.slow ? '还是没听懂，换一段，也放慢' : `${word}没听懂，这段放慢一点`, true);
    if (prev) return null;
  }

  // 放慢才听懂、或放慢了也只是大概懂：接着用平常的速度听差不多的，听过的也行，不往上走
  if (last && prev?.slow) {
    const ok = have.filter((l) => l <= last.lv).reverse(), next = first(ok, (lv) => fresh(at(lv))) ?? first(ok, (lv) => oldest(at(lv)));
    return next ? go(next, prev.feel === 2 ? '放慢听懂了，这段用平常的速度' : '放慢也是大概懂，再听一段差不多的') : null;
  }

  // 3. 平常的：当前档 → 难一点的 → 容易但没听过的 → 旧的
  const target = last && lastFeel === 1 && last.lv < cur ? fit(have, last.lv) : cur;
  const above = have.filter((l) => l > target), below = have.filter((l) => l < target).reverse();
  const here = fresh(at(target)), low = first(below, (lv) => unheard(at(lv)));
  // 听得好的人：低两档的不往回塞，先重听隔了几天的差不多的；实在没有才给
  const near = first(have.filter((l) => l < target && l >= target - 1), (lv) => unheard(at(lv))) ?? oldest(left.filter((c) => c.lv >= target - 1 && now - (state(c)?.at ?? 0) > 3 * DAY));
  // 上一段只是大概懂，这一档又没有别的了：先听容易的，不往上推
  const clip = here ?? (lastFeel === 1 ? low : undefined) ?? first(above, (lv) => fresh(at(lv))) ?? near ?? low ?? oldest(left);
  if (!clip) return null;
  return go(clip, reason(clip));

  function reason(c: Clip): string {
    const s = state(c), name = LEVEL_NAME[c.lv];
    if (st?.pinned && !last && c.lv === cur) return `按你选的，从${name}开始`;
    if (!st?.listens) return c.lv > have[0] ? `你练过别的，这里从${name}开始` : '从最容易的开始';
    if (s?.heard) {
      if (s.feel === 2) return now - s.at > 7 * DAY ? '都听过了，挑一段很久没听的' : '都听过了，这段再听一遍';
      return s.feel === undefined ? '以前听过，再听一遍' : `${dayNo(s.at) === dayNo(now) ? '刚才' : daysAgo(s.at, now)}${how(s)}，再听一遍`;
    }
    if (c.lv < target) return lastFeel === 1 && !here ? `${word}大概懂，先听一段容易的` : '难的都听过了，这段容易但没听过';
    if (last && c.lv > last.lv) {
      if (lastFeel === 1) return '这一档都听过了，这段难一点';
      if (lastFeel === 0) return '听一段新的';
      if (c.lv > cur) return '这一档都听过了，这段难一点';
      return heard.length > 1 && heard.slice(-2).every((r) => r.feel === 2) ? '连着两段全懂了，这段难一点' : `${word}全懂了，这段难一点`;
    }
    if (!prev) return '接着上次，听一段新的';
    if (prev.feel === 0) return '上一段没听懂，再听一段差不多的';
    if (prev.feel === 1) return '上一段大概懂，再听一段差不多的';
    if (prev.aided) return '上一段看了原文，再听一段差不多的';
    if (st.streak > 0 && up(have, cur) && shaky(learn, unit, cur)) return '自测错得多，先不变难';
    if (st.streak > 0) return up(have, cur) ? '再全懂一段，就换难一点的' : '已经是最难的一档，再听一段';
    return '上一段全懂了，再听一段差不多的';
  }
}

/* ---------- 到期再说一遍 ---------- */
export function whyReview(c: ClipState, now: number): string {
  if (c.spoke === 0) return '上次没说出来，再试一次';
  if (c.spoke === 1) return c.cued ? '上次是看着中文说的，这次不看' : c.peeked ? '上次看了中文才说出来，这次不看' : '上次没全说出来，再试一次';
  return `${daysAgo(c.spokeAt ?? c.at, now)}说得出，看还记不记得`;
}

/* ---------- 问法快答 ---------- */
/** 同一个问题的两种说法不挨着，不然等于答两遍 */
const apart = (xs: QuickItem[]) => {
  const left = [...xs], out: QuickItem[] = [];
  while (left.length) out.push(...left.splice(Math.max(0, left.findIndex((x) => x.ask !== out.at(-1)?.ask)), 1));
  return out;
};
export function pickQuick(learn: Learn, unit: Unit): Of<'quick'> | null {
  const rows = unit.asks.filter((a) => a.variants.some((v) => !v.off)).map((a, i) => {
    const s = learn.asks[a.id], log = learn.asked?.[a.id] ?? { seen: [], ok: [] };
    const have = levelsIn(a.variants.filter((v) => !v.off)), lv = fit(have, s?.lv ?? 1), next = up(have, lv);
    // 这一档的说法都答对过了，就直接用上一档的，不重复问
    const at = next && a.variants.every((v, k) => v.off || v.lv !== lv || log.ok.includes(k)) ? next : lv;
    return { a, i, s, seen: log.seen, have, at, next: at === lv ? next : undefined };
  }).sort((x, y) => (x.s?.at ?? 0) - (y.s?.at ?? 0) || x.i - y.i);
  type Row = (typeof rows)[number];

  const used = new Set<string>();
  const take = (r: Row, lv: Level): QuickItem | undefined => {
    // 没出现过的在前，然后是最久没出现的
    const k = r.a.variants.map((v, n) => ({ n, v })).filter(({ n, v }) => !v.off && v.lv === lv && !used.has(`${r.a.id}:${n}`)).sort((x, y) => r.seen.indexOf(x.n) - r.seen.indexOf(y.n) || x.n - y.n)[0];
    if (!k) return;
    used.add(`${r.a.id}:${k.n}`);
    return { ask: r.a.id, variant: k.n, lv };
  };
  // 夹一句难一点的：先挑有没听过的说法的，再挑答得最稳的那个问题
  const novel = (r: Row) => (r.a.variants.some((v, n) => !v.off && v.lv === r.next && !r.seen.includes(n)) ? 1 : 0);
  const stretch = rows.filter((r) => r.next && (r.s?.streak ?? 0) >= 0).sort((x, y) => novel(y) - novel(x) || (y.s?.streak ?? 0) - (x.s?.streak ?? 0) || (y.s?.right ?? 0) - (x.s?.right ?? 0) || y.i - x.i)[0];
  const n = stretch ? 4 : 5, items: QuickItem[] = [];
  const main = stretch && rows.length > n ? rows.filter((r) => r !== stretch) : rows;
  for (const lower of [0, 1, 2, 3]) for (let more = true; more && items.length < n;) {
    more = false;
    for (const r of main) {
      const lv = lower ? r.have.filter((l) => l < r.at).at(-lower) : r.at;
      const it = lv && items.length < n ? take(r, lv) : undefined;
      if (it) { items.push(it); more = true; }
    }
  }
  const extra = stretch && take(stretch, stretch.next!);
  if (extra) items.splice(3, 0, extra);
  for (const r of rows) if (items.length < 3 && r.next) { const it = take(r, r.next); if (it) items.push(it); }
  if (items.length < 3) return null;
  // 不能写出问的是什么，那就是答案
  const names = new Set(items.map((x) => x.ask)), missed = rows.some((r) => names.has(r.a.id) && r.s && r.s.streak < 0);
  const why = missed ? '有上次没听出来的' : '';
  return { kind: 'quick', unit: unit.id, items: apart(items), why };
}

/* ---------- 自测 ---------- */
/** reach：可以出高一档的（这一组里听懂过） */
export function pickCheck(learn: Learn, unit: Unit, n: number, now: number, reach = true): Of<'check'> | null {
  const cur = levelAt(learn, unit.id, levelsIn(poolOf(unit.id, unit)));
  // 只出够得着的：最多比现在这一档高一档。今天做过的不再出
  const near = unit.tests.filter((t) => t.lv <= cur + (reach ? 1 : 0) && !(learn.tests[t.id] && dayNo(learn.tests[t.id].at) === dayNo(now)));
  const by = (f: (id: string) => boolean) => near.filter((t) => learn.tests[t.id] && f(t.id)).sort((a, b) => learn.tests[a.id].at - learn.tests[b.id].at);
  const fresh = near.filter((t) => !learn.tests[t.id]).sort((a, b) => Math.abs(a.lv - cur) - Math.abs(b.lv - cur) || a.lv - b.lv);
  const wrong = by((id) => !learn.tests[id].last);
  const xs = [...fresh, ...wrong].slice(0, n);
  xs.push(...by((id) => learn.tests[id].last).slice(0, n - xs.length));
  if (!xs.length) return null;
  const again = xs.filter((t) => wrong.includes(t)).length;
  const why = again === xs.length ? `上次答错的 ${again} 题，再听一次`
    : again ? `有 ${again} 道上次答错了`
      : fresh.length ? '没听过的说法，试试听不听得懂' : now - learn.tests[xs[0].id].at > 3 * DAY ? '都做过了，挑几道很久没做的' : '都做过了，再听几道';
  return { kind: 'check', unit: unit.id, tests: xs.map((t) => t.id), why };
}

/* ---------- 题库 ---------- */
/** again：一组里的第二批，没有新题和错题就不出了 */
export function pickBank(learn: Learn, unit: Unit, used: Set<string>, now: number, again: boolean): Of<'bank'> | null {
  const left = unit.bank.filter((b) => !used.has(b.id));
  const todo = left.filter((b) => !learn.bank[b.id]?.last).sort((a, b) => a.lv - b.lv);
  if (again && !todo.length) return null;
  const today = (b: BankItem) => (now - learn.bank[b.id].at < DAY / 2 ? 1 : 0);
  const slow = left.filter((b) => learn.bank[b.id]?.last).sort((a, b) => today(a) - today(b) || learn.bank[b.id].ms - learn.bank[a.id].ms);
  const xs = [...todo, ...slow].slice(0, 10);
  if (!xs.length) return null;
  const wrong = xs.filter((b) => learn.bank[b.id] && !learn.bank[b.id].last).length;
  const fresh = xs.filter((b) => !learn.bank[b.id]).length;
  const why = wrong ? (fresh ? `上次答错的 ${wrong} 题，加上 ${fresh} 题新的` : `上次答错的 ${wrong} 题，再来一次`)
    : fresh ? `新题，从「${xs.find((b) => !learn.bank[b.id])!.group}」开始` : `都做过了，再练反应慢的 ${xs.length} 题`;
  return { kind: 'bank', unit: unit.id, items: xs.map((b) => b.id), why };
}
