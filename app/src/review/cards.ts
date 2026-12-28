// 【系统：记忆｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/** 复习里的一样东西：放进来、拿掉、答一次、排下次哪天。纯函数，规则见 docs/产品设计.md 第 3 节 */
import { dayNo } from '../engine/day';
import type { Asked, Card, From, Learn, Line, Note, Pace, Tried } from '../types';
import { isPhrase } from './small';
import { SOLE } from './sole';
import { askAt, mineAt } from './turns';

export const noteKey = (id: string) => `n:${id}`, clipKey = (id: string) => `c:${id}`, askKey = (id: string) => `q:${id}`, lineKey = (clip: string, line: number) => `m:${clip}/${line}`;
/** 一问的答法，说的：第几句照 steps/ask.ts 的 repliesOf（各种问法自带的从 100 往后排）。跟听的 q: 分开记，各排各的日子 */
export const replyKey = (ask: string, i: number) => lineKey(`${ask}/r`, i);
/** 「换你说」里他说的一句，选对选错都记在这张卡上：就是对话里的那一句。跟「你要怎么说」「怎么答」里一字不差的，一起排日子（topicOf）；答的时候要带上日文 */
export const turnKey = lineKey;
/** 拆开一个键。m 的最后一段是第几句：m:1.1-01/3、m:1.4-say/0、m:1.1-Q1/r/2 */
export const idOf = (key: string) => key.slice(2);
/** 收藏的编号是 z: 开头的：只写了中文，日文以后再补（pages/ReviewOwn.ts 的 addBare）。日文那一格里先放着中文，不能当日文用：不考、不念、不导出 */
export const zhOnly = (id: string): boolean => id.startsWith('z:');
export const spotOf = (key: string): { clip: string; line: number } => { const i = key.lastIndexOf('/'); return { clip: key.slice(2, i), line: Number(key.slice(i + 1)) || 0 }; };

/** 过了第几关以后隔几天再来。最后一个是抽查，一直是它 */
export const WAIT = [1, 3, 7, 21, 60];
/** 听的、换不出样子的一句：再来还是那段录音，来勤了是背下来的 */
const PLAIN = [1, 7, 21, 60, 60];
/** 店里的套话（いらっしゃいませ）：陪一次，过了就 60 天以后 */
const PHRASE = [1, 60, 60, 60, 60];
export const TOP = WAIT.length - 1;
/** 隔这么久才来的，是抽查 */
export const RARE = 60;
/** 每样东西留最近这么多次 */
const MOST = 40;

/* ---------- 哪几样其实是同一件 ---------- */
const books = new WeakMap<Note[], Map<string, Note>>();
export function noteOf(learn: Learn, key: string): Note | undefined {
  let m = books.get(learn.book); if (!m) books.set(learn.book, m = new Map(learn.book.map((n) => [n.id, n])));
  return m.get(idOf(key));
}
/** 「1.1-Q1」这样的，是问法，不是对话 */
const isAsk = (place: string) => /-Q\d+$/.test(place);
/** 这一句说的是哪件事：在问的就是那一问，不在问的就是这一句 */
const lineTopic = (clip: string, line: number) => (isAsk(clip) ? clip : askAt(clip, line) ?? `${clip}/${line}`);
const isSaid = (key: string) => key[0] === 'm' && /(-say|\/r)$/.test(spotOf(key).clip);
/** 听的、换不出样子的一句：不属于哪一问，也不是报价钱（那个换别处的价）。放的永远是同一段录音 */
export function isPlain(learn: Learn, key: string): boolean {
  const n = key[0] === 'n' ? noteOf(learn, key) : undefined; if (key[0] !== 'm' && n?.kind !== 'line') return false;
  const { clip, line } = n ? n.from : spotOf(key), topic = topicOf(learn, key); if (isAsk(topic) || topic.startsWith(SAID) || /(-say|\/r)$/.test(clip) || (clip && mineAt(clip, line)) || (n?.own && !n.id.startsWith('o:'))) return false;
  return !/\d円/.test(n?.from.ja ?? learn.cards[key]?.ja ?? '');
}
/** 这一样，过了第几关隔几天 */
export const waitsOf = (learn: Learn, key: string): number[] => (!isPlain(learn, key) ? WAIT : isPhrase(noteOf(learn, key)?.from.ja ?? learn.cards[key]?.ja ?? '') ? PHRASE : PLAIN);
/** 去了标点的一句 */
export const bare = (s: string) => s.replace(/[\s\u200b、。？?！!・…ー〜～]/g, '');
/** 他要说的 ／ 对方说的，不属于哪一问的一句 */
const SAID = 's=', HEARD = 'e=', isLine = (topic: string) => topic.startsWith(SAID) || topic.startsWith(HEARD);
/**
 * 收藏的「袋ご利用ですか」、按过没听懂的那句、练过的「要不要袋子」，是同一件事：一组里只来一次，一起排日子。
 * 不属于哪一问的，一字不差就是同一句：「現金で」在「怎么答」里、「你要怎么说」里、对话里都有，不分成三张卡轮着来
 */
