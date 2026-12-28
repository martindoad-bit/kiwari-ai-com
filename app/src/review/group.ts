// 【系统：记忆｜核心循环】改用户感觉得到的规矩，先出方案。先读 docs/系统.md。
/** 今天这一组有哪些、先后怎么排；哪一问会了、哪件事熟了。纯函数，规则见 docs/产品设计.md 第 3、4 节 */
import { UNITS, unitOf } from '../content';
import { headOf } from '../engine';
import { dayNo } from '../engine/day';
import type { Card, Learn } from '../types';
import { idOf, isPlain, isFull, lackOf, noteOf, OFTEN, openOf, playsOf, pressed, RARE, spotOf, stuck, tired, topicOf, waitsOf, zhOnly } from './cards';
import { isSmall } from './small';
import { mineAt, minesIn } from './turns';

/** 一组最多几张；到日子的不够，凑到几张；练过的最多几张；抽查一天最多几张；单个的词最多几张；听的、换不出样子的最多几张；够挑的时候，同一件事最多几张，说的最多几张（一半） */
export const SIZE = 8, FULL = 5, DRILL = 3, SPOT = 2, WORDS = 3, PLAINS = 2, SAME = 2, SAYS = SIZE / 2;

/** 听 ／ 说 ／ 词和说法 ／ 对话。只用来排先后、分开写，真的怎么出看 show.ts */
export type How = 'ear' | 'say' | 'word' | 'talk';
const YOURS = /(-say|\/r)$/;
export function howOf(learn: Learn, key: string): How {
  if (key[0] === 'c') return 'talk';
  if (key[0] === 'q') return 'ear';
  const n = key[0] === 'n' ? noteOf(learn, key) : undefined, at = n?.from ?? spotOf(key);
  if (n && n.kind !== 'line') return 'word';
  if (YOURS.test(at.clip)) return 'say';
  if (!(mineAt(at.clip, at.line) || (n?.own && !n.id.startsWith('o:')))) return 'ear';
  // 听的时候按了「没听懂」的，哪怕是他自己那句：先听懂了，再让他说
  return openOf(learn, key).some((x) => x.lane === 'ear') ? 'ear' : 'say';
}
/** 说的是哪一问的事：「1.1-Q1」和它的答法「1.1-Q1/r」是同一问。用来把听的说的隔开 */
const askIn = (learn: Learn, key: string): string | null => { const n = key[0] === 'n' ? noteOf(learn, key) : undefined, topic = topicOf(learn, key); return /^.+-Q\d+/.exec(topic.includes('=') ? n?.from.clip ?? idOf(key) : topic)?.[0] ?? null; };
/**
 * 一段对话、一问、一句答法是哪件事里的。长对话的编号（1.L1）里没有写是哪件事，照名册：串着几件的，算同一个地方里的头一件，跟播放页写的（play/list.ts 的 homeOf）一样。
 * 对话的编号一律从这儿问，别直接用 unitOf：它只认得 1.1-01，拿到 1.L1 还给你 1.L1。没有这件事、那段撤了的，是 null
 */
export function homeUnit(id: string): string | null {
  const h = headOf(id), u = h && 'units' in h ? h.units.find((x) => UNITS[x]?.scene === h.scene) ?? h.units[0] : unitOf(id); return UNITS[u] ? u : null;
}
/** 是哪件事里的（1.1）：在哪段对话里听到的，就是那件事。便利店也有人这么问，可他是在定食屋没听懂的，写定食屋。自己加的没有 */
export function unitIn(learn: Learn, key: string): string | null {
  const src = key[0] === 'q' ? learn.cards[key]?.src : undefined, id = src ? spotOf(`m:${src}`).clip : key[0] === 'n' ? noteOf(learn, key)?.from.clip : key[0] === 'm' ? spotOf(key).clip : idOf(key);
  return id ? homeUnit(id) : null;
}

/** 在不在：收藏的那条删了、那段对话撤了，就当没有。只有中文的也不算：放进来时就点了「不再复习」，可从旧版的记录搬过来的，没有那个记号 */
const real = (learn: Learn, key: string) => (key[0] === 'n' ? !zhOnly(idOf(key)) && !!noteOf(learn, key) : unitIn(learn, key) !== null);
/** 复习里全部的东西。点了「不再复习」的不算；「はい、わかりました」这样谁都会的短答也不算（small.ts），他自己收藏的、真没说出来过还没过来的除外 */
export const keysOf = (learn: Learn): string[] => Object.keys(learn.cards).filter((k) => !learn.cards[k].off && real(learn, k) && (learn.cards[k].from === 'keep' || !isSmall(k) || openOf(learn, k).length > 0));

