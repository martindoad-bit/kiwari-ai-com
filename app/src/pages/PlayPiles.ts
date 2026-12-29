/** 播放页上的难度（裁决 129）：现在放的是几档，他说「太难」「太简单」拨到几，段尾给不给「简单点」「难一点」，播放列表怎么分。规矩在 play/level.ts、play/list.ts，这里只照着摆。纯函数，测试在 PlayPiles.test.ts */
import { gradeOf, type Step } from '../grade';
import { turnTo, type Went } from '../play/level';
import { stepClips, stepIn, stepsFor, unitAt, type Source } from '../play/list';

/** 难度照哪一处算：一件事（'1.1'），随机播放的是整个地方（'s1'） */
export const keyAt = (src: Source | null, unit: string): string => (src?.by === 'mix' ? `s${src.scene}` : unit);

/** 正放着的这一段，跟他拨的那一档 */
export interface Now {
  /** 哪一处（keyAt） */ k: string;
  /** 这一段几档 */ hold: Step;
  /** 他拨在几档 */ want: Step;
  /** 拨在那儿，这一处放的其实是几档 */ got: Step;
  /** 这一处有哪几档，由易到难 */ has: Step[];
}
export function nowAt(k: string, clip: string, want: Step): Now | null { const got = stepIn(k, want); return got && { k, hold: gradeOf(clip), want, got, has: stepsFor(k) }; }
/** 他拨的那一档这儿没有，正放着的是退到的：要说出来。从单子上点了别的档的一段，是他自己挑的，不算 */
export const fellTo = ({ hold, want, got }: Now): Step | null => (got !== want && hold === got ? got : null);

/**
 * 「太难」「太简单」各拨到几档，都从听着的这一段算：最近的一档，这儿没有的跳过去。这儿没有更容易、更难的了，是 null，那个键不出：点了还是这几段，等于没反应。
 * 听着的是别的档的一段（从单子上点的）：他拨着的那一档已经在那一边了，就回那一档，不再多拨
 */
export function sidesOf({ hold, want, got, has }: Now): { easier: Step | null; harder: Step | null } {
  const down = has.filter((s) => s < hold).at(-1) ?? null, up = has.find((s) => s > hold) ?? null;
  return { easier: got < hold ? want : down, harder: got > hold ? want : up };
}

/** 段尾请他换一档。up 往难的走，写「难一点」；不然写「简单点」 */
export interface Turn { to: Step; up: boolean }
/** 一段放完，要不要请他换一档。拿的是哪一档的数，看 level.ts 的 turnTo；写的跟旁边「难度几」对不上的（听的是别的档的一段），不请 */
export function turnAt({ k, hold, want, got, has }: Now, went: Went): Turn | null {
  // 从单子上点了更难的一段，没听懂：下一段本来就回到容易些的，拨着的不用动
  if ((went.misses > 0 || went.wrong) && hold > got) return null;
  const to = turnTo({ step: want, steps: has, ...went }), real = to && stepIn(k, to); if (!to || !real) return null;
  const up = real > got; return (up ? real > hold : real < hold) ? { to, up } : null;
}
/** 段尾那一排两头的键：往容易的、往难的。lit 是请他换的，另一头就不出了；不然是他自己说「太难」「太简单」。刚没听懂、答错的，不摆「太简单」。
 * 只剩一头、又说反了的，整排不出：没听懂，这儿又没有更容易的，只剩「太简单」；最难的一档也听懂了，只剩「太难」。他想换，顶上的「难度 1」点得开 */
export interface Key { to: Step; lit: boolean }
export function keysAt(now: Now, went: Went): { easier: Key | null; harder: Key | null } {
  const { easier, harder } = sidesOf(now), own = (to: Step | null) => to && { to, lit: false }, lost = went.misses > 0 || went.wrong;
  // 听懂了，说的是拨着放的那一档；从单子上点的更难的一段，不算在里头
  const well = !lost && now.hold === now.got && (went.done || went.streak >= 2);
  if ((lost && !easier) || (well && !harder)) return { easier: null, harder: null };
  const turn = turnAt(now, went);
  if (turn) { const key = { to: turn.to, lit: true }; return turn.up ? { easier: null, harder: key } : { easier: key, harder: null }; }
  return { easier: own(easier), harder: lost ? null : own(harder) };
}
/** 这一段是不是这一处现在放的那一档：「连着答对几段」只数它们，在 2 档答对的，不能拿来说 3 档也听懂了 */
export const inStep = (k: string, want: Step) => { const got = stepIn(k, want); return (clip: string) => gradeOf(clip) === got; };

/** 播放列表里的一段：哪件事、几档。只有一档的，step 是 null，不写 */
export interface Group { unit: string; step: Step | null; ids: string[] }
/** 播放列表怎么分。接下来放的那张单子照旧，按事情分开；正放着的这件事，有几档摆几档，由易到难。unit 不写，就都只摆单子上的 */
export function groupsOf(src: Source | null, ids: string[], unit: string | null): Group[] {
  const all: Group[] = [];
  ids.forEach((id, i) => { const u = unitAt(src, ids, i), last = all.at(-1); if (last?.unit === u) last.ids.push(id); else all.push({ unit: u, step: null, ids: [id] }); });
  return all.flatMap((g) => {
    const has = stepsFor(g.unit), own = gradeOf(g.ids[0]); if (has.length < 2) return [g];
    return g.unit === unit ? has.map((s) => ({ unit: g.unit, step: s, ids: s === own ? g.ids : stepClips(g.unit, s) })) : [{ ...g, step: own }];
  });
}