export function topicOf(learn: Learn, key: string): string {
  if (key[0] === 'q') return idOf(key);
  const n = key[0] === 'n' ? noteOf(learn, key) : undefined; if (key[0] !== 'm' && !(n?.kind === 'line' && n.from.clip)) return key;
  const { clip, line } = n ? n.from : spotOf(key), topic = lineTopic(clip, line), ja = n ? bare(n.from.ja) : learn.cards[key]?.ja;
  return !ja || isAsk(topic) ? topic : `${/(-say|\/r)$/.test(clip) || mineAt(clip, line) ? SAID : HEARD}${ja}`;
}
/** 哪件事下面有哪几样。同一份记录只理一次 */
const heaps = new WeakMap<Learn['cards'], { book: Note[]; by: Map<string, string[]> }>();
function under(learn: Learn, topic: string): string[] {
  let h = heaps.get(learn.cards);
  if (h?.book !== learn.book) { heaps.set(learn.cards, h = { book: learn.book, by: new Map() }); for (const k of Object.keys(learn.cards)) { const t = topicOf(learn, k), xs = h.by.get(t); if (xs) xs.push(k); else h.by.set(t, [k]); } }
  return h!.by.get(topic) ?? [];
}
/** 跟着一起排的几样。他自己收藏的两句，哪怕问的是同一件事，也各排各的；一字不差的，还是一句 */
export function twins(learn: Learn, key: string): string[] {
  const t = topicOf(learn, key); return t === key ? [] : under(learn, t).filter((k) => k !== key && (isLine(t) || !(k[0] === 'n' && key[0] === 'n')));
}

