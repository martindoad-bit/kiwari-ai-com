/** 首页的几条判断：最上面那张大卡出什么，是下一节课还是对话；「课程」那块写什么，方图怎么分组。纯函数，测试在 Home.test.ts */
import { UNITS } from '../content';
import { home } from '../copy';
import type { CourseHead, CourseWord } from '../course';
import { headOf } from '../engine';
import { dayNo } from '../engine/day';
import { allOf, baseOf, firstOf, homeOf, lastStay, pileOf, stayKey } from '../play/list';
import { resumeOf, type Resume } from '../play/resume';
import type { DeckView } from '../play/deck';
import { nextLesson, wordsLeft } from '../review/words';
import type { Base } from '../store';
import type { Learn } from '../types';
import { playable, tilesOf } from './place-kit';

/** 方图：六组，一组三个，照生活分。寺子屋（0）不在组里：从「课程」里进；课程关了（flags.ts），才在最下面单独一条 */
export const GROUPS: { id: keyof typeof home.groups; places: number[] }[] = [
  { id: 'eat', places: [1, 2, 9] }, { id: 'out', places: [4, 15, 10] }, { id: 'sick', places: [5, 17, 8] },
  { id: 'house', places: [6, 3, 18] }, { id: 'paper', places: [11, 16, 12] }, { id: 'work', places: [7, 13, 14] },
];
export const TEMPLE = 0;

/** 一段都没听过的，从这件事开始 */
export const FIRST_UNIT = '1.1';
/** k 哪件事（'1.1'）或者哪个地方随机播放（'s1'）；way 键上写什么；clip 点了会放哪一段：开始听是头一段，继续听是停着的那段，别的没有；here 现在放着的就是它；tip 不是他自己点过的，是刚学完的那节课推荐的（tipOf） */
export interface Card { k: string; way: 'start' | Resume['way']; clip?: string; here: boolean; tip?: true }
/** 大卡放哪件事。接哪一段、键上写什么，跟点下去放的是同一处算的（play/resume.ts）。正放着的就是它，键是「继续听」：点了回播放页，不打断 */
export function cardOf(learn: Learn, v: Pick<DeckView, 'src' | 'ids' | 'at' | 'playing' | 'before' | 'dial'>): Card {
  const last = resumeOf(learn, v), k = last?.k ?? FIRST_UNIT, now = v.playing && !v.before ? stayKey(v.src, v.ids, v.at) : null;
  if (now && baseOf(now) === k) return { k, way: 'resume', clip: v.ids[v.at], here: true };
  return last ? { k, way: last.way, clip: last.clip, here: false } : { k, way: 'start', clip: firstOf(learn, pileOf(k, learn.prefs.level)), here: false };
}
/** 名字底下那行小字：头一次写那个键怎么用，停在半路的、课推荐的写是哪一段。没有就不留空行 */
export const lineOf = ({ way, clip, tip }: Pick<Card, 'way' | 'clip' | 'tip'>): string | undefined => (way === 'start' && !tip ? home.first : clip ? headOf(clip)?.s : undefined);
/** 没网的时候放不放得出来。随机播放的，看那个地方有没有一件放得出来 */
export const canPlay = (k: string, have: ReadonlySet<string>, learn: Pick<Learn, 'clips'>): boolean => (UNITS[k] ? [k] : tilesOf(Number(k.slice(1)))).some((u) => playable(u, have, learn));

/* ---------- 大卡接着他上次做的：学课，还是听对话 ---------- */
/** 最近哪天学的课：学完一节，学到一半答过几个词，挑过生词，都算。一节都没学完过的是 0：大卡还是头一次来的样子。词汇复习不算，那是另一样 */
export const studiedOn = (b: Base): number => { const done = Object.values(b.lessons); return done.length ? Math.max(...done, ...Object.values(b.words).flatMap((m) => m.sift?.day ?? [])) : 0; };
/** 最近一回听对话是几点，没听过是 0。只算他自己点进去听的：学完一节顺手听的那段、复习里点开看一眼的，不改「停在哪」，也不算 */
export function heardAt(learn: Learn): number {
  const k = lastStay(learn), xs = k && UNITS[k] ? allOf(k).flatMap((id) => learn.clips[id] ?? []) : [];
  // 一件事放完了，停的地方就清掉了：再看它的每一段自己记的
  return Math.max(0, ...Object.values(learn.stays).map((s) => s.at), ...xs.map((c) => Math.max(c.at, c.stopAt ?? 0)));
}
export type Side = 'lesson' | 'talk';
/** 上次看首页：几点；那时候课程做到哪（did）；大卡是哪一样。只记在这回打开里 */
export interface Seen { t: number; did: number; side: Side }
/** 课程做了多少：学完几节、碰过几个词。只用来看有没有多出来 */
export const didOf = (b: Base): number => Object.keys(b.lessons).length + Object.keys(b.words).length;
/**
 * 大卡是哪一样：最近一回做的是学课，就是下一节课；是听对话，照旧。
 * 课程只记到哪一天，没有几点：同一天两样都做了，算学课（先底子，后对话，学完一节本来就接着去听）。
 * 这回打开以后看过首页的，分得更清：课程没有多学，后来又听了的，是听对话；两样都没做，还是上次那样，不来回换
 */
