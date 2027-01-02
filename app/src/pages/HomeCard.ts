/** 首页的几条判断：大卡放哪件事，「先听几句」放哪，练了多久那一条，三个入口还有几个，方图怎么分组。除了最底下的 speakOpens，都是纯函数；测试在 Home.test.ts */
import { UNITS } from '../content';
import { home, progress as words } from '../copy';
import { getTopics } from '../course';
import { headOf } from '../engine';
import { gradeOf } from '../grade';
import type { DeckView } from '../play/deck';
import { stepOf } from '../play/level';
import { baseOf, firstOf, resumeAt, stayKey, stayOf, stepClips, type Last, type Way } from '../play/list';
import type { Progress } from '../progress';
import { replyRound } from '../steps/reply';
import { getLearn, type MemBox, type TimeBox } from '../store';
import type { Learn } from '../types';
import { TOWNS } from '../world/atlas';
import { beginOf, heardIn, playable, tilesOf, type Begin } from './place-kit';

/** 方图：六组，一组三个，照生活分。寺子屋（0）不在组里，单独一条，在单词、句子、口语下面 */
export const GROUPS: { id: keyof typeof home.groups; places: number[] }[] = [
  { id: 'eat', places: [1, 2, 9] }, { id: 'out', places: [4, 15, 10] }, { id: 'sick', places: [5, 17, 8] },
  { id: 'house', places: [6, 3, 18] }, { id: 'paper', places: [11, 16, 12] }, { id: 'work', places: [7, 13, 14] },
];
export const TEMPLE = 0;
/** 一件都没听过的，从这些里挑：先后就是方图的先后。只有题、没有对话的不算 */
export const ALL = GROUPS.flatMap((g) => g.places).flatMap(tilesOf).filter((u) => UNITS[u].clips.length);

/* ---------- 大卡：听哪件事 ---------- */
/**
 * k 哪件事（'1.1'）或者哪个地方随机播放（'s1'）；way 键上写什么；clip 点了会放哪一段，练一练没有；here 现在放着的就是它。
 * own 是他自己停下的那一处，点了走 resumeLast；没有 own 是挑给他的，走 playUnit。first 一件都没听过；next 上一件听完、练完了，这是新的一件
 */
export interface Card { k: string; way: 'start' | Way; clip?: string; here: boolean; own?: true; first?: true; next?: true }
/** 停在哪不写的，点下去放的是头一段没听过的；再听一遍，从头一段起 */
const clipOf = (learn: Learn, { k, way, step, clip }: Last): string | undefined => (way === 'drill' ? undefined : clip ?? (way === 'again' ? stepClips(k, step)[0] : firstOf(learn, stepClips(k, step))));
/**
 * 这一件（k）听完、练完了，接下来推哪件：还没听过的，和停在半路的。先同一个地方的，再别处；同一个地方只剩他够不着的（far），先去别处找够得着的，都没有再回来推它。
 * 挑的规矩是 beginOf 的（裁决 134），先后跟地方页「先学这个」一样。都听过了，null
 */
function nextOf(learn: Learn, k: string, have: ReadonlySet<string> | null): Begin | null {
  const step = stepOf(learn.prefs), left = (us: string[]) => us.filter((u) => u !== k && UNITS[u].clips.length && (!heardIn(learn, u) || !!stayOf(learn, u, step)));
  const near = tilesOf(UNITS[k].scene), a = beginOf(learn, left(near), have), fits = (b: Begin | null) => !!b && (!b.far || b.way === 'resume'); if (fits(a)) return a;
  const b = beginOf(learn, left(ALL.filter((u) => !near.includes(u))), have); return fits(b) ? b : a ?? b;
}
const picked = (b: Begin | null, more: Pick<Card, 'first' | 'next'>): Card | null => (b?.clip && b.way !== 'drill' ? { k: b.unit, way: b.way, clip: b.clip, here: false, ...more } : null);
/**
 * 听过的，接着他停下的那一处：接哪一段、键上写什么，跟点下去放的是同一处算的（play/list.ts 的 resumeAt）。正放着的就是它，键是「继续听」：点了回播放页，不打断。
 * 那一处听完、练完了，推下一件（nextOf）；都听过了，才是「再听一遍」。平常想再听，去它自己那页。
 * 一件都没听过的，照裁决 134 挑（place-kit.ts 的 beginOf，跟地方页是同一条）。have：没网的时候，存着的几段，有网是 null。没网、停下的那件又放不出来，也从放得出来的里面挑；一件都放不出，null
 */