/* ---------- 哪天过了、哪天没过、是哪一句 ---------- */
/** 听的 ／ 说的 ／ 词 */
export type Lane = 'ear' | 'say' | 'word';
const LANE: Partial<Record<Asked, Lane>> = { say: 'say', talk: 'say', word: 'word' };
/** 这一次考的是听、说还是词。以前的记录没写考什么：词就是词，他要说的就是说 */
function laneOf(learn: Learn, key: string, t: Pick<Tried, 'kind'>): Lane {
  if (t.kind) return LANE[t.kind] ?? 'ear'; const n = key[0] === 'n' ? noteOf(learn, key) : undefined; if (n && n.kind !== 'line') return 'word';
  const at = n ? n.from : key[0] === 'm' ? spotOf(key) : null; return key[0] === 'c' || (at?.clip && (/(-say|\/r)$/.test(at.clip) || mineAt(at.clip, at.line))) ? 'say' : 'ear';
}
/** 这一次放的、说的是哪一句：「1.1-01/3」对话里的，「1.1-Q1/2」一种问法，「1.1-Q1/r/2」「1.7-say/3」他要说的。说不上来是 null */
export function placeOf(learn: Learn, key: string, t: Pick<Tried, 'at' | 'v' | 'kind'>): string | null {
  if (t.at) return t.at; if (key[0] === 'c') return null;
  const n = key[0] === 'n' ? noteOf(learn, key) : undefined, own = key[0] === 'm' ? idOf(key) : n?.from.clip ? `${n.from.clip}/${n.from.line}` : null;
  if (t.kind === 'say') return own;
  const ask = topicOf(learn, key); return t.v !== undefined && isAsk(ask) ? `${ask}/${t.v}` : own ?? learn.cards[key]?.src ?? null;
}
/** 认的是哪样：词是这个词；一字不差的几句是一句；别的，就是放的那一句 */
const sameAs = (learn: Learn, key: string, lane: Lane, line: string | null): string | null => { const topic = topicOf(learn, key), n = key[0] === 'n' ? noteOf(learn, key) : undefined; return lane === 'word' ? key : isLine(topic) && line === (n ? `${n.from.clip}/${n.from.line}` : idOf(key)) ? topic : line; };
/** 练过的一天里头，一次一次的，照先后。同一件事的几样合起来 */
interface Once { t: Tried; lane: Lane; /** 认的是哪样：一句；词是这个词，换到哪句里都是它 */ at: string | null; /** 放的是哪一句 */ line: string | null; /** 那天的第几次 */ n: number }
/** 今天在别的卡上也练过这件事：这一次排在第几。只有一张卡的，照先后就知道，不写 */
const nthOf = (learn: Learn, key: string, today: number): { nth?: number } => (under(learn, topicOf(learn, key)).some((k) => k !== key && learn.cards[k].tried.some((t) => t.day === today)) ? { nth: whole(learn, key).filter((x) => x.t.day === today).length } : {});
const all = (learn: Learn, key: string): Once[] => oncesIn(learn, [key, ...twins(learn, key)]);
/** 这件事底下所有的卡，他收藏的几句也合起来：排日子各排各的，可哪一句懂没懂过，只有一个说法 */
const whole = (learn: Learn, key: string): Once[] => oncesIn(learn, [key, ...under(learn, topicOf(learn, key)).filter((k) => k !== key)]);
const oncesIn = (learn: Learn, keys: string[]): Once[] => keys.flatMap((k) => (learn.cards[k]?.tried ?? []).map((t, i, xs): Once => { const lane = laneOf(learn, k, t), line = placeOf(learn, k, t); return { t, lane, at: sameAs(learn, k, lane, line), line, n: t.nth ?? i - xs.findIndex((y) => y.day === t.day) }; })).sort((a, b) => a.t.day - b.t.day || a.n - b.n);
/** ask 这一问练过的每一次，收藏的那张、练过的那张合起来。一句里问了两件的，只要放的是这一问的 */
export const triesOf = (learn: Learn, key: string, ask: string): Tried[] => (topicOf(learn, key) === ask ? whole(learn, key) : [...all(learn, key).filter((x) => x.line?.startsWith(`${ask}/`)), ...under(learn, ask).flatMap((k, i) => (i ? [] : all(learn, k)))].sort((a, b) => a.t.day - b.t.day)).map((x) => x.t);
/** 同一段录音，这么多天里最多放几次来考他 */
const SPAN = 30;
export const OFTEN = 5;
const counts = new WeakMap<Learn['cards'], { day: number; by: Map<string, number> }>();
/** 哪一句，最近三十天考过几次听的（词在的那句也算）。place 的写法同 placeOf */
export function playsOf(learn: Learn, place: string, today: number): number {
  let c = counts.get(learn.cards);
  if (c?.day !== today) { counts.set(learn.cards, c = { day: today, by: new Map() }); for (const k of Object.keys(learn.cards)) for (const t of learn.cards[k].tried) { if (t.day <= today - SPAN || laneOf(learn, k, t) === 'say') continue; const at = placeOf(learn, k, t); if (at) c.by.set(at, (c.by.get(at) ?? 0) + 1); } }
  return c!.by.get(place) ?? 0;
}
/** 永远是同一段录音的（听的、换不出样子的，和他要说的一句），三十天里来过几次。一字不差的几处合起来算 */
export const timesOf = (learn: Learn, key: string, today: number): number => (isLine(topicOf(learn, key)) || isPlain(learn, key) || isSaid(key) ? all(learn, key).filter((x) => x.t.day > today - SPAN).length : 0);
/** 来够了：先歇着，等空出来 */
export const isFull = (learn: Learn, key: string, today: number): boolean => timesOf(learn, key, today) >= OFTEN;
/** 最近练的那天没过。一天里只要没过过一次，那天就不算过——当组补对了，明天还得再来一回 */
export function stuck(learn: Learn, key: string): boolean { const xs = all(learn, key), day = xs.at(-1)?.t.day; return xs.some((x) => x.t.day === day && !x.t.ok); }

