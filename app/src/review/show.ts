/** 一张卡怎么来：键 → 放哪一句、问什么、答什么。上次没过的，先还是那一句；过了的，换个说法、换个考法。快慢只听他拨的 */
import { review as words } from '../copy';
import { getAsks, getClip, getRefs, getSays, getUnit, getWords, sceneOf, UNITS, unitOf } from '../content';
import { dayNo, headOf, sceneNoOf, turnsOf, type Turn } from '../engine';
import { getLearn } from '../store';
import { kindFor, kindsLeft, kindsOf, lineAt, lineQuiz, optionsFor, pairOf, sayPickOf, shuffle, softerOf, type Kind, type Quiz, type QuizOpt } from '../steps';
import { LOOSE } from '../steps/clash';
import type { Ask, Card, Clip, Learn, Line, Note, Phrase } from '../types';
import { bare, goodDays, idOf, noteOf, OFTEN, openOf, playsOf, spotOf, timesOf, tired, triesOf, twins, type Told } from './cards';
import { faceOf, pickFor, plainFace, type Face, type Span } from './face';
import { homeUnit, howOf } from './group';
import { keyFor } from './look';

/** 一句能放的 */
export type Voice = Pick<Line, 'ja' | 'zh' | 'kana' | 'ruby' | 'recording' | 'w' | 'g'>;
interface Base {
  key: string;
  /** 哪件事、哪个地方。自己加的没有 */
  unit: string | null; scene: number | null;
  /** 画、头像、场合照哪段对话的来；at 是说这句的人在哪一句 */
  clip: Clip | null; at: number;
  /** 就是这段对话里的原句：场合写得出来。换了说法的不写，对不上 */
  same: boolean;
  /** 场合。不写就是那段对话的（same 的时候） */
  place?: string;
  /** 是哪一问里的一种说法 */
  ask?: string;
  /** 这种说法多绕 */
  lv?: number;
  /** 上面放哪张画（./art/…webp）。没有合适的是 null，放这件事的小图。pics.ts 挑，ReviewGo 填 */
  pic?: string | null;
  /** 「去那段对话」。没有对话的，去它在的那一页：/say/1.4、/unit/1.1 */
  to: { clip: string; line: number } | string | null;
}
/** ear 听了自己说懂没懂；pick 选一个：他在说什么、答はい还是いえ、多少、该怎么回。q 是放在选项上面的题 */
/** 头一次没听懂，对方换成这么说。没有的，慢放一遍 */
export type Soft = Voice & { v: number };
export interface Ear extends Base { how: 'ear'; said: Voice; /** 连着没听懂的，又没有别的说法：先慢放一遍，再放平常的 */ slow?: boolean; soft?: Soft; yes?: string; reply?: Voice; v?: number; /** 收藏的是这句里的一个词：揭开以后亮着它，写上它的意思 */ word?: Pick<Word, 'on' | 'face'> }
export interface Which extends Base { how: 'pick'; kind: Kind; q?: string; said: Voice; soft?: Soft; yes?: string; reply?: Voice; v?: number; opts: QuizOpt[] }
/** 看着中文说。them：对方先开口。opts：不方便出声的时候，三句日文里选一句（docs/裁决.md 116）；能出声的照样自己说。凑不齐三句的不写 */
export interface Say extends Base { how: 'say'; said: Voice; them?: Voice; v?: number; opts?: QuizOpt[]; /** 连着没说出来、这个月来得够多了：一组里不再回来 */ tired?: boolean }
/** 词、说法。said 是它在的那句，没有的是 null；on 是第几个字到第几个字 */
export interface Word extends Base { how: 'word'; said: Voice | null; on: Span | null; note: Note; /** 大字、中文、下面那行小的 */ face: Face }
/** 对话：接话走一遍。没有你说话的（广播），从头听一遍 */
export interface Talk extends Base { how: 'talk'; clip: Clip; turns: Turn[] }
export type Shown = Ear | Which | Say | Word | Talk;

const voice = (p: Phrase | Line | Voice): Voice => ({ ja: p.ja, zh: p.zh, kana: p.kana, ...(p.ruby ? { ruby: p.ruby } : {}), recording: p.recording ?? '', ...('w' in p && p.w ? { w: p.w } : {}), ...('g' in p && p.g ? { g: p.g } : {}) });
/** 到第几关给更绕的说法 */
const HARD = 2;