export function cardOf(learn: Learn, v: Pick<DeckView, 'src' | 'ids' | 'at' | 'playing' | 'before' | 'dial'>, have: ReadonlySet<string> | null = null): Card | null {
  const last = resumeAt(learn, v.dial), now = last && v.playing && !v.before ? stayKey(v.src, v.ids, v.at) : null;
  if (last && now && baseOf(now) === last.k) return { k: last.k, way: 'resume', clip: v.ids[v.at], here: true, own: true };
  if (last?.way === 'again') { const b = nextOf(learn, last.k, have), c = picked(b, b?.way === 'start' ? { next: true } : {}); if (c) return c; }
  if (last && (!have || canPlay(last.k, have, learn))) return { k: last.k, way: last.way, clip: clipOf(learn, last), here: false, own: true };
  return picked(beginOf(learn, ALL, have), last ? {} : { first: true });
}
/** 名字底下那行小字：头一回写那个键怎么用；别的写点了会听到哪一段。没有就不留空行 */
export const lineOf = ({ way, clip, first }: Card): string | undefined => (first ? home.first : clip && way !== 'again' ? headOf(clip)?.s : undefined);
/** 点了会听到几档的。练一练没有 */
export const stepIs = ({ clip }: Card) => (clip ? gradeOf(clip) : undefined);
/** 没网的时候放不放得出来。随机播放的，看那个地方有没有一件放得出来 */
export const canPlay = (k: string, have: ReadonlySet<string>, learn: Pick<Learn, 'clips'>): boolean => (UNITS[k] ? [k] : tilesOf(Number(k.slice(1)))).some((u) => playable(u, have, learn));

/**
 * 「先听几句，看看从哪开始」（/start）放哪。定过难度的不出；没网也不出，录音放不出来。
 * top 占着大卡：只在头一天，一件都没听过的时候。旁边照样有一件能直接听的，点了、听了，它就让开。
 * row 大卡底下一行：听过了，或者以前哪天练过了，还没定的。不挡着他接着听；定了、跳过了、说过太简单太难了，就没有了。
 * before 今天以前练过
 */
export const startOf = (learn: Pick<Learn, 'prefs'>, o: { online: boolean; heard: boolean; before: boolean }): 'top' | 'row' | null => (learn.prefs.grade || !o.online ? null : o.heard || o.before ? 'row' : 'top');

/**
 * 大卡底下多出来的一行，一次只一行。fresh 哪件事能试 5 个没听过的句子了：那是「会办的事」唯一的来路。
 * 两样都有，隔天轮着来：一直不点那一样，也不挡着另一样
 */
export const rowOf = (start: 'top' | 'row' | null, fresh: string | null, day: number): 'listen' | 'start' | 'try' | null => (start === 'top' ? 'listen' : start && !(fresh && day % 2 === 0) ? 'start' : fresh ? 'try' : null);

/* ---------- 练了多久 ---------- */
/** V19 以后记过没有 */
const ownTime = ({ days }: Pick<TimeBox, 'days'>): boolean => Object.values(days).some((on) => Object.entries(on).some(([who, x]) => !who.endsWith('-old') && Object.values(x).some((n) => n > 0)));
/**
 * 盖好了、还没去图鉴看过的房子里最新的那一栋；都看过了，null。seen：图鉴记着看过的几栋（progress 的 seenHouses）。
 * 一次攒出好几栋的只写最新的：看过它那条街，还有别的街上没看过的，接着写
 */