/** 收藏的最要紧，然后是没听懂的，然后是练过的 */
const RANK = { keep: 0, lost: 1, drill: 2 };
interface One { key: string; c: Card; how: How; unit: string | null; ask: string | null; /** 上次见是哪天；没见过的是 0。「先不出声」过了一眼的也算见过 */ seen: number; /** 过了几天了，跟该隔的比：越大越急 */ late: number; /** 该隔几天 */ wait: number; /** 听的、换不出样子的一句 */ plain: boolean; /** 同一段录音三十天里放够了，先歇着 */ full: boolean; /** 最近练的那天没过，或者还有一句没过来 */ missed: boolean; /** 还没过来的那句，最近是哪天没过的；没有是 0 */ open: number; /** 最后一回也没过 */ raw: boolean; /** 上次碰到它，按了「没听懂」：是哪天；没有是 0 */ lost: number }

/** 同一件事只来一样：先挑收藏的 */
function ones(learn: Learn, today: number): One[] {
  const by = new Map<string, One>();
  for (const key of keysOf(learn)) {
    const c = learn.cards[key], last = c.tried.at(-1), wait = waitsOf(learn, key)[c.step], lack = lackOf(learn, key)[0], open = lack?.day ?? openOf(learn, key)[0]?.day ?? 0, x: One = { key, c, how: howOf(learn, key), unit: unitIn(learn, key), ask: askIn(learn, key), seen: Math.max(last?.day ?? 0, c.saw ?? 0), late: (today - c.due + 1) / wait, wait, plain: isPlain(learn, key), full: isFull(learn, key, today), open, missed: stuck(learn, key) || open > 0, raw: key[0] === 'c' ? !!last && !last.ok : !!lack, lost: key[0] === 'c' ? 0 : pressed(learn, key, today) };
    const t = topicOf(learn, key), old = by.get(t); if (!old) { by.set(t, x); continue; }
    // 两样都到了日子，或者都没到：留收藏的那样；只有一样到了，就是它。今天已经见过其中一样的，整件事都算见过
    const due = (o: One) => Number(o.c.due <= today), pick = due(x) - due(old) || RANK[old.c.from] - RANK[c.from] || old.c.due - c.due, win = pick > 0 ? x : old;
    by.set(t, { ...win, seen: Math.max(old.seen, x.seen) });
  }
  return [...by.values()];
}
/** 急的在前；一样急的，收藏的先；再一样，先放进来的先 */
const urgent = (a: One, b: One) => b.late - a.late || RANK[a.c.from] - RANK[b.c.from] || a.c.at - b.c.at || (a.key < b.key ? -1 : 1);
/**
 * 到日子的比一组多的时候，先来哪些：上次没说出来的先，再是没听懂的，再是刚放进来、一次没见过的，各来几张，近的先——昨天的事，今天就该在；
 * 剩下的位子照急不急。不这么分的话，收得勤的人眼前永远是半个月前的
 */
const UNSAID = 3, MISSED = 2, NEW = 3;
/** 前 n 张，先一件事拿一张；不够再照先后补 */
const apart = (xs: One[], n: number): One[] => { const us = new Set<string>(), first = xs.filter((x) => !x.unit || (!us.has(x.unit) && us.add(x.unit))); return [...first, ...xs.filter((x) => !first.includes(x))].slice(0, n); };
function queue(due: One[]): One[] {
  const xs = [...due].sort(urgent), near = (a: One, b: One) => b.open - a.open || b.seen - a.seen || Number(b.raw) - Number(a.raw) || RANK[a.c.from] - RANK[b.c.from];
  const missed = xs.filter((x) => x.missed).sort(near), head = [...apart(missed.filter((x) => x.how === 'say'), UNSAID), ...apart(missed.filter((x) => x.how !== 'say'), MISSED), ...apart(xs.filter((x) => !x.seen && x.c.from !== 'drill').sort((a, b) => b.c.at - a.c.at), NEW)], on = new Set(head);
  return [...head, ...xs.filter((x) => !on.has(x)).sort((a, b) => Number(b.missed) - Number(a.missed))];
}
/** 凑数的，先拿换得出说法的：听一问的，每回放的是没听过的那句 */
const varied = (a: One, b: One) => Number(!!b.ask && b.how === 'ear') - Number(!!a.ask && a.how === 'ear');
const oldest = (a: One, b: One) => a.seen - b.seen || a.c.due - b.c.due || (a.key < b.key ? -1 : 1);