/** 见过几次：一天算一次，今天见过的也算。听的时候按「没听懂」放进来的那一下，不算见过 */
export function timesSeen(c: Card | undefined): number {
  if (!c) return 0;
  const days = c.tried.map((t) => t.day); if (c.from === 'lost' && days[0] === dayNo(c.at)) days.shift();
  return new Set(days).size;
}
/** 换哪种说法：没听过的先；第三关以前给容易的，过了给更绕的；都听过了，就最久没听的 */
export function wayFor(ask: Ask, c: Card | undefined, not: number[] = []): number | null {
  const last = new Map<number, number>(); (c?.tried ?? []).forEach((t, i) => { if (t.v !== undefined) last.set(t.v, i); });
  const all = ask.variants.flatMap((v, i) => (v.off || !v.recording || LOOSE.has(`${ask.id}/${i}`) ? [] : [i])), hard = (c?.step ?? 0) >= HARD;
  const xs = all.filter((i) => !not.includes(i)), from = xs.length ? xs : all; if (!from.length) return null;
  const odd = (i: number) => { const lv = ask.variants[i].lv; return hard ? Math.abs(lv - 3) : lv; };
  return [...from].sort((a, b) => (last.get(a) ?? -1) - (last.get(b) ?? -1) || odd(a) - odd(b) || a - b)[0];
}
const nums = (s: string) => (s.match(/\d+/g) ?? []).join();
/** 这一问见过几天了：练过的、收藏的那句，合起来算 */
const askDays = (learn: Learn, key: string): number => new Set([key, ...twins(learn, key)].flatMap((k) => { const c = learn.cards[k]; return c ? c.tried.slice(c.from === 'lost' && c.tried[0]?.day === dayNo(c.at) ? 1 : 0).map((t) => t.day) : []; })).size;

/** 同一个地方别的事里的问，补选项用 */
async function mates(unit: string): Promise<{ id: string; intent: string }[]> {
  const near = new Set(sceneOf(unit)?.units ?? []); return (await getAsks()).filter((a) => a.unit !== unit && near.has(a.unit));
}
/** 在哪段对话里有人这么问：先挑来的那段，再是目录里写着的第一处 */
async function homeOf(ask: string, src: string | undefined): Promise<{ clip: Clip; at: number } | null> {
  const place = src ?? (await getAsks()).find((a) => a.id === ask)?.in[0]; if (!place) return null;
  const { clip, line } = spotOf(`m:${place}`), c = await getClip(clip); return c && c.lines[line] ? { clip: c, at: line } : null;
}
/** 对方这句后面，你怎么答的 */
const replyIn = (clip: Clip, at: number): Voice | undefined => { const l = clip.lines[at + 1]; return l?.isMe ? voice(l) : undefined; };

/** 三个里选一个的那几样 */
const picksOf = ({ kind, q, opts }: Quiz): Pick<Which, 'kind' | 'q' | 'opts'> => ({ kind, ...(q ? { q } : {}), opts });

interface Ctx {
  learn: Learn; key: string; c: Card | undefined; days: number; today: number;
  /** 刚才没过，这一组里又回来的 */ back: boolean;
  /** 上次没过、还没过来的几句 */ open: Told[]; /** 最近没过的那句连错两次了：换别的说法、换一种考法 */ away: boolean;
  /** 别的一张都没有了：三十天里放够了的也拿 */ lax: boolean;
  /** 这一组里别的卡放过的、说过的。一样的不再出 */ heard: ReadonlySet<string>;
}
/** 这一组里放过、说过没有：听过了马上让他说，也是同一句。刚才没过、又回来的那张，没有别的可换了，还是它 */
const twice = (x: Ctx, ja: string) => x.heard.has(bare(ja));
/** 这一张放了哪几句、让他说了哪句。对方先开口的那句也算：揭开的时候中文都写着，再拿它来考听，就是白考 */
export function sigsOf(x: Shown): string[] {
  return x.how === 'talk' ? [] : [x.said, x.how === 'say' ? x.them : 'soft' in x ? x.soft : null].flatMap((p) => (p ? [bare(p.ja)] : []));
}
/** 放的是哪一句（记进 Tried.at）。他要说的照键算得出来，不写 */
export const lineOf = (x: Shown): string | undefined => (x.how === 'talk' || x.how === 'say' ? undefined : x.same && x.clip ? `${x.clip.id}/${x.at}` : 'v' in x && x.ask && x.v !== undefined ? `${x.ask}/${x.v}` : undefined);

