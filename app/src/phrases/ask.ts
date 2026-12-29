// 【系统：句子】一句怎么问：哪天问哪样、错了换哪样、选项怎么摆。纯函数。先读 docs/系统.md、docs/练到哪了.md。
/**
 * 会不会由机器判，由易到难，下一回比上一回少给一点提示：
 *   对方说的　学的当天：听了选意思，再补空（选项标读音）→ 补空，不标读音 → 听了选回答，没有中文 → 三样轮着来
 *   他要说的　学的当天：看中文选日文，再拼句 → 拼句，混进用不上的块 → 自己说出来 → 说两回，拼一回
 *   他收来的　听了选意思 → 补空，标读音 → 补空，不标 → 两样轮着来。前后文猜得出来的空（不是 sure 的），只当中间那一级，算不算会还是看听了选意思
 *   他没说出来的（裁决 137）　看中文选日文 → 自己说出来，以后一直是说；没说出来的，下回从选的来
 *   又没听懂又没说出来的　一句一条，听和说各走各的级：先考刚没过的那样，过了换另一样，没过的还是它
 * 答对了往上一级，模糊了原地，错了往下掉。到了顶以后又错的，从不给读音的补空、混着块的拼句重新来。
 */
import { sentences } from '../copy';
import type { Mem, MemBox } from '../store';
import type { Line, Saying } from './data';
import { isSay, type Heard, type Lane } from './own';
import type { All } from './plan';
import type { How, Opt, Q } from './q';
import { LOOSE, SAME } from './tables';
import { punch, shuffle } from './text';
import { tidy } from './wrong';

export interface AskOpts { /** 不方便出声：说出来的，换成拼句 */ quiet?: boolean }
/** 一种问法，提示给到哪。more：补空的选项标读音（不标的，揭晓以后才标）；拼句不混别的块 */
interface Rung { k: How; more?: true }
interface Steps { up: Rung[]; top: Rung[]; /** 头一天就问过几级 */ day: number; /** 到了顶又错的，掉回哪一级。不写是 2 */ fall?: number }
const STEPS: Record<'them' | 'me' | 'own', Steps> = {
  them: { up: [{ k: 'mean' }, { k: 'gap', more: true }, { k: 'gap' }, { k: 'back' }], top: [{ k: 'mean' }, { k: 'gap' }, { k: 'back' }], day: 2 },
  me: { up: [{ k: 'pick' }, { k: 'build', more: true }, { k: 'build' }, { k: 'say' }], top: [{ k: 'say' }, { k: 'build' }, { k: 'say' }], day: 2 },
  own: { up: [{ k: 'mean' }, { k: 'gap', more: true }, { k: 'gap' }], top: [{ k: 'mean' }, { k: 'gap' }], day: 1 },
};
const SOFT: Steps = { up: [{ k: 'mean' }, { k: 'gap' }], top: [{ k: 'mean' }], day: 1 }, MOUTH: Steps = { up: [{ k: 'pick' }, { k: 'say' }], top: [{ k: 'say' }], day: 1, fall: 0 };
type Tries = Mem['tries'];
/** 自己收来的，两样都要考的，这回考哪样 */
function laneOf(l: Heard, tries: Tries): Lane {
  const ear = l.not.length > 0 || !!l.gap; if (!l.said || !ear) return l.said ? 'say' : 'ear'; if (l.first) return l.first;
  const t = tries.at(-1); if (!t) return 'ear'; return isSay(t.k) === (t.g === 1) ? 'say' : 'ear';
}
/** 答过这几回，下一回该第几级。头一天答的是最容易的那几样；当天后面那样答得更差的，也记着一笔（裁决 138）：下回还从那一样来 */
const climb = (tries: Tries, { day, fall = 2 }: Steps): number => tries.reduce((r, t, i) => (i === 0 ? Math.max(0, day - 3 + Math.min(3, t.g)) : t.day === tries[0].day ? Math.max(0, t.g === 1 ? r - 1 : Math.min(r, day - 1)) : t.g >= 3 ? r + 1 : t.g === 2 ? r : r > fall ? fall : Math.max(0, r - 1)), 0);
/** 答错了，这一组里换成哪样再来 */
const EASE: Record<How, Rung> = { back: { k: 'gap', more: true }, gap: { k: 'mean' }, mean: { k: 'gap', more: true }, say: { k: 'build', more: true }, build: { k: 'pick' }, pick: { k: 'build', more: true } };