/** 照先后往里放，放到够 n 张：同一件事有数；练过的有数；抽查有数；单个的词先只放三个，这不是背单词，别的不够了再补几个 */
const fill = (into: One[], from: One[], n: number, drill: number, spot: number): One[] => {
  // 先一件事最多两张；别的事不够了，再多拿几张，凑到够一组就行。从头到尾只有一件事的，没得挑，照拿
  const one = new Set([...into, ...from].map((x) => x.unit)).size < 2, few = pour(into, from, n, drill, spot, WORDS, one ? n : SAME, SAYS), more = pour(few, from, one ? n : Math.min(n, FULL - 1), drill, spot, WORDS, n, SAYS);
  const words = pour(more, from, Math.min(n, FULL - 1), drill, spot, n, n, SAYS);
  // 说的先只放一半：「换你说」走一遍就进来好几句，不能一组全是要开口的。别的不够了，再拿说的补满
  return pour(words, from, n, drill, spot, WORDS, one ? n : SAME, n);
};
function pour(into: One[], from: One[], n: number, drill: number, spot: number, words: number, same: number, says: number): One[] {
  const out = [...into], count = (f: (x: One) => boolean) => out.filter(f).length;
  for (const x of from) {
    if (out.length >= n) break;
    // 一问的听和说各来一样，不来两样听的、两样说的。没说出来的那几句，都要来
    if (out.includes(x) || (x.ask && !x.missed && out.some((o) => o.ask === x.ask && o.how === x.how))) continue;
    if (x.how === 'say' && count((o) => o.how === 'say') >= says) continue;
    if (x.how === 'word' && count((o) => o.how === 'word') >= words) continue;
    if (x.c.from === 'drill' && !(x.missed && x.how === 'say') && count((o) => o.c.from === 'drill') >= drill) continue;
    if (x.wait >= RARE && count((o) => o.wait >= RARE) >= spot) continue;
    if (x.plain && count((o) => o.plain) >= PLAINS) continue;
    if (x.unit && count((o) => o.unit === x.unit) >= same) continue;
    out.push(x);
  }
  return out;
}
/** 排开：同一问的听和说一定隔开，同一件事尽量隔开，听的说的词混着；前面的尽量还在前面 */
function spread(xs: One[], before?: One): One[] {
  const left = [...xs], out: One[] = []; let prev = before;
  const n = (f: (x: One) => boolean) => left.filter(f).length;
  while (left.length) {
    const ask = (x: One) => !!prev && x.ask !== null && x.ask === prev.ask, same = (x: One) => !!prev && x.unit !== null && x.unit === prev.unit, other = (x: One) => x.how !== prev?.how;
    // 剩下的里面有一件事占了一大半：再不放它，最后就要挨着了
    const heavy = left.find((x) => !ask(x) && x.ask !== null && n((y) => y.ask === x.ask) * 2 > left.length) ?? left.find((x) => !same(x) && x.unit !== null && n((y) => y.unit === x.unit) * 2 > left.length);
    const next = heavy ?? left.find((x) => !same(x) && other(x)) ?? left.find((x) => !same(x)) ?? left.find((x) => !ask(x) && other(x)) ?? left.find((x) => !ask(x)) ?? left[0];
    left.splice(left.indexOf(next), 1); out.push(prev = next);
  }
  return out;
}