/** 一句：最近那天过了没有；以前哪天没过 */
export interface Told { at: string; lane: Lane; /** 放的是哪一句 */ line: string | null; /** 没过的那次考的是什么 */ kind?: Asked; /** 没过的那次是三句里选一句，不是自己说的 */ pick?: boolean; /** 没过的：连着错了几次 */ times: number; ok: boolean; day: number; /** 没过的那天，后来这一句自己又对了：小签照最后一回写，日子还照没过的排 */ mended?: boolean; /** 过了的：上一回没过是哪天。从来没错过的没有 */ was?: number; /** 说的，又对了的那次（换了一天的、当天的都算）：自己说出来的 true，三句里选对的 false。没有那一次的不写 */ aloud?: boolean }
/** 听懂了他在说什么，只是没答对（はい还是いえ、该怎么回）：不说他「没听懂」。三句里选错了一句的，也是没答对：没让他自己说，不说他「没说出来」 */
export const answered = (x: Pick<Told, 'lane' | 'kind' | 'pick'>): boolean => (x.lane === 'say' ? !!x.pick : x.lane === 'ear' && (x.kind === 'yes' || x.kind === 'reply'));
/** 又对了，叫什么：听懂了 ／ 说出来了 ／ 认识了 ／ 答对了（wrong）。说的看又对了的那次：自己说出来的才写说出来了，三句里选对的写答对了；没有那一次、换着说法两天没错才算过的，看以前是怎么没过的。本子的小签和「会了的」都用它 */
export const wonAs = (x: Pick<Told, 'lane' | 'kind' | 'pick' | 'aloud'>): Lane | 'wrong' => (x.aloud === undefined ? answered(x) : !x.aloud) ? 'wrong' : x.lane;
/** 上次碰到它的那天（今天不算），按过「没听懂」：是哪天。没按过的是 0。后来当天听懂了的也算：那天按过，今天就该来 */
export function pressed(learn: Learn, key: string, today: number): number { const xs = whole(learn, key).filter((x) => x.t.day < today), day = xs.at(-1)?.t.day ?? 0; return xs.some((x) => x.t.day === day && x.t.kind === 'hear' && !x.t.ok) ? day : 0; }
/** 说的，是三句里选的，没让他自己说 */
const chosen = (lane: Lane, t: Pick<Tried, 'how'>): boolean => lane === 'say' && t.how === 'pick';
/** 他练过的每一句，各是各的：同一问的两种说法，一句懂了不算另一句懂了 */
export function toldOf(learn: Learn, key: string): Told[] {
  const by = new Map<string, Told>(), word = isWord(learn, key);
  const mark = (lane: Lane, at: string, line: string | null, t: Tried) => {
    const id = `${lane} ${at}`, had = by.get(id), base = { at, lane, line, day: t.day };
    // 三句里选对，不等于说得出口：自己没说出来的那句，要自己说出来了才算，选对选错都不动它
    if (chosen(lane, t) && had && !had.ok && !had.pick) return;
    if (!t.ok) { const { mended: _, pick: __, aloud: ___, ...same } = had ?? {} as Told, pick = t.how === 'pick' ? { pick: true } : {}; by.set(id, had && !had.ok && had.day === t.day ? { ...same, ...pick, times: had.times + 1 } : { ...pick, ...base, ok: false, times: (had && !had.ok ? had.times : 0) + 1, ...(t.kind ? { kind: t.kind } : {}) }); return; }
    // 没过的那天，后来再对也不算；换一天对了才算
    // 同一天里先选对、后来又自己说出来了的，算说出来了
    const aloud = lane === 'say' ? { aloud: !chosen(lane, t) || (!!had?.aloud && had.day === t.day) } : {};
    if (!had) by.set(id, { ...base, ok: true, times: 0 }); else if (had.ok) { if (had.was !== undefined && had.day === t.day) by.set(id, { ...had, ...aloud }); } else by.set(id, t.day > had.day ? { ...base, ok: true, times: 0, was: had.day, ...(had.kind ? { kind: had.kind } : {}), ...(had.pick ? { pick: true } : {}), ...aloud } : { ...had, mended: true, ...aloud });
  };
  for (const { t, lane, at, line } of whole(learn, key)) {
    if (at) mark(lane, at, line, t);
    // 词在一句话里听懂了，这个词也算认识了
    if (word && t.ok && lane === 'ear' && by.has(`word ${key}`)) mark('word', key, line, t);
  }
  return [...by.values()];
}
const isWord = (learn: Learn, key: string): boolean => { const n = key[0] === 'n' ? noteOf(learn, key) : undefined; return !!n && n.kind !== 'line'; };
/** 哪几天练得一句没错。aloud：只在三句里选过的那天不算 */
function cleanDays(learn: Learn, key: string, aloud = false): number[] { const by = new Map<number, boolean>(), real = new Set<number>(); for (const { t, lane } of whole(learn, key)) { by.set(t.day, (by.get(t.day) ?? true) && t.ok); if (!chosen(lane, t)) real.add(t.day); } return [...by].flatMap(([d, ok]) => (ok && (!aloud || real.has(d)) ? [d] : [])); }
/** 说出来过、选对过、听懂过几天。中间错过的那天不算 */
export const goodDays = (learn: Learn, key: string): number => cleanDays(learn, key).length;
/** 换着说法考了这么多天都没再错，以前那一句也算过了 */
const ENOUGH = 2;
/**
 * 没过过的每一句，现在怎么样了，只有两样：还没过（在本子里），过了（在「会了的」最上面）。没有第三样：离开本子的那一刻就进「会了的」，哪头都找不到，他会问「我没懂的那句呢」。
 * won 是哪天过的：它自己换一天对了；这一问开了花；换着说法考，又有两天一句没错。
 */