/** 一问。上次没过的，先还是那一句，听懂了再换；头一次，原来那句：能出题的三个里选，没有现成题的才自己说懂没懂。过了的，换个说法，换个考法 */
async function asked(x: Ctx, id: string, src: string | undefined, same?: { clip: Clip; at: number }): Promise<Ear | Which | null> {
  const u = await getUnit(unitOf(id)), ask = u.asks.find((a) => a.id === id); if (!ask) return null;
  const miss = x.back ? undefined : x.open.find((o) => o.lane === 'ear' && o.line), away = !!miss && (tired(x.learn, x.key, miss, x.today) || playsOf(x.learn, miss.line!, x.today) >= OFTEN), at = miss && spotOf(`m:${miss.line}`), from = at && headOf(at.clip) ? await getClip(at.clip).catch(() => null) : null, seen = from?.lines[at!.line], there = seen && !away ? { clip: from, at: at!.line } : undefined;
  const home = there ?? same ?? (seen ? { clip: from!, at: at!.line } : null) ?? await homeOf(id, src), l = home?.clip.lines[home.at];
  // 在哪儿碰到的就写哪儿：点菜时听到的「没有了」，写定食屋，不写便利店
  const soft = (n: number | null): { soft?: Soft } => (n === null ? {} : { soft: { ...voice(ask.variants[n]), v: n } });
  const place = home?.clip.id ?? u.id, base = { key: x.key, ask: id, unit: homeUnit(place), scene: sceneNoOf(place), clip: home?.clip ?? null, at: home?.at ?? 0, to: home ? { clip: home.clip.id, line: home.at } : null };
  const tried = triesOf(x.learn, x.key, id);
  // 三十天里放够了的几句，先歇着
  const full = ask.variants.flatMap((_, k) => (tried.filter((t) => t.v === k && t.kind !== 'say' && t.day > x.today - 30).length >= OFTEN || playsOf(x.learn, `${id}/${k}`, x.today) >= OFTEN ? [k] : []));
  // 对话里的原句：上次没听懂的就是它；收藏的，头一次也是它
  if (l && !x.back && (there || (same && !x.days && !away)) && !twice(x, l.ja) && (x.lax || !full.some((k) => bare(ask.variants[k].ja) === bare(l.ja)))) {
    const i = ask.variants.findIndex((v) => bare(v.ja) === bare(l.ja)), v = ask.variants[i];
    // 念起来就是哪种说法、写法差一点的（way），没听懂换过去的那句也照那一种对，三个选项才还对得上
    const quiz = lineQuiz(x.learn, u, l, id, `${home!.clip.id}/${home!.at}`, `${x.key}/${tried.length}`, await mates(u.id)), way = v ? i : quiz?.say ? ask.variants.findIndex((y) => y.reply === quiz.say) : -1, n = v || typeof l.q === 'string' ? softerOf(u, id, way < 0 ? undefined : way, quiz ?? undefined) : null;
    const it = { ...base, same: true, said: voice(l), ...soft(n), yes: v?.yes, reply: replyIn(home!.clip, home!.at) ?? (v?.reply ? voice(v.reply) : undefined), ...(v ? { v: i } : {}) };
    return quiz ? { ...it, how: 'pick', ...picksOf(quiz) } : { ...it, how: 'ear' };
  }
  const days = askDays(x.learn, x.key), last = away ? bare(seen?.ja ?? (at!.clip === id ? ask.variants[at!.line]?.ja : undefined) ?? '') : '', not = ask.variants.flatMap((v, k) => (twice(x, v.ja) || (last && bare(v.ja) === last) ? [k] : []));
  // 上次答错的那种说法
  const again = !away && at?.clip === id && ask.variants[at.line] && !ask.variants[at.line].off && !not.includes(at.line) ? at.line : null;
  // 见过了、还没换着考过的，先挑能换着考的说法。数字刚答对过、又没有别的可考的那句，不挑它
  const turned = tried.some((t) => t.ok && t.kind && t.kind !== 'intent' && t.kind !== 'hear'), flat = days ? ask.variants.flatMap((_, k) => (kindsLeft(u, id, k, tried, x.today).length || (turned && kindsOf(u, id, k).length < 2) ? [] : [k])) : [];
  const can = (skip: number[]) => ask.variants.some((v, k) => !v.off && !!v.recording && !LOOSE.has(`${id}/${k}`) && !skip.includes(k)), skip = [[...not, ...full, ...flat], [...not, ...full], ...(x.lax || !full.length ? [not] : [])].find(can), i = again ?? (skip ? wayFor(ask, x.c && { ...x.c, tried }, skip) : x.lax || !full.length ? wayFor(ask, x.c && { ...x.c, tried }, not) : null); if (i === null || (twice(x, ask.variants[i].ja) && !x.back)) return null;
  const v = ask.variants[i], seed = `${x.key}/${tried.length}/${i}`, it = { ...base, same: false, said: voice(v), yes: v.yes, reply: v.reply ? voice(v.reply) : undefined, v: i, lv: v.lv };
  // 错过一次的，还考那种；连错过两次的，换一种考法
  const old = miss?.kind, next = kindFor(u, id, i, days, tried, x.today), other = [...kindsLeft(u, id, i, tried, x.today), ...kindsOf(u, id, i).slice(0, 1)].find((k) => k !== old), kind = miss && miss.times > 1 ? (next === old ? other ?? next : next) : again === null ? next : kindsOf(u, id, i).find((k) => k === old) ?? null, quiz = kind && optionsFor(u, id, i, kind, seed, await mates(u.id));
  return quiz ? { ...it, ...soft(softerOf(u, id, i, quiz)), reply: quiz.say ? voice(quiz.say) : undefined, how: 'pick', ...picksOf(quiz) } : { ...it, ...soft(softerOf(u, id, i)), how: 'ear' };
}