/** 头两张不放词：能换的，把后面头一张听的、说的提上来。同一问的听和说不提成挨着的 */
function wordsLater(xs: One[], from: number): One[] {
  const out = [...xs];
  for (let i = from; i < 2; i++) if (out[i]?.how === 'word') { const j = out.findIndex((x, k) => k > i && x.how !== 'word' && !(x.ask && x.ask === out[i - 1]?.ask)); if (j > 0) out.splice(i, 0, ...out.splice(j, 1)); }
  return out;
}
/** 还有同一件事挨着的：把后一张挪到最近的一个两边都不是这件事的地方。头一张不动，词不挪到头两张 */
function loosen(xs: One[]): One[] {
  const out = [...xs], near = (a: One | undefined, b: One | undefined) => !!a && !!b && ((a.unit !== null && a.unit === b.unit) || (a.ask !== null && a.ask === b.ask));
  for (let i = 1; i < out.length; i++) if (near(out[i - 1], out[i])) {
    const x = out[i], rest = out.filter((_, k) => k !== i), spots = rest.map((_, k) => k + 1).filter((p) => !near(rest[p - 1], x) && !near(x, rest[p]) && !(x.how === 'word' && p < 2)).sort((a, b) => Math.abs(a - i) - Math.abs(b - i));
    if (spots.length && !near(rest[i - 1], rest[i])) out.splice(0, out.length, ...rest.slice(0, spots[0]), x, ...rest.slice(spots[0]));
  }
  return out;
}
/** 同一段对话，至少隔几天再接一回话。一字不差的，隔得近了练的是记性 */
const TALK = 7;
/**
 * 最后一段接话：不用先收藏，默认就有。他收藏的、上次没接下来的，到了日子先来；再是没走过的：他没听懂过的那段、收藏的句子在的那段、最近听过的那段；都走过了，才轮到最久没走的，隔够七天。
 * 得有他说的话。都刚走过的，今天没有
 */
function talkFor(learn: Learn, today: number, all: One[]): string | null {
  const cs = all.filter((x) => x.how === 'talk' && today - x.seen >= TALK), due = cs.filter((x) => x.c.due <= today && (x.raw || x.c.from !== 'drill')).sort(urgent)[0]; if (due) return due.key;
  const lost = Object.entries(learn.cards).filter(([k, c]) => c.from === 'lost' && (c.src || k[0] === 'm')).sort(([, a], [, b]) => b.at - a.at).map(([k, c]) => (c.src ? spotOf(`m:${c.src}`) : spotOf(k)).clip);
  const kept = [...learn.book].sort((a, b) => b.at - a.at).map((n) => n.from.clip), heard = Object.entries(learn.clips).filter(([, c]) => c.heard).sort(([, a], [, b]) => b.at - a.at).map(([id]) => id);
  const ids = [...new Set([...lost, ...kept, ...heard])].filter((id) => id && !learn.cards[`c:${id}`] && minesIn(id)), id = ids.find((x) => minesIn(x) > 1) ?? ids[0];
  return id ? `c:${id}` : cs.sort(oldest)[0]?.key ?? null;
}

/**
 * 这一张放出来的，是不是他碰过的那句（跟着 show.ts 走）：他要说的；换不出样子的；还没考过的，放他收藏的、没听懂的那句；上次没过的，还放那一句。
 * 连错两回的、放够了的要换说法；一问答对过了，下回放的是没听过的说法：都不算
 */
function met(learn: Learn, x: One, today: number): boolean {
  if (x.how === 'say' || x.plain || !x.c.tried.length) return true;
  const miss = openOf(learn, x.key).find((o) => o.lane === 'ear' && o.line); return !!miss && !tired(learn, x.key, miss, today) && playsOf(learn, miss.line!, today) < OFTEN;
}
/** 他自己要多练的（提前复习、再来一组），头一张先挑谁：以前没过的，今天到最后也没过的，今天没见过的，今天补对了的 */
const opener = (x: One, today: number): number => (x.missed && x.seen < today ? 0 : x.raw ? 1 : x.seen < today ? 2 : x.missed ? 3 : 4);

/** 今天这一组有哪些，最多 8 张，已经排好先后：头一张就是最近没过的那句（首页写着「昨天没听懂的」，点进来就是它），再来两张有把握的；最后一张是接话。一张都没到日子是空的。more：不管到没到日子，从最久没见的里拿。
 * did：今天这一组里已经答过的。给了，就只排还剩的：它们照样占着位子和各样的份额（同一件事最多两张、套话最多两张……），接过一段话了不再接。宁可少一两张，不多出来 */