export function fateOf(learn: Learn, key: string): (Told & { won?: number })[] {
  const xs = toldOf(learn, key).filter((x) => !x.ok || x.was !== undefined); if (!xs.length) return xs;
  const known = learn.blooms[topicOf(learn, key)] ?? -1, days = cleanDays(learn, key), aloud = cleanDays(learn, key, true);
  return xs.map((x) => { if (x.ok) return { ...x, won: x.day }; const good = x.lane === 'say' && !x.pick ? aloud : days, ends = [known > x.day ? known : undefined, good.filter((d) => d > x.day)[ENOUGH - 1]].filter((d): d is number => d !== undefined); return ends.length ? { ...x, won: Math.min(...ends) } : x; });
}
/** 到现在还没过的几句，最近没过的在前 */
export const openOf = (learn: Learn, key: string): Told[] => fateOf(learn, key).filter((x) => x.won === undefined).sort((a, b) => b.day - a.day);
/** 本子里摆的几句：还没过的，和今天刚过的——过了的今天还在，小签当场换成「听懂了」，明天才拿走。不然他做完回来，那几句一下子不见了 */
export const shownOf = (learn: Learn, key: string, today: number): Told[] => fateOf(learn, key).flatMap((x): Told[] => (x.won === undefined ? [x] : x.ok && x.won === today ? [{ ...x, mended: true }] : [])).sort((a, b) => b.day - a.day);
/** 最后一回也没过的几句：后来补上了的（哪怕换了个说法），首页、「听过的」不再说「没听懂」「没说出来」，日子照旧排。听的、说的各看各的；词听懂了也算认识 */
export function lackOf(learn: Learn, key: string): Told[] {
  const open = openOf(learn, key); if (!open.length) return open;
  const last = new Map<Lane, boolean>(); for (const { t, lane } of whole(learn, key)) { last.set(lane, t.ok); if (lane === 'ear' && isWord(learn, key) && t.ok) last.set('word', true); }
  return open.filter((x) => !last.get(x.lane));
}
/** 同一句连着错了这么多次，下回换别的说法、换一种考法：再拿它来，认的是选项，不是话。换过一回，再回来考它——今天「再来一组」的也一样：老是换着来，那一句今天就一直没机会答对，本子里的小签也就换不了 */
const TIRED = 2;
export const tired = (learn: Learn, key: string, x: Told, today: number): boolean => { const last = whole(learn, key).at(-1); return x.times >= TIRED && last?.t.day === x.day && !(x.day === today && last.at !== x.at); };
/** 这一句上次（不是今天）没过，今天还没练过：答对了，才说得上「上次没听懂，今天听懂了」 */
export const missedBefore = (learn: Learn, key: string, at: string | null, lane: Lane, today: number): boolean => toldOf(learn, key).some((x) => x.at === sameAs(learn, key, lane, at) && x.lane === lane && !x.ok && x.day < today && !answered(x));

/** 这一句他以前（不算今天）哪天说出来过、选对过：一字不差的几处都算。ja 是这一句的日文；不写，就只认这一处记着的那句 */
export function saidBefore(learn: Learn, key: string, today: number, ja?: string): boolean {
  const topics = new Set([topicOf(learn, key), ...(ja ? [SAID + bare(ja)] : [])]);
  return [...topics].some((t) => oncesIn(learn, under(learn, t)).some((x) => x.lane === 'say' && x.t.ok && x.t.day < today));
}
/** 今天练它的时候，是不是正好到了日子。没有另外记，照它现在排在哪天倒着算：没到日子自己多练的，日子不动（plan） */
export function cameDue(learn: Learn, key: string, today: number): boolean {
  const c = learn.cards[key], xs = all(learn, key).map((x) => x.t), now = xs.filter((t) => t.day === today), past = xs.filter((t) => t.day < today), last = past.at(-1)?.day; if (!now.length) return false;
  if (last === undefined) return dayNo(c.at) < today;
  const waits = waitsOf(learn, key), good = now.every((t) => t.ok); if (good && c.due !== today + waits[c.step]) return false;
  // 上次没过的：歇几天，看的是那天以前连着几天没过（plan）；听的时候按的「没听懂」、那天先过了后来又错的，都是第二天就来
  const then = past.filter((t) => t.day === last); if (then.some((t) => !t.ok)) return last + (then[0].ok || then.some((t) => !t.ok && t.how === 'self' && t.kind === 'hear') ? 1 : rest(past.filter((t) => t.day < last))) <= today;
  // 过了的往前走了一关，没过的退了一步
  return last + waits[good ? Math.max(0, c.step - 1) : Math.min(TOP, now[0].ok ? c.step : c.step + 1)] <= today;
}