/** 「はい、108円でーす」这样只有一个价钱的：那个数 */
const FILL = /ありがとうございます|でございます|ございます|になります|ありがとう|先に|お会計|合計|お釣り|お返し|はい|えー|では|じゃあ|こちら|です|で|の|が|ね/g;
export function priceIn(l: Pick<Voice, 'ja' | 'zh'>): number | null {
  const s = bare(l.ja).replace(/,/g, ''), m = [...s.matchAll(/(\d+)円/g)]; if (m.length !== 1 || nums(l.zh) !== m[0][1]) return null;
  return s.replace(m[0][0], '').replace(FILL, '').length <= 2 ? Number(m[0][1]) : null;
}
/** 听着像的另外两个数：换一位（1 和 7、3 和 8……），或者相邻两位对调 */
const LIKE: Record<string, string> = { 1: '78', 2: '35', 3: '82', 4: '71', 5: '92', 6: '89', 7: '14', 8: '36', 9: '56', 0: '' };
export function nearby(n: number, seed: string): number[] {
  const s = String(n), xs = new Set<string>(); [...s].forEach((c, i) => { for (const d of LIKE[c]) xs.add(s.slice(0, i) + d + s.slice(i + 1)); if (i && s[i - 1] !== c && (i > 1 || c !== '0')) xs.add(s.slice(0, i - 1) + c + s[i - 1] + s.slice(i + 1)); });
  return shuffle([...xs].filter((y) => y !== s), seed).slice(0, 2).map(Number);
}
/** 报的是多少：三个数里选 */
const costs = (n: number, seed: string): Pick<Which, 'kind' | 'q' | 'opts'> => { const name = words.price.yen; return { kind: 'number', q: words.price.ask, opts: shuffle([{ text: name(n), right: true }, ...nearby(n, seed).map((y) => ({ text: name(y), right: false }))], seed) }; };
/** 报价钱的：听懂过一回，就放这件事里别处报的价，三个里选多少钱。原样再放一遍，考的是记性。上次没听懂的，还是那句 */
async function priced(x: Ctx, clip: Clip, at: number): Promise<Which | null> {
  const l = clip.lines[at], n = priceIn(l), id = homeUnit(clip.id); if (n === null || !id) return null;
  const all = (await getUnit(id)).clips.flatMap((c) => c.lines.flatMap((y, i) => { const m = y.isMe || y.q || !y.recording || bare(y.ja) === bare(l.ja) || twice(x, y.ja) ? null : priceIn(y); return m === null ? [] : [{ c, i, n: m }]; })), seed = `${x.key}/${x.c?.tried.length ?? 0}`;
  // 放得最少的先
  const at0 = (y: { c: Clip; i: number }) => `${y.c.id}/${y.i}`, last = x.open[0]?.line, miss = x.back || x.away ? undefined : last, again = all.find((y) => at0(y) === miss);
  const rest = shuffle(all.filter((y) => !(x.away && at0(y) === last)), x.key).sort((a, b) => playsOf(x.learn, at0(a), x.today) - playsOf(x.learn, at0(b), x.today));
  const p = again ?? (rest.length ? rest[0] : twice(x, l.ja) && !x.back ? null : { c: clip, i: at, n }); if (!p) return null;
  return { key: x.key, unit: id, scene: sceneNoOf(id), how: 'pick', ...costs(p.n, seed), said: voice(p.c.lines[p.i]), clip: p.c, at: p.i, same: true, to: { clip: p.c.id, line: p.i } };
}

/** 说的一张的一个样子 */
interface Form { said: Voice; them?: Voice; v?: number }
/**
 * 同一句，对方换个问法，原来那样在最前。只换成内容里就配着这句答法的问法，像不像、通不通，程序不猜。说的事各不一样的问（多少钱、怎么走），不换。
 * 要他说的，永远是这张卡自己的那句：拿别的答法来换，没考到的那句也算他会了
 */