/* ---------- 选项 ---------- */
const plain = ({ ja, ruby, kana, zh, recording }: Saying): Saying => ({ ja, kana, zh, ...(ruby ? { ruby } : {}), ...(recording ? { recording } : {}) });
const isAsk = (s: Saying) => /[？?]$/.test(s.ja);
/** 看中文选日文，三个错的：同一组、同一边的。问还是答要一样，长短差不多。一组里不够的，从挨着的组补 */
function others(l: Line, all: All, seed: string): Line[] {
  const home = all.groups.findIndex((g) => g.lines.includes(l.id)), near = all.groups.map((g, i) => ({ g, d: Math.abs(i - home) })).sort((a, b) => a.d - b.d), out: Line[] = [];
  for (const { g } of near) {
    if (out.length >= 3) break;
    const xs = g.lines.flatMap((id) => (id !== l.id && all.lines[id]?.side === l.side && !SAME.some((p) => p.includes(id) && p.includes(l.id)) ? [all.lines[id]] : []));
    out.push(...shuffle(xs, `${seed}/${g.id}`).map((x) => ({ x, s: (isAsk(x) === isAsk(l) ? 0 : 1) + Math.abs(x.ja.length - l.ja.length) / 40 })).sort((a, b) => a.s - b.s).slice(0, 3 - out.length).map((y) => y.x));
  }
  return out;
}
/** 几块，再混两块用不上的：挖空那三个错的词，换进同一块里 */
function mixed(l: Line, seed: string): string[] {
  const i = l.blocks.findIndex((b) => b.includes(l.gap.ja)); if (i < 0) return l.blocks;
  return [...l.blocks, ...shuffle(l.gap.opts.slice(1).filter((o) => !LOOSE[l.id]?.includes(o)), seed).map((o) => l.blocks[i].replace(l.gap.ja, o)).filter((b) => !l.blocks.includes(b)).slice(0, 2)];
}