/* ---------- 进来、拿掉 ---------- */
const set = (learn: Learn, key: string, c: Card): Learn => ({ ...learn, cards: { ...learn.cards, [key]: c } });
const live = ({ off: _, ...c }: Card): Card => c;
const fresh = (from: From, now: number): Card => ({ from, at: now, step: 0, due: dayNo(now) + 1, tried: [] });
/** 放进复习，明天来。已经在里面的不动；点过「不用再问」的，再放一次就回来 */
export function put(learn: Learn, key: string, from: From, now: number): Learn {
  const c = learn.cards[key];
  // 一字不差的那句已经在练了，跟着它排
  if (!c) { const l = set(learn, key, fresh(from, now)), kin = isLine(topicOf(l, key)) ? twins(l, key).find((k) => l.cards[k].tried.length) : undefined; return kin ? set(learn, key, { ...l.cards[key], step: l.cards[kin].step, due: l.cards[kin].due }) : l; }
  return c.off ? set(learn, key, { ...live(c), from, due: Math.max(c.due, dayNo(now) + 1) }) : learn;
}
/** 收藏拿掉时一起拿掉 */
export function take(learn: Learn, key: string): Learn {
  if (!learn.cards[key]) return learn;
  const { [key]: _, ...cards } = learn.cards; return { ...learn, cards };
}
/** 不用再问 ／ 放回来。同一件事的几样一起 */
export function mute(learn: Learn, key: string, now: number, on = true): Learn {
  const cards = { ...learn.cards };
  for (const k of [key, ...twins(learn, key)]) if (cards[k]) cards[k] = on ? { ...cards[k], off: now } : live(cards[k]);
  return { ...learn, cards };
}

/* ---------- 答了一次 ---------- */
/** 太多了就丢掉最早的。每一句最后那回没过、和它后来头一回过的，不丢：丢了，那一句就两头都找不到了 */
function trim(learn: Learn, key: string): Learn {
  const c = learn.cards[key], more = c.tried.length - MOST; if (more <= 0) return learn;
  const need = new Set<number>(), miss = new Map<string, { i: number; day: number }>(), won = new Map<string, number>();
  c.tried.forEach((t, i) => { const id = `${laneOf(learn, key, t)} ${placeOf(learn, key, t)}`, had = miss.get(id); if (!t.ok) { miss.set(id, { i, day: t.day }); won.delete(id); } else if (had && t.day > had.day && !won.has(id)) won.set(id, i); });
  for (const { i } of miss.values()) need.add(i); for (const i of won.values()) need.add(i);
  let left = more; return set(learn, key, { ...c, tried: c.tried.filter((_, i) => need.has(i) || left-- <= 0) });
}
/** 没过明天来，连着两天没过也是明天来（裁决 122：歇着跟答对的一样久，说不过去）；连着三天没过，歇三天；再没过，歇七天、十四天。天天拿它来，记住的是录音和选项，不是话 */
const REST = [1, 1, 3, 7, 14];
function rest(tried: Tried[]): number { const days = [...new Set(tried.map((t) => t.day))].reverse(); let n = 0; while (n < days.length && tried.some((t) => t.day === days[n] && !t.ok)) n++; return REST[Math.min(n, REST.length - 1)]; }
/** 答完以后在第几关、哪天再来。waits：过了第几关隔几天，一般是 1、3、7、21、60 天 */
function plan(c: Card, ok: boolean, today: number, waits: number[]): Pick<Card, 'step' | 'due'> {
  /** 隔了 gone 天还对，够得上第几关：隔了 10 天的，过了 1、3、7 三关，下次直接 21 天 */
  const reach = (gone: number) => Math.max(...waits.map((d, i) => (d <= gone ? i + 1 : 0)));
  const last = c.tried.at(-1), stay = { step: c.step, due: c.due }, slipped = !!last && c.tried.some((t) => t.day === last.day && !t.ok);
  // 一天里头一次答的算数：今天没过的，后来答对了还是明天再来；今天过了的，后来又错了，也明天再来
  if (last?.day === today) return ok || c.tried.some((t) => t.day === today && !t.ok) ? stay : { step: Math.max(0, c.step - 1), due: today + 1 };
  if (!ok) return { step: Math.max(0, c.step - 1), due: today + rest(c.tried) };
  const gone = today - (last?.day ?? dayNo(c.at)), wait = waits[c.step];
  // 没到日子，自己多练的：不往后推，也不算过关
  if (today < c.due && gone < (wait * 2) / 3) return stay;
  // 上次没过、这次过了：先在退回去的那一关站稳，不马上往前。上次当组补对的也一样，那天不算过
  const next = slipped ? Math.max(1, c.step) : c.step + 1;
  // 一次都没答过的，隔得再久也只到 21 天：头一回答对，不算会。套话一过就是 60 天
  const step = Math.min(last ? TOP : Math.max(1, waits.filter((d) => d < RARE).length - 1), Math.max(next, reach(gone)));
  return { step, due: today + waits[step] };
}
export interface Result { ok: boolean; how: 'pick' | 'self'; /** 考的是什么 */ kind?: Asked; /** 哪种说法 */ v?: number; /** 放的、说的是哪一句 */ at?: string; /** 就是这张卡自己的那一句（m: 的），写它的日文 */ ja?: string; pace: Pace }
/** 答了一次：记下来，排好下次哪天；一问会了，花就开了。没在里面的先放进来（练一练里答的） */
export function answer(learn: Learn, key: string, r: Result, now: number): Learn {
  const today = dayNo(now), had = learn.cards[key], c: Card = { ...had ?? fresh('drill', now), ...(r.ja && key[0] === 'm' ? { ja: bare(r.ja) } : {}) };
  const one: Tried = { day: today, ok: r.ok, how: r.how, ...(r.kind ? { kind: r.kind } : {}), ...(r.v === undefined ? {} : { v: r.v }), pace: r.pace }, base = set(learn, key, c); Object.assign(one, nthOf(base, key, today));
  // 同一件事的几样合起来算：昨天在别处练过这句，今天不算头一回
  const tried = all(base, key).map((x) => x.t), kin = twins(base, key)[0], from = had || !kin ? c : { ...c, step: base.cards[kin].step, due: base.cards[kin].due };
  // 头一回就答对的，三天后再来；答错的明天来
  const waits = waitsOf(base, key), when = had || tried.length ? plan({ ...from, tried }, r.ok, today, waits) : r.ok ? { step: 1, due: today + waits[1] } : { step: 0, due: today + 1 };
  // 照键算得出来的，不另外写
  if (r.at && r.at !== placeOf(base, key, one)) one.at = r.at;
  const cards = { ...learn.cards, [key]: { ...c, ...when, tried: [...c.tried, one] } };
  for (const k of twins(base, key)) cards[k] = { ...cards[k], ...when };
  return bloom(trim({ ...learn, cards }, key), topicOf(base, key), today);
}
/** 「先不出声」，过了一眼：不算答过，日子不动，今天不再来 */
export const glance = (learn: Learn, key: string, now: number): Learn => (learn.cards[key] ? set(learn, key, { ...learn.cards[key], saw: dayNo(now) }) : learn);