export function formsOf(ask: Ask, first: Form): Form[] {
  if (ask.kind) return [first];
  const live = ask.variants.flatMap((v, i) => (v.off || !v.recording || LOOSE.has(`${ask.id}/${i}`) || i === first.v ? [] : [{ v, i }])).sort((a, b) => a.v.lv - b.v.lv || a.i - b.i), own = bare(first.said.ja);
  return [first, ...live.filter(({ v }) => v.reply && bare(v.reply.ja) === own).map(({ v, i }): Form => ({ said: first.said, them: voice(v), v: i }))];
}
/** 说的一张。第几种问法只看说出来过几天；没说出来的，下回还是这样，连着两次没说出来，对方换个问法。这一组里说过一模一样的，不出 */
function spoken(x: Ctx, base: Omit<Say, 'said' | 'how' | 'v' | 'them'>, ask: Ask | undefined, first: Form): Say | null {
  if (!x.back && twice(x, first.said.ja)) return null;
  const xs = ask ? formsOf(ask, first) : [first], n = (goodDays(x.learn, x.key) + Number(x.away)) % xs.length, f = xs[n];
  return { ...base, ...f, how: 'say', ...(x.open.length || timesOf(x.learn, x.key, x.today) >= OFTEN - 1 ? { tired: true } : {}), ...(ask && f.v !== undefined ? { ask: ask.id, lv: ask.variants[f.v].lv } : {}), ...(n ? { same: false } : {}) };
}

/** 对话里的一句：对方说的听，你说的说 */
async function lined(x: Ctx, clip: Clip, at: number): Promise<Shown | null> {
  const l = clip.lines[at]; if (!l) return null;
  const q = [l.q ?? []].flat(), base = { key: x.key, unit: homeUnit(clip.id), scene: sceneNoOf(clip.id), clip, at, to: { clip: clip.id, line: at } };
  if (!l.isMe) {
    // 一句里问了两件的，换说法时轮着来
    const id = q[x.days % Math.max(1, q.length)]; if (id) { const got = await asked(x, id, `${clip.id}/${at}`, { clip, at }); if (got) return got; }
    // 价钱：这一句听懂过了，才换别处的
    const here = !x.away && x.open.some((o) => o.line === `${clip.id}/${at}`), price = !here && (x.days || x.back || twice(x, l.ja)) ? await priced(x, clip, at) : null; if (price) return price;
    if ((!x.back && twice(x, l.ja)) || (!x.lax && playsOf(x.learn, `${clip.id}/${at}`, x.today) >= OFTEN)) return null;
    // 头一次、上次没听懂的，还是这一句：报价钱的也能选
    const n = priceIn(l), it = { ...base, same: true, said: voice(l), reply: replyIn(clip, at) }; return n === null ? { ...it, how: 'ear', ...(x.away ? { slow: true } : {}) } : { ...it, how: 'pick', ...costs(n, `${x.key}/${x.c?.tried.length ?? 0}`) };
  }
  // 听的时候按了没听懂的，先听懂了再说
  if (x.c && howOf(x.learn, x.key) === 'ear') return twice(x, l.ja) && !x.back ? null : { ...base, how: 'ear', same: true, said: voice(l) };
  const r = [l.r ?? []].flat()[0], ask = r ? (await getUnit(unitOf(r))).asks.find((a) => a.id === r) : undefined, before = clip.lines[at - 1], them = before && !before.isMe ? voice(before) : undefined;
  const v = ask && them ? ask.variants.findIndex((y) => bare(y.ja) === bare(them.ja)) : -1;
  return spoken(x, { ...base, same: true }, ask, { said: voice(l), ...(them ? { them } : {}), ...(v >= 0 ? { v } : {}) });
}
/** 他要说的一句，对方先说的是哪句：steps/pairs.ts 的表，人看过的才有。没有的就不放对方那句 */
async function leadOf(id: string): Promise<{ ask?: Ask; them: Voice; v?: number } | null> {
  const at = pairOf(id); if (!at) return null; const { clip, line } = spotOf(`m:${at}`), u = await getUnit(unitOf(clip)).catch(() => null), p = u && lineAt(u, at); if (!u || !p) return null;
  const ask = u.asks.find((a) => a.id === clip); return { them: voice(p), ...(ask ? { ask, v: line } : {}) };
}

