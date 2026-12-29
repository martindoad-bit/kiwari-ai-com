// 【系统：句子】一句怎么问：哪天问哪样、错了换哪样、选项怎么摆。纯函数。先读 docs/系统.md、docs/练到哪了.md。
/**
 * 会不会由机器判，由易到难，下一回比上一回少给一点提示：
 *   对方说的　学的当天：听了选意思，再补空（选项标读音）→ 补空，不标读音 → 听了选回答，没有中文 → 三样轮着来
 *   他要说的　学的当天：看中文选日文，再拼句 → 拼句，混进用不上的块 → 自己说出来 → 说两回，拼一回
 *   他收来的　听了选意思 → 补空，标读音 → 补空，不标 → 两样轮着来。前后文猜得出来的空（不是 sure 的），只当中间那一级，算不算会还是看听了选意思
 * 答对了往上一级，模糊了原地，错了往下掉。到了顶以后又错的，从不给读音的补空、混着块的拼句重新来。
 */
import { sentences } from '../copy';
import type { Mem, MemBox } from '../store';
import type { Line, Saying } from './data';
import type { Heard } from './own';
import type { All } from './plan';
import type { How, Opt, Q } from './q';
import { LOOSE, SAME } from './tables';
import { punch, shuffle } from './text';
import { tidy } from './wrong';

export interface AskOpts { /** 不方便出声：说出来的，换成拼句 */ quiet?: boolean }
/** 一种问法，提示给到哪。more：补空的选项标读音（不标的，揭晓以后才标）；拼句不混别的块 */
interface Rung { k: How; more?: true }
const STEPS: Record<'them' | 'me' | 'own', { up: Rung[]; top: Rung[]; /** 头一天就问过几级 */ day: number }> = {
  them: { up: [{ k: 'mean' }, { k: 'gap', more: true }, { k: 'gap' }, { k: 'back' }], top: [{ k: 'mean' }, { k: 'gap' }, { k: 'back' }], day: 2 },
  me: { up: [{ k: 'pick' }, { k: 'build', more: true }, { k: 'build' }, { k: 'say' }], top: [{ k: 'say' }, { k: 'build' }, { k: 'say' }], day: 2 },
  own: { up: [{ k: 'mean' }, { k: 'gap', more: true }, { k: 'gap' }], top: [{ k: 'mean' }, { k: 'gap' }], day: 1 },
};
const SOFT: (typeof STEPS)['own'] = { up: [{ k: 'mean' }, { k: 'gap' }], top: [{ k: 'mean' }], day: 1 };
const stepsOf = (l: Line | Heard) => (isLine(l) ? STEPS[l.side] : l.not.length && l.gap && !l.gap.sure ? SOFT : STEPS.own);
/** 到了顶又错的，掉回这一级 */
const FALL = 2;
/** 答过这几回，下一回该第几级。头一回答的是当天最容易的那样 */
const climb = (m: Pick<Mem, 'tries'> | undefined, day: number): number => (m?.tries ?? []).reduce((r, t, i) => (i === 0 ? Math.max(0, day - 3 + Math.min(3, t.g)) : t.g >= 3 ? r + 1 : t.g === 2 ? r : r > FALL ? FALL : Math.max(0, r - 1)), 0);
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
const can = (l: Line | Heard, k: How) => (k === 'back' ? isLine(l) && !!l.back : k === 'gap' ? !!l.gap : k === 'mean' ? l.not.length > 0 : isLine(l));
function make(l: Line | Heard, { k, more }: Rung, all: All, seed: string): Q {
  const id = l.id, s = `${seed}/${id}/${k}`, where = l.where ? { where: l.where } : {}, right = plain(l), q = (x: Ask): Q => ({ id, k, ask: sentences.ask[k], ...x }), pick = (opts: Opt[]) => shuffle(opts, s);
  if (k === 'mean') return q({ form: 'pick', hear: right, ...where, opts: pick([{ zh: tidyOf(l), right: true }, ...l.not.map((zh) => ({ zh }))]), right });
  if (k === 'gap') { const g = l.gap!, at = l.ja.indexOf(g.ja), text = punch(right, at, at + g.ja.length); const about = isLine(l) ? l.where : l.about; return q({ form: 'pick', hear: right, text, ...(about ? { where: about } : {}), opts: pick(g.opts.map((ja, i): Opt => ({ ja, ...(g.ruby[i] === ja ? {} : more ? { ruby: g.ruby[i] } : { full: { ja, ruby: g.ruby[i] } }), ...(i ? {} : { right: true }) }))), right }); }
  const line = l as Line;
  if (k === 'back') return q({ form: 'pick', hear: right, ...where, opts: pick([{ ...opt(line.back!.ok), right: true }, ...line.back!.ng.map(opt)]), right: plain(line.back!.ok), ex: right });
  if (k === 'pick') return q({ form: 'pick', zh: l.zh, ...where, opts: pick([{ ...opt(l), right: true }, ...others(line, all, s).map(opt)]), right });
  return q({ form: k, zh: l.zh, ...where, blocks: more ? line.blocks : mixed(line, s), right });
}
/** 错的意思去过省略号的，对的也去 */
const tidyOf = (l: Line | Heard) => (isLine(l) ? l.zh : tidy(l.zh));
const opt = (s: Saying): Opt => ({ ja: s.ja, ...(s.ruby ? { ruby: s.ruby } : {}), zh: s.zh });
const lineOf = (id: string, all: All): Line | Heard | undefined => (Object.hasOwn(all.lines, id) ? all.lines[id] : all.own?.lines[id]);
const calm = (r: Rung, o?: AskOpts): Rung => (r.k === 'say' && o?.quiet ? { k: 'build' } : r);

/** 复习到它，这回怎么问。没有这一句（自己收来的还没备好、考不了），是 null */
export function ask(id: string, all: All, box: MemBox, seed: string, opts?: AskOpts): Q | null {
  const l = lineOf(id, all); if (!l) return null;
  const { up, top, day } = stepsOf(l), ok = (r: Rung) => can(l, r.k), a = up.filter(ok), b = top.filter(ok), n = climb(box.items[id], day), r = n < a.length ? a[n] : b[(n - a.length) % b.length];
  return make(l, calm(r, opts), all, seed);
}
/** 答错了，换个问法再来：往容易的换。换不了的，还是那样，选项重新洗 */
export function again(q: { id: string; k: string }, all: All, seed: string): Q | null {
  const l = lineOf(q.id, all); if (!l || !Object.hasOwn(EASE, q.k)) return null; const r = EASE[q.k as How];
  return make(l, can(l, r.k) ? r : { k: q.k as How, more: true }, all, seed);
}
/** 一口气先学几句，再回头各问第二样。一组 20 题，正好十句问全 */
const BATCH = 5;
/** 学新的：每句当天问两样，最容易的在前。记进学习记录的是头一样，一天只认头一回 */
export function learn(ids: readonly string[], all: All, seed: string): Q[] {
  const ls = ids.flatMap((id) => (Object.hasOwn(all.lines, id) ? [all.lines[id]] : [])), out: Q[] = [];
  for (let i = 0; i < ls.length; i += BATCH) for (const n of [0, 1]) out.push(...ls.slice(i, i + BATCH).map((l) => make(l, STEPS[l.side].up[n], all, seed)));
  return out;
}