/* ---------- 会了 ---------- */
/** 要几天头一回都对 */
const DAYS = 3;
/**
 * 一问会了，花就开：三个不同的日子，头一回都对，中间错了从头数；机器判（他要说的，三句里选对了不算：选对不等于说得出口）；不是慢着听的；至少有一次考的不是「他在说什么」——
 * 三个选项里蒙一个，一天能蒙对，三天蒙不对。一天里答几次，只认头一回。开了就不谢。
 */
function bloom(learn: Learn, ask: string, today: number): Learn {
  if (!isAsk(ask) || learn.blooms[ask]) return learn;
  // 同一问可能收藏过、也练过，记在几张卡上：哪天有一张头一回没过，那天就不算
  const days = new Map<number, 'good' | 'none' | 'bad'>(), deep = new Set<number>();
  for (const k of Object.keys(learn.cards)) if (topicOf(learn, k) === ask) {
    const seen = new Set<number>();
    for (const t of learn.cards[k].tried) {
      if (seen.has(t.day)) continue; seen.add(t.day);
      const x = !t.ok ? 'bad' : t.how === 'pick' && t.kind !== 'say' && t.pace !== 'slow' ? 'good' : 'none', was = days.get(t.day);
      days.set(t.day, was === 'bad' || x === 'bad' ? 'bad' : was === 'none' || x === 'none' ? 'none' : 'good'); if (x === 'good' && (SOLE.has(ask) || (t.kind && t.kind !== 'intent'))) deep.add(t.day);
    }
  }
  let run: number[] = []; for (const [d, x] of [...days].sort((a, b) => a[0] - b[0])) if (x === 'bad') run = []; else if (x === 'good') run.push(d);
  return run.length >= DAYS && run.some((d) => deep.has(d)) ? { ...learn, blooms: { ...learn.blooms, [ask]: today } } : learn;
}
/**
 * 听的时候按了「没听懂」。这一句属于哪一问就记那一问，不属于就记这一句，明天来。一天里按几次都算一次。
 * 在复习里的退一步；点过「不用再问」的，按了就回来。
 * l：临时拼起来的（各种问法、连着放）没有真的编号，把那一句也给它，认得出本来在哪
 */