export function groupOf(learn: Learn, now: number, more = false, did: string[] = []): string[] {
  const today = dayNo(now), whole = ones(learn, today), every = whole.filter((x) => x.how !== 'talk'), all = every.filter((x) => !x.full), due = queue(all.filter((x) => x.c.due <= today && x.seen < today));
  const topics = new Set(did.map((k) => topicOf(learn, k))), into = every.filter((x) => topics.has(topicOf(learn, x.key))), talked = did.some((k) => k[0] === 'c');
  const talk = talked ? null : talkFor(learn, today, whole), size = talk || talked ? SIZE - 1 : SIZE, full = talk || talked ? FULL - 1 : FULL, spot = Math.max(0, SPOT - all.filter((x) => x.wait >= RARE && x.seen === today && !into.includes(x)).length);
  // 练过的最多三张，让着收藏的和没听懂的；今天一样收藏的、没听懂的都没有，就不让了
  const drill = [...into, ...due].some((x) => x.c.from !== 'drill') ? DRILL : SIZE;
  // 上次按了「没听懂」的几句，今天都来：先占一半，不算进各样的份额；别的照份额排；还有位子，剩下的几句再补进来。他按了三句，今天少一句还说「完成了」，就是漏了
  const lost = due.filter((x) => x.lost).sort((a, b) => b.lost - a.lost), first = lost.slice(0, Math.max(0, SIZE / 2 - into.filter((x) => x.lost).length)).slice(0, Math.max(0, size - into.length)), most = fill([...into, ...first], due, size, drill, spot);
  let got = [...most, ...lost.filter((x) => !most.includes(x))].slice(into.length, Math.max(most.length, size));
  // 该练的一张都没有，只为接话不开一组；他自己收藏的那段到了日子，才开
  if (!got.length && !more && !whole.some((x) => x.key === talk && x.c.from !== 'drill' && x.c.due <= today)) return [];
  if (more) {
    const rest = all.filter((x) => !got.includes(x) && !x.plain).sort(oldest).sort(varied);
    // 今天这一组里到最后也没过的，他点「再来一组」就是要再试试它们
    got = fill(got, rest.filter((x) => x.seen >= today && x.missed), Math.min(size, got.length + UNSAID), SIZE, SIZE);
    got = fill(got, rest.filter((x) => x.seen < today), size, SIZE, SIZE);
    // 今天见过的，别的不够了才再来，凑够五张就行
    got = fill(got, rest.filter((x) => x.seen >= today), full, SIZE, SIZE);
    // 只剩下换不出样子的、歇着的，点了也得有
    if (!got.length) got = fill(got, every.sort(oldest), size, SIZE, SIZE);
  }
  const sure = (x: One) => !x.missed && x.c.step > 0 && x.c.tried.length > 0;
  // 到日子的只有一两张，点进来就完了，没意思：从没到日子的里借几张，三天没见的才借，有把握的正好放开头
  // 今天已经答过几张的，连今天见过的一起数
  const room = into.length ? full - every.filter((x) => x.seen === today).length : full;
  if (!more && got.length < room) got = fill(got, all.filter((x) => !x.plain && x.c.due > today && x.seen && today - x.seen >= 3).sort((a, b) => varied(a, b) || Number(sure(b)) - Number(sure(a)) || oldest(a, b)), room, SIZE, 0);
  const missed = got.filter((x) => x.missed && x.seen < today).sort((a, b) => Number(b.raw) - Number(a.raw) || b.open - a.open || b.seen - a.seen || Number(a.how === 'word') - Number(b.how === 'word') || RANK[a.c.from] - RANK[b.c.from]);
  // 点了「提前复习」，头一张得是他碰过的：答对过的一问一换说法，就是没听过的句子，他会问「这是哪来的」。没有碰过的，才照旧
  const known = more ? [...missed, ...got.filter((x) => !missed.includes(x))].filter((x) => x.how !== 'word' && met(learn, x, today)).sort((a, b) => opener(a, today) - opener(b, today)) : [], head = [...known, ...missed].slice(0, 1), rest = got.filter((x) => !head.includes(x));
  const easy = got.length < 3 ? [] : spread(rest.filter((x) => sure(x) && x.how !== 'word').sort((a, b) => b.c.step - a.c.step).slice(0, got.length < 5 ? 1 : 2), head[0]);
  return loosen(wordsLater([...head, ...easy, ...spread(rest.filter((x) => !easy.includes(x)).sort((a, b) => Number(b.missed) - Number(a.missed)), easy.at(-1) ?? head[0])], head.length)).map((x) => x.key).concat(talk ?? []);
}
/** 换别的一张来：这一组里没有的事。到日子的先，再是三天没见的；没有了是 null */
export function spareOf(learn: Learn, now: number, not: string[]): string | null {
  const today = dayNo(now), topics = new Set(not.map((k) => topicOf(learn, k))), asks = new Set(not.map((k) => askIn(learn, k))), all = ones(learn, today).filter((x) => x.how !== 'talk' && !x.full && x.seen < today && !topics.has(topicOf(learn, x.key)) && !(x.ask && asks.has(x.ask)));
  const words = not.filter((k) => howOf(learn, k) === 'word').length, plains = not.filter((k) => isPlain(learn, k)).length, ok = (x: One) => (x.how !== 'word' || words < WORDS) && (!x.plain || plains < PLAINS);
  /** 这一组里还没有两张的事，先；说的够一半了的，后 */
  const says = not.filter((k) => howOf(learn, k) === 'say').length, roomy = (x: One) => ok(x) && (x.how !== 'say' || says < SAYS) && not.filter((k) => unitIn(learn, k) === x.unit).length < SAME, due = queue(all.filter((x) => x.c.due <= today));
  return (due.find(roomy) ?? due.find(ok) ?? all.filter((x) => !x.plain && x.c.due > today && x.seen && today - x.seen >= 3).sort((a, b) => varied(a, b) || oldest(a, b)).find(ok))?.key ?? null;
}