export function sideOf(learn: Learn, b: Base, seen: Seen | null): Side {
  const day = studiedOn(b), at = heardAt(learn); if (!day) return 'talk';
  if (seen && seen.did === didOf(b)) return at > seen.t ? 'talk' : seen.side;
  return !at || day >= dayNo(at) ? 'lesson' : 'talk';
}
/** 大卡只要课程目录里的这些 */
export type Lessons = CourseHead['lessons'];
/** 接下来学哪一节。都学完了没有 */
export const lessonOf = (b: Base, lessons: Lessons): Lessons[number] | undefined => { const id = nextLesson(b, { lessons, sets: [], topics: [] }); return lessons.find((l) => l.id === id); };
/** 存在手机里的那份目录。读不懂、缺了东西的，当没有 */
export function lessonsFrom(raw: string | null): Lessons | null {
  try { const x: unknown = JSON.parse(raw ?? 'null'); return Array.isArray(x) && x.length && x.every((l) => typeof l?.id === 'string' && typeof l.title === 'string' && typeof l.point === 'string' && Array.isArray(l.words)) ? (x as Lessons) : null; } catch { return null; }
}
/** 上回听对话以后学完的几节，推荐去听的那一段里，还没听过的（跳过去的也不再提），刚学完的先。can：没网的时候，放得出来的才给 */
export function tipOf(learn: Learn, b: Base, lessons: Lessons, can: (clip: string) => boolean): string | null {
  const at = heardAt(learn), since = at ? dayNo(at) : 0, fresh = (id: string) => { const c = learn.clips[id]; return !!headOf(id) && !c?.heard && !c?.passed; };
  const xs = lessons.flatMap((l, n) => (l.clip && b.lessons[l.id] >= since && fresh(l.clip) && can(l.clip) ? [{ clip: l.clip, day: b.lessons[l.id], n }] : []));
  return xs.sort((p, q) => q.day - p.day || q.n - p.n)[0]?.clip ?? null;
}
/** 听对话那边出哪件事：有课推荐的就是它；没有、正放着别的，照 cardOf */
export function talkOf(learn: Learn, v: Parameters<typeof cardOf>[1], tip: string | null): Card {
  const c = cardOf(learn, v); if (!tip || c.here || c.clip === tip) return c; const here = v.playing && !v.before && v.ids[v.at] === tip;
  return { k: homeOf(tip), way: here || learn.clips[tip]?.stop ? 'resume' : 'start', clip: tip, here, tip: true };
}

/* ---------- 「课程」那一块 ---------- */
/** 学过、挑过词的，才值得去读课程（整份不小）。头一次来的人用不着：那块写的是它自己是什么 */
export const begun = (b: Base): boolean => [b.lessons, b.words, b.says].some((x) => Object.keys(x).length > 0);
/** 名字下面那行小字。还没读到、读不到的（null），写它是什么。核心的词有的还没排进哪一节，手上的学完了也不说「全部学完了」 */
export function courseLine(b: Base, head: CourseHead | null): string {
  const { about, next, done } = home.course; if (!head || !Object.keys(b.lessons).length) return about;
  const id = nextLesson(b, head), l = head.lessons.find((x) => x.id === id); if (l) return next(l.title);
  const taught = new Set(head.lessons.flatMap((x) => x.words)); return head.sets.every((s) => s.layer !== 1 || s.words.every((w) => taught.has(w))) ? done : about;
}
/** 有没有词要复习：点进去真有得练才算。只剩要听的，又没有录音、手机也念不出（phone）的，不算 */
export const wordsWait = (b: Base, words: Record<string, CourseWord>, now: number, phone: boolean): boolean => wordsLeft(b, words, now, (x) => x.lane === 'say' || phone || !!words[x.id]?.recording) > 0;