export function lost(learn: Learn, clip: string, line: number, now: number, l?: Pick<Line, 'q' | 'origin' | 'note'> & { ja?: string; /** 放的不是这段里的原句，是哪一句 */ at?: string }): Learn {
  if (l?.origin) return lost(learn, l.origin.clip, l.origin.line, now, { ja: l.ja, at: l.origin.at });
  const qs = [l?.q ?? []].flat(), made = !/^\d/.test(clip), topic = made ? qs[0] ?? '' : lineTopic(clip, line);
  const key = made && l?.note ? noteKey(l.note) : isAsk(topic) ? askKey(topic) : made ? '' : lineKey(clip, line); if (!key) return learn;
  const today = dayNo(now), was = learn.cards[key], c = was && key[0] === 'm' && l?.ja ? { ...was, ja: bare(l.ja) } : was, src: { src?: string; ja?: string } = made || isAsk(clip) ? {} : { src: `${clip}/${line}`, ...(key[0] === 'm' && l?.ja ? { ja: bare(l.ja) } : {}) }, last = c?.tried.at(-1);
  const miss: Tried = { day: today, ok: false, how: 'self', kind: 'hear', ...(l?.at ?? src.src ?? idOf(key)) !== idOf(key) ? { at: l?.at ?? src.src } : {}, pace: learn.prefs.pace, ...nthOf(learn, key, today) };
  const next: Card = !c ? { ...fresh('lost', now), ...src, tried: [miss] }
    : { ...live(c), from: c.from === 'keep' ? 'keep' : 'lost', ...src, ...(last?.day === today && !last.ok ? {} : { step: Math.max(0, c.step - 1), due: today + 1 }),
      // 同一句按几次都算一次；同一问里另一句也没听懂，也记着
      tried: c.tried.some((t) => t.day === today && !t.ok && placeOf(learn, key, t) === placeOf(learn, key, miss)) ? c.tried : [...c.tried, miss] };
  return sync(trim(set(learn, key, next), key), key);
}
/** 同一件事的别的几样，跟着它排 */
const sync = (learn: Learn, key: string): Learn => { const { step, due } = learn.cards[key], ks = twins(learn, key); return ks.length ? { ...learn, cards: { ...learn.cards, ...Object.fromEntries(ks.map((k) => [k, { ...learn.cards[k], step, due }])) } } : learn; };
/** 答之前记一下它（和跟着它排的几样）是什么样：揭开以后发现听错了，退回去重新算 */
export const before = (learn: Learn, key: string): Record<string, Card | undefined> => Object.fromEntries([key, ...twins(learn, key)].map((k) => [k, learn.cards[k]]));
export const undo = (learn: Learn, was: Record<string, Card | undefined>): Learn => ({ ...learn, cards: Object.fromEntries(Object.entries({ ...learn.cards, ...was }).filter((x): x is [string, Card] => !!x[1])) });

/* ---------- 手机的时间调快过 ---------- */
/** 比这更早的「今天」，是手机没对好时间（没电重开、刚刷机），不照它改 */
export const SINCE = dayNo(Date.UTC(2026, 5, 1));
/**
 * 手机时间调快过，那几天练的都记在以后：下次哪天来，要等到真过了那天；那一问的花也开不了。打开的时候收回来：以后的日子算今天，等的日子最多照那一关该等的。
 * 差一天的不动：坐飞机往东往西，本来就会差。
 */
export function onTime(learn: Learn, now: number): Learn {
  const today = dayNo(now), ahead = (d: number | undefined): d is number => d !== undefined && d > today + 1; if (today < SINCE) return learn;
  let l = learn;
  for (const [k, c] of Object.entries(learn.cards)) {
    const due = Math.min(c.due, today + waitsOf(learn, k)[Math.min(TOP, c.step)] + 1); if (due === c.due && !ahead(c.saw) && !c.tried.some((t) => ahead(t.day))) continue;
    const { saw, ...rest } = c; l = set(l, k, { ...rest, due, at: Math.min(c.at, now), ...(saw === undefined || ahead(saw) ? {} : { saw }), tried: c.tried.map((t) => (ahead(t.day) ? { ...t, day: today } : t)) });
  }
  return Object.values(l.blooms).some(ahead) ? { ...l, blooms: Object.fromEntries(Object.entries(l.blooms).map(([k, d]) => [k, ahead(d) ? today : d])) } : l;
}