/** 不在对话里的：1.1-Q1 的一种问法、1.1-Q1/r 的一种答法、1.4-say 里他要说的 */
async function phrased(x: Ctx, place: string, i: number): Promise<Shown | null> {
  const id = unitOf(place), u = await getUnit(id), part = place.slice(id.length + 1), at = { key: x.key, unit: id, scene: sceneNoOf(id), clip: null, at: 0, same: false };
  if (part === 'say') {
    const p = u.say[i]; if (!p) return null;
    // 对话里正好有这句的，带上场合和对方先开口的那句
    const lead = await leadOf(`${place}/${i}`);
    for (const c of u.clips) { const k = c.lines.findIndex((l) => l.isMe && bare(l.ja) === bare(p.ja)), b = c.lines[k - 1]; if (k >= 0 && (!lead || (b && !b.isMe))) return lined(x, c, k); }
    return spoken(x, { ...at, to: `/say/${id}` }, lead?.ask, { said: voice(p), ...(lead ? { them: lead.them, ...(lead.v === undefined ? {} : { v: lead.v }) } : {}) });
  }
  const [askId, r] = [`${id}-${part.split('/')[0]}`, part.endsWith('/r')], ask = u.asks.find((a) => a.id === askId); if (!ask) return null;
  const home = await homeOf(askId, undefined), to = home ? { clip: home.clip.id, line: home.at } : null;
  if (!r) {
    if (x.days || x.back || x.open.length) return asked(x, askId, undefined);
    const v = ask.variants[i]; if (!v || twice(x, v.ja)) return null;
    const quiz = optionsFor(u, askId, i, 'intent', `${x.key}/0`, await mates(u.id)), n = quiz && softerOf(u, askId, i, quiz), it = { ...at, ask: askId, clip: home?.clip ?? null, at: home?.at ?? 0, to, said: voice(v), yes: v.yes, reply: v.reply ? voice(v.reply) : undefined, v: i };
    return quiz ? { ...it, how: 'pick', ...picksOf(quiz), ...(n === null ? {} : { soft: { ...voice(ask.variants[n]), v: n } }) } : { ...it, how: 'ear' };
  }
  // 各种问法自带的答法从 100 往后排（steps/ask.ts）。编辑写的那几句：有问法带着它的，就是那种；没有的看表
  const p = i >= 100 ? ask.variants[i - 100]?.reply : ask.replies[i]; if (!p) return null;
  const v = i >= 100 ? i - 100 : ask.variants.findIndex((y) => !y.off && y.recording && bare(y.reply?.ja ?? '') === bare(p.ja)), led = v >= 0 ? { them: voice(ask.variants[v]), v } : await leadOf(`${place}/${i}`);
  return spoken(x, { ...at, clip: home?.clip ?? null, at: home?.at ?? 0, to }, ask, { said: voice(p), ...(led ? { them: led.them, ...(led.v === undefined ? {} : { v: led.v }) } : {}) });
}

/** 记的是这句里的哪一截。收藏的就是那一截（有原形、套路的）先照它找，再照词的位置 */
export function spanIn(n: Pick<Note, 'id' | 'kind' | 'ja' | 'base'>, l: Pick<Voice, 'ja' | 'w' | 'g'>, key = n.id): Span | null {
  const find = (s: string): Span | null => { const y = s.replace(/[〜~]/g, ''), i = y ? l.ja.indexOf(y) : -1; return i < 0 ? null : { s: i, e: i + y.length }; }, own = n.base ? find(n.ja) : null; if (own) return own;
  const hit = (key[0] === 'g' ? l.g : key[0] === 'w' ? l.w : undefined)?.find((y) => y[2] === key.slice(2));
  // 说法接在变了形的词后面的（起き|て大丈夫），从那个词起，不从半截起
  const word = hit && key[0] === 'g' ? l.w?.find((y) => y[0] < hit[0] && y[1] >= hit[0] && l.ja.slice(y[0], y[1]) !== y[2]) : undefined;
  return hit ? { s: word?.[0] ?? hit[0], e: hit[1] } : find(n.ja) ?? find(n.base ?? '');
}
/** 词、说法：先是记它的那句，以后换别的对话里有它的句子。听过的对话先，容易的先。大字怎么写看 face.ts */
async function worded(x: Ctx, n: Note): Promise<Word | null> {
  const f = n.from, [dict, c0] = await Promise.all([Promise.all([getWords(), getSays()]), headOf(f.clip) ? getClip(f.clip).catch(() => null) : null]), l0 = c0?.lines[f.line]?.ja === f.ja ? c0.lines[f.line] : undefined;
  const base = { key: x.key, how: 'word' as const, note: n }, unit = f.clip ? homeUnit(f.clip) : null, id = /^[wg]:/.test(n.id) ? n.id : keyFor(n, ...dict);
  /** 这一句里的它，和卡上怎么写 */
  const inLine = (c: Clip | null, line: number, l: Pick<Voice, 'ja' | 'ruby' | 'w' | 'g'>, k: string): Pick<Word, 'on' | 'face'> => { const p = pickFor(c, line, k), on = p ? { s: p.s, e: p.s + p.ja.length } : spanIn(n, l, k); return { on, face: faceOf(n, l, on, p, dict, k) }; };
  const first: Word | null = f.recording ? { ...base, unit, scene: unit ? sceneNoOf(f.clip) : null, clip: l0 ? c0 : null, at: f.line, same: !!l0, said: l0 ? voice(l0) : { ...f, kana: f.ja }, ...inLine(l0 ? c0! : null, f.line, l0 ?? f, n.id), to: l0 ? { clip: f.clip, line: f.line } : null } : null;
  // 上次没认出来的，还在那句里
  const miss = x.back || x.away ? undefined : x.open.find((o) => o.line)?.line, last = x.away ? x.open[0].line : null, mine = !miss || miss === `${f.clip}/${f.line}`; if (first && mine && (miss || !x.days) && !x.back && last !== `${f.clip}/${f.line}` && !twice(x, f.ja)) return first;
  const refs = id ? (await getRefs())[id] ?? [] : [], seen = new Set<string>([f.clip]);
  const heard = (r: string) => Number(!!x.learn.clips[r.split('/')[0]]?.heard), lv = (r: string) => headOf(r.split('/')[0])?.lv ?? 9;
  const of = (r: string) => homeUnit(r.split('/')[0]), here = (r: string) => Number(!!unit && of(r) === unit), near = (r: string) => Number(!!unit && of(r)?.split('.')[0] === unit.split('.')[0]);
  // 一段对话只要一句。听过的先，再是同一件事、同一个地方的
  const xs = refs.filter((r) => !seen.has(r.split('/')[0]) && seen.add(r.split('/')[0])).sort((a, b) => heard(b) - heard(a) || here(b) - here(a) || near(b) - near(a) || lv(a) - lv(b));
  const turn = Math.max(0, x.days + (x.back ? 1 : 0) - (first ? 1 : 0)), order = [...(miss && !mine ? [miss] : []), ...Array.from({ length: Math.min(4, xs.length) }, (_, i) => xs[(turn + i) % xs.length]).filter((y) => y !== last).sort((a, b) => Number(playsOf(x.learn, a, x.today) >= OFTEN) - Number(playsOf(x.learn, b, x.today) >= OFTEN))];
  for (const r of order) {
    const { clip, line } = spotOf(`m:${r}`), c = await getClip(clip).catch(() => null), l = c?.lines[line]; if (!c || !l?.recording || bare(l.ja) === bare(f.ja) || twice(x, l.ja)) continue;
    // 找不到它在哪几个字的，亮不出来，换一句
    const it = inLine(c, line, l, id ?? n.id); if (it.on) return { ...base, unit: homeUnit(clip), scene: sceneNoOf(clip), clip: c, at: line, same: true, said: voice(l), ...it, to: { clip, line } };
  }
  if (first) return x.back || !twice(x, f.ja) ? first : null;
  return { ...base, unit: null, scene: n.place ?? null, clip: null, at: 0, same: false, said: null, on: null, face: plainFace(n, dict), to: null };
}