/* ---------- 会了、熟了 ---------- */
const NEED = 0.6, REST = 7;
/** 这一问会了没有。什么时候算会，看 cards.ts 的 bloom */
export const askKnown = (learn: Learn, ask: string): boolean => learn.blooms[ask] !== undefined;
/** 开了花的每一问：在哪个地方、哪件事、第几天开的，最近开的在前。「会了的」那页用 */
export const bloomed = (learn: Pick<Learn, 'blooms'>): { scene: number; unit: string; ask: string; at: number }[] =>
  Object.entries(learn.blooms).flatMap(([ask, at]) => { const unit = unitOf(ask), u = UNITS[unit]; return u ? [{ scene: u.scene, unit, ask, at }] : []; }).sort((a, b) => b.at - a.at || (a.ask < b.ask ? -1 : 1));
/** 没有人问话的几件事（价格、广播）：听过的、题库里答对的，攒够这么多，最早的过了七天，就可以试 */
const ENOUGH = 8;
/** 一件事到哪了。tryNow：六成的问开了花，就可以试没听过的（花本身已经隔了几天）；没有人问话的事，还是要过七天。试过没过的，七天以后再来。done：熟了 */
export function unitState(learn: Learn, unit: string, now = Date.now()): { asks: number; known: number; tryNow: boolean; done: boolean } {
  const u = UNITS[unit], asks = u?.asks ?? 0, done = !!learn.done[unit], tried = learn.tries[unit], today = dayNo(now);
  if (!u) return { asks, known: 0, tryNow: false, done };
  const days = asks ? Array.from({ length: asks }, (_, i) => learn.blooms[`${unit}-Q${i + 1}`]).filter((d) => d !== undefined).sort((a, b) => a - b)
    : [...u.clips.filter((c) => learn.clips[c.id]?.heard).map((c) => learn.clips[c.id].at), ...Object.keys(learn.bank).filter((k) => unitOf(k) === unit && learn.bank[k].last).map((k) => learn.bank[k].at)].map(dayNo).sort((a, b) => a - b);
  const need = asks ? Math.ceil(asks * NEED) : Math.max(1, Math.min(ENOUGH, Math.ceil((u.clips.length + u.bank) * NEED))), at = days[asks ? need - 1 : 0];
  return { asks, known: asks ? days.length : 0, tryNow: !done && days.length >= need && (asks > 0 || today - at >= REST) && !(tried !== undefined && today - dayNo(tried) < REST), done };
}
/** 「没听过的，试 5 句」过了 */
export const pass = (learn: Learn, unit: string, now: number): Learn => ({ ...learn, done: { ...learn.done, [unit]: learn.done[unit] ?? now } });