export function builtNews(built: Pick<Progress['town'], 'houses'>, seen: readonly string[]) {
  const id = built.houses.filter((h) => !seen.includes(h)).at(-1), town = TOWNS.find((t) => t.spots.some((h) => h.id === id));
  return town ? { town: town.id, house: town.spots.find((h) => h.id === id)! } : null;
}
/** 一天满这么多秒，才算练了一天：跟 src/time 的 days 是同一条线，亮着几个圆点，字里就写几天（有测试） */
const FULL = 60;
export interface Dot { /** 练了一天 ／ 练过，不满一分钟 ／ 没练、还没到 */ on: 'full' | 'some' | ''; today: boolean }
/**
 * 今天练了几分钟、这周哪几天练了。lines 一行到两行；big 头一行的数字放大：「不到 1 分钟」不放大，一眼只看见 1，会当成练了 1 分钟。从来没练过的，null：头一回来的人，不先给他看一排空的。
 * *
 * V19 以后一秒都没记过的也是 null：从 V18 升上来的，搬来的只有听对话的秒数（记在 `…-old` 上），照它写会把他练过的说少（前一天练了八分钟，写 1 分钟）。
 * box 只用来分这两样。练过一回就出，一共几分钟照旧连搬来的一起算。
 * 今天还没练的，写这周、一共练了多久；这周还没练的，只写一共：说的都是练过的，不说他缺了哪几天
 */
export function stripOf({ time, week }: Pick<Progress, 'time' | 'week'>, today: number, box: Pick<TimeBox, 'days'>): { lines: string[]; big: boolean; dots: Dot[] } | null {
  const { total } = time, now = time.today.all, all = words.time.total(total.all); if (!(total.all > 0) || !ownTime(box)) return null;
  const lines = week.state === 'none' ? [all] : now > 0 ? words.line(now, week.secs, week.days).split('，') : [words.line(0, week.secs, week.days), all];
  return { lines, big: (now > 0 ? now : week.days ? FULL : week.secs || total.all) >= FULL, dots: time.week.map((d) => ({ on: d.all >= FULL ? 'full' : d.all > 0 ? 'some' : '', today: d.day === today })) };
}

/* ---------- 单词、句子、口语 ---------- */
/** 今天还有几个：fresh 新的，due 要复习的 */
export interface Left { fresh: number; due: number }
/**
 * 只看记录就算得出，不用取词库、句库（九百多 KB）：一打开就有数，没网也有。新的跟 vocab、phrases 的 news 一样多；要复习的是【进度】封过顶的，一天最多一百个（裁决 136），跟 todays 一样多（都有测试）。
 * 新的：每天几个，减去今天学过的；剩下没学过的不够，就是剩下的几个
 */
export function leftOf(p: Pick<Progress, 'words' | 'lines' | 'today' | 'due'>, set: MemBox['set']): { words: Left; lines: Left } {
  const of = (k: 'words' | 'lines'): Left => ({ fresh: Math.max(0, Math.min(set[k] - p.today[k].fresh, p[k].all - p[k].seen)), due: p.due[k] });
  return { words: of('words'), lines: of('lines') };
}
/** 口语下面那行：今天开口练了多久；今天没有，写这周的；都没有，写它是什么。time：练习时间的开关 */
export function sayOf({ time }: Pick<Progress, 'time'>, on: boolean): string {
  const now = time.today.say, week = time.week.reduce((n, d) => n + d.say, 0); return !on || !(week > 0) ? home.speak : now > 0 ? words.line(now, 0, 0) : words.line(0, week, 0);
}
/**
 * 没网时「口语」打不打得开，看里面有没有一样做得成（和文桑聊要网，不算）：聊一个话题要话题的内容（tools/sw.template.js 跟单词、句子一起留着）；
 * 读不到，再照听后回答自己的办法凑一轮，凑得出也算。录音放不放得出来不看：那两页照样打得开。两样都读不到才失败
 */
export const speakOpens = (): Promise<unknown> => getTopics().catch(() => replyRound(getLearn(), ''));