/** 对话：长的一次走一截，下次走下一截 */
async function talked(x: Ctx, id: string): Promise<Talk | null> {
  const all = await getClip(id); if (!all) return null;
  let clip = all, from = 0;
  if (all.parts && all.parts.length > 1) {
    const i = x.days % all.parts.length, part = all.parts[i], c = await getClip(part.id);
    from = part.from; if (c) clip = c; else clip = { ...all, lines: all.lines.slice(from, all.parts[i + 1]?.from) };
  }
  return { key: x.key, how: 'talk', unit: homeUnit(clip.id), scene: sceneNoOf(id), clip, at: 0, same: true, to: { clip: id, line: from }, turns: turnsOf(clip.lines) };
}

/**
 * 做一张卡。内容撤了、对不上了的，返回 null，跳过去。这一组里放过一模一样的（heard），换得出别的说法就换，换不出也是 null：不出第二遍，也不算练过。三十天里每种说法都放够了的，也是 null，lax 的时候才拿。
 * line：轮到的是一个词、一个说法，不问「认识／不认识」，听它在的那句，揭开以后亮着它；没有句子的（自己加的），听手机念它。什么时候这样，看 run.ts 的 asksWord
 */
export async function show(key: string, o: Asking = {}, learn: Learn = getLearn()): Promise<Shown | null> {
  const x = await made(key, o, learn); if (x?.how !== 'say' || !x.unit) return x;
  // 位置跟着来过几次变，不然选的是第几个
  const u = await getUnit(x.unit).catch(() => null), got = u && sayPickOf(x.said, u, `${key}/${learn.cards[key]?.tried.length ?? 0}`); return got ? { ...x, opts: got.opts } : x;
}
interface Asking { back?: boolean; heard?: Iterable<string>; line?: boolean; now?: number; lax?: boolean }
async function made(key: string, o: Asking, learn: Learn): Promise<Shown | null> {
  const c = learn.cards[key], open = openOf(learn, key), x: Ctx = { learn, key, c, days: timesSeen(c), today: dayNo(o.now ?? Date.now()), back: !!o.back, open, lax: !!o.lax, away: !o.back && !!open[0] && tired(learn, key, open[0], dayNo(o.now ?? Date.now())), heard: new Set(o.heard) };
  if (key[0] === 'c') return talked(x, idOf(key));
  if (key[0] === 'q') {
    const src = c?.src ? spotOf(`m:${c.src}`) : null, clip = src ? await getClip(src.clip).catch(() => null) : null;
    // 听的时候没听懂的那句，头一次还是它
    return asked(x, idOf(key), c?.src, clip?.lines[src!.line] && c!.from === 'lost' ? { clip, at: src!.line } : undefined);
  }
  const n = key[0] === 'n' ? noteOf(learn, key) : undefined; if (key[0] === 'n' && !n) return null;
  if (n && n.kind !== 'line') { const w = await worded(x, n); if (!w || !o.line) return w; const { note: _, on, face, said, ...rest } = w; return { ...rest, how: 'ear', said: said ?? { ja: n.ja, zh: n.zh, kana: n.read ?? n.ja, ...(n.ruby ? { ruby: n.ruby } : {}), recording: '' }, word: { on, face } }; }
  const { clip, line } = n ? n.from : spotOf(key);
  if (!clip) return n ? own(x, n) : null;
  // 「试 5 句」里没过的那句：题里的，不在哪段对话里（pages/Try.tsx）
  if (/-(T\d+|\d{3})$/.test(clip) && !headOf(clip)) {
    const id = unitOf(clip), u = await getUnit(id), t = u.tests.find((y) => y.id === clip), b = u.bank.find((y) => y.id === clip), p: Phrase | undefined = t?.listen ?? (b && { ja: b.audio, zh: b.zh, kana: b.kana ?? b.read, ruby: b.ruby, recording: b.recording });
    return p ? { key, unit: id, scene: sceneNoOf(id), clip: null, at: 0, same: false, ...(t?.context || b?.show ? { place: t?.context ?? b!.show } : {}), to: `/unit/${id}`, how: 'ear', said: voice(p), ...(x.away ? { slow: true } : {}), ...(t?.correct.recording ? { reply: voice({ ...t.correct, kana: t.correct.kana ?? '' }) } : {}) } : null;
  }
  if (/-(Q\d|say)/.test(clip)) return await phrased(x, clip, line) ?? (n ? own(x, n) : null);
  const c0 = headOf(clip) ? await getClip(clip) : null, at = !c0 ? -1 : !n || c0.lines[line]?.ja === n.from.ja ? line : c0.lines.findIndex((l) => l.ja === n.from.ja);
  // 内容改过、对不上了的，用收藏时存下的那句
  return (c0 && at >= 0 ? await lined(x, c0, at) : null) ?? (n ? own(x, n) : null);
}
/** 自己加的一句，或者找不回原来那段的：外面听来的，听；自己想说的，说 */
function own(x: Ctx, n: Note): Shown | null {
  const said: Voice = n.from.recording ? { ja: n.from.ja, zh: n.from.zh || n.zh, kana: n.read ?? n.from.ja, ...(n.from.ruby ? { ruby: n.from.ruby } : {}), recording: n.from.recording } : { ja: n.ja, zh: n.zh, kana: n.read ?? n.ja, ...(n.ruby ? { ruby: n.ruby } : {}), recording: '' };
  if ((!x.back && twice(x, said.ja)) || (!x.lax && playsOf(x.learn, `${n.from.clip}/${n.from.line}`, x.today) >= OFTEN)) return null;
  const u = n.from.clip ? homeUnit(n.from.clip) : null, mine = n.own ? !n.id.startsWith('o:') : /(-say|\/r)$/.test(n.from.clip);
  return { key: x.key, how: mine ? 'say' : 'ear', unit: u, scene: u ? sceneNoOf(n.from.clip) : n.place ?? null, clip: null, at: 0, same: false, to: null, said, ...(!mine && x.away ? { slow: true } : {}) };
}

