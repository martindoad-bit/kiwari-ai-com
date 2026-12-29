// 【系统：进度】门：别的系统只从这里拿。先读 docs/系统.md。
/**
 * 打开看一眼就知道三样：练了什么（today）、到哪了（words、lines、things）、练了多久（time、week、town）。
 * 数都是从记录里现算的，自己不存；只记一样小事：哪几栋房子看过了（seen.ts）。时间一律是秒，怎么写成字在 copy/progress.ts、due.ts、towns.ts。
 *
 * 今天要复习的，一天最多一百个（裁决 136），几页都从这儿拿，别自己数 dues：
 *   写几个　　首页、单词页：useProgress().due 的 words、lines。复习页、句子页：题备好了，把去掉出不了题的数传进来，useProgress({ lines })。
 *   做哪几个　t = todays(getLearn(), getMem(), day)。单词页 t.words（带 w:）；句子页 t.lines，加上【句子】的 dues 里他自己收来的头 t.own 句；复习页三样都要，「再来一组」传 more。
 *   做完了　　due.later 还有几个排在后面几天；due.next 最早哪天又有，后面排着的就是明天。
 */
import { useMemo, useSyncExternalStore } from 'react';
import { dayNo } from '../engine/day';
import { useBase, useLearn, useMem, useTime, type Base, type MemBox, type TimeBox } from '../store';
import { summary, type Summary } from '../time';
import type { Learn } from '../types';
import { build, type Built } from './build';
import { dueOf, linesOf, thingsOf, todayOf, wordsOf, type Bar, type Due, type Got, type Today } from './sum';

export { BUILD, build, HOUSES, type Built } from './build';
export { MOST, todays, type Todays } from './cap';
export { seeHouses, seenHouses } from './seen';
export { dueOf, type Bar, type Did, type Due, type Got, type Today } from './sum';

/** 首页那一条说这周。none 一秒都没练 ／ short 练过，可是哪天都不满一分钟：不能写「没有练习记录」，写这周练了多久（secs） ／ days 练了几天 */
export interface Week { state: 'none' | 'short' | 'days'; /** 满一分钟的有几天 */ days: number; /** 这周一共几秒 */ secs: number }
export interface Progress { words: Bar; lines: Bar; /** 会办的事 */ things: Bar; today: Today; due: Due; /** 今天三样各几秒、这周七天、一共 */ time: Summary; week: Week; /** 盖房子 */ town: Built }
export interface From { learn: Learn; mem: MemBox; time: TimeBox; base: Base }

export function progress(from: From, now: number, got?: Got): Progress {
  const { learn, mem } = from, day = dayNo(now), time = summary(from.time, now), secs = time.week.reduce((n, d) => n + d.all, 0);
  return {
    words: wordsOf(mem), lines: linesOf(mem), things: thingsOf(learn), today: todayOf(from, day, time.today.all), due: dueOf(learn, mem, day, got), time,
    week: { state: time.days ? 'days' : secs > 0 ? 'short' : 'none', days: time.days, secs }, town: build(time.total.all, time.today.all),
  };
}

/** 开着放了一夜再看：切回来的时候，看看是不是换了一天 */
const onShow = (f: () => void) => { document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); };
const today = () => dayNo(Date.now());
/** 记录一变就跟着变 */
export function useProgress(got?: Got): Progress {
  const learn = useLearn(), mem = useMem(), time = useTime(), base = useBase(), day = useSyncExternalStore(onShow, today), { words, lines } = got ?? {};
  return useMemo(() => progress({ learn, mem, time, base }, Date.now(), { words, lines }), [learn, mem, time, base, day, words, lines]); // eslint-disable-line react-hooks/exhaustive-deps
}