/* ---------- 一道题 ---------- */
type Ask = Omit<Q, 'id' | 'k' | 'ask'>;
const isLine = (l: Line | Heard): l is Line => 'side' in l;
/** 这一句能问哪几样 */
const can = (l: Line | Heard, k: How): boolean => (k === 'back' ? isLine(l) && !!l.back : k === 'gap' ? !!l.gap : k === 'mean' ? l.not.length > 0 : isLine(l) || (k === 'pick' ? !!l.said?.not.length : k === 'say' && !!l.said));
function make(l: Line | Heard, { k, more }: Rung, all: All, seed: string): Q {
  const id = l.id, s = `${seed}/${id}/${k}`, where = l.where ? { where: l.where } : {}, right = plain(l), q = (x: Ask): Q => ({ id, k, ask: sentences.ask[k], ...x }), pick = (opts: Opt[]) => shuffle(opts, s);
  // 他自己收来的，问的时候没给场合的（说破了），揭晓以后给
  const after = (shown?: string) => (!isLine(l) && l.scene && l.scene !== shown ? { note: l.scene } : {});
  if (k === 'mean') return q({ form: 'pick', hear: right, ...where, opts: pick([{ zh: tidyOf(l), right: true }, ...l.not.map((zh) => ({ zh }))]), right, ...after(l.where) });
  if (k === 'gap') { const g = l.gap!, at = l.ja.indexOf(g.ja), text = punch(right, at, at + g.ja.length); const about = isLine(l) ? l.where : l.about; return q({ form: 'pick', hear: right, text, ...(about ? { where: about } : {}), opts: pick(g.opts.map((ja, i): Opt => ({ ja, ...(g.ruby[i] === ja ? {} : more ? { ruby: g.ruby[i] } : { full: { ja, ruby: g.ruby[i] } }), ...(i ? {} : { right: true }) }))), right, ...after(about) }); }
  // 他没说出来的。说的题也带着选项：不方便出声的时候，改成选（没有拆好的块，拼不了）
  if (!isLine(l)) { const { where: at, not } = l.said!, opts = pick([{ ...opt(l), right: true }, ...not.map(opt)]); return q({ form: k === 'pick' ? 'pick' : 'say', zh: l.zh, ...(at ? { where: at } : {}), ...(not.length ? { opts } : {}), right }); }
  const line = l;
  if (k === 'back') return q({ form: 'pick', hear: right, ...where, opts: pick([{ ...opt(line.back!.ok), right: true }, ...line.back!.ng.map(opt)]), right: plain(line.back!.ok), ex: right });
  if (k === 'pick') return q({ form: 'pick', zh: l.zh, ...where, opts: pick([{ ...opt(l), right: true }, ...others(line, all, s).map(opt)]), right });
  return q({ form: k, zh: l.zh, ...where, blocks: more ? line.blocks : mixed(line, s), right });
}
/** 错的意思去过省略号的，对的也去 */
const tidyOf = (l: Line | Heard) => (isLine(l) ? l.zh : tidy(l.zh));
const opt = (s: Saying): Opt => ({ ja: s.ja, ...(s.ruby ? { ruby: s.ruby } : {}), zh: s.zh });
const lineOf = (id: string, all: All): Line | Heard | undefined => (Object.hasOwn(all.lines, id) ? all.lines[id] : all.own?.lines[id]);
/** 不方便出声：200 句里的拼句，他自己的只选。选都选不了的，这回不问，是 null */
const calm = (l: Line | Heard, r: Rung, o?: AskOpts): Rung | null => (r.k !== 'say' || !o?.quiet ? r : isLine(l) ? { k: 'build' } : can(l, 'pick') ? { k: 'pick' } : null);

/** 复习到它，这回怎么问。没有这一句（自己收来的还没备好、考不了），是 null */
export function ask(id: string, all: All, box: MemBox, seed: string, opts?: AskOpts): Q | null {
  const l = lineOf(id, all); if (!l) return null;
  const tries = Object.hasOwn(box.items, id) ? box.items[id].tries : [], lane = isLine(l) ? null : laneOf(l, tries), steps = isLine(l) ? STEPS[l.side] : lane === 'say' ? MOUTH : l.not.length && l.gap && !l.gap.sure ? SOFT : STEPS.own;
  const ok = (r: Rung) => can(l, r.k), a = steps.up.filter(ok), b = steps.top.filter(ok), n = climb(lane ? tries.filter((t) => isSay(t.k) === (lane === 'say')) : tries, steps), r = calm(l, n < a.length ? a[n] : b[(n - a.length) % b.length], opts);
  return r && make(l, r, all, seed);
}
/** 答错了，换个问法再来：往容易的换。换不了的，还是那样，选项重新洗 */
export function again(q: { id: string; k: string }, all: All, seed: string): Q | null {
  const l = lineOf(q.id, all); if (!l || !Object.hasOwn(EASE, q.k)) return null; const r = EASE[q.k as How];
  // 他自己的没有拆好的块：没说出来的改成选；选错了的，还是选，洗过再来
  return make(l, can(l, r.k) ? r : can(l, 'pick') && isSay(q.k) ? { k: 'pick' } : { k: q.k as How, more: true }, all, seed);
}
/** 一口气先学几句，再回头各问第二样。一组 20 题，正好十句问全 */
const BATCH = 5;
/** 学新的：每句当天问两样，最容易的在前。两样都记，差的那回算数（裁决 138，记忆曲线的 next） */
export function learn(ids: readonly string[], all: All, seed: string): Q[] {
  const ls = ids.flatMap((id) => (Object.hasOwn(all.lines, id) ? [all.lines[id]] : [])), out: Q[] = [];
  for (let i = 0; i < ls.length; i += BATCH) for (const n of [0, 1]) out.push(...ls.slice(i, i + BATCH).map((l) => make(l, STEPS[l.side].up[n], all, seed)));
  return out;
}