/** 这一句的字和录音：「1.1-01/3」「1.1-Q1/2」「1.1-Q1/r/100」「1.7-say/3」「1.1-T3/0」。复习本、「会了的」照记录里的那句写。me 是他说的 */
export async function voiceAt(at: string): Promise<{ p: Voice; me: boolean } | null> {
  const { clip, line } = spotOf(`m:${at}`); if (headOf(clip)) { const l = (await getClip(clip))?.lines[line]; return l ? { p: voice(l), me: l.isMe } : null; }
  const id = unitOf(clip); if (!UNITS[id]) return null; const u = await getUnit(id), ask = u.asks.find((a) => clip === a.id || clip === `${a.id}/r`), mine = /(-say|\/r)$/.test(clip), t = u.tests.find((y) => y.id === clip), b = u.bank.find((y) => y.id === clip);
  const p: Phrase | Voice | null | undefined = t?.listen ?? (b ? { ja: b.audio, zh: b.zh, kana: b.kana ?? b.read, ruby: b.ruby, recording: b.recording } : clip.endsWith('-say') ? u.say[line] : mine ? (line >= 100 ? ask?.variants[line - 100]?.reply : ask?.replies[line]) : ask?.variants[line]);
  return p ? { p: voice(p), me: mine } : null;
}
