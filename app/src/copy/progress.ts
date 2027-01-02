// 【功能】
/**
 * 练习时间和进度：首页那一条、「我的」里的几块。
 * 时间一律传秒：练了多久往少里算，还差多久往多里算，不多报。
 */
import { common } from './common';
import { place } from './place';

const { names } = common;

const hm = (min: number) => [min >= 60 && `${Math.floor(min / 60)} 小时`, (min % 60 || !min) && `${min % 60} 分钟`].filter(Boolean).join(' ');
/** 练了多久：「18 分钟」「1 小时 5 分钟」「不到 1 分钟」 */
const spent = (secs: number) => (secs > 0 && secs < 60 ? '不到 1 分钟' : hm(Math.floor(secs / 60)));
/** 接在「练了」后面：数字开头的空一格，「不到 1 分钟」不空 */
const trained = (secs: number) => `练了${/^\d/.test(spent(secs)) ? ' ' : ''}${spent(secs)}`;
/** 还差多久 */
const left = (secs: number) => hm(Math.max(1, Math.ceil(secs / 60)));
const DAYS = ['一', '二', '三', '四', '五', '六', '日'];
const did = (fresh: number, old: number) => [fresh && `新学 ${fresh} 个`, old && `复习 ${old} 个`].filter(Boolean).join('，');

export const progress = {
  spent, left,

  /**
   * 首页那一条，点了去「我的」。secs：今天几秒；week：这周一共几秒，今天的也在里面；days：这周练了几天，满一分钟的才算（time 的 summary）。
   * 每天都不满一分钟的，days 是 0，可是真练过：写练了多久，不写「没有记录」，也不写「0 天」
   */
  line: (secs: number, week: number, days: number) => [secs > 0 && `今天${trained(secs)}`, days ? `这周练了 ${days} 天` : week >= 60 || (week > 0 && !(secs > 0)) ? `这周${trained(week)}` : ''].filter(Boolean).join('，') || '这周还没有练习记录',

  /* ---------- 「我的」：练习时间 ---------- */
  time: {
    title: names.time,
    /** 今天的大字，上面的小字是 common.day.today */
    today: spent,
    /** 今天的时间分三样，每样右边写 spent */
    what: { hear: '听对话', say: names.speak, quiz: '做题' },
    /** 七根柱子上面的小标题 ／ 柱子下面的字，周一起 ／ 读屏：「周三，18 分钟」 */
    week: '这周', days: DAYS, day: (i: number, secs: number) => `周${DAYS[i]}，${spent(secs)}`,
    /** 最下面一行：从开始用到现在 */
    total: (secs: number) => `一共${trained(secs)}`,
    /** total 下面一行小字，只给 V19 以前就在用的人（时间里有 `-old` 那一份的）：那时候课程、复习、开口都没记，一共的数比他真练的少。一行只放得下十三个字；现在三样都记，上面那张卡看得见 */
    old: '更新前只记了听对话的时间',
    /** 再下面一行，点了去图鉴。secs：离下一栋还差几秒。两条街都盖好了，用 towns.done */
    next: (secs: number) => `再练 ${left(secs)}，图鉴里会多一栋房子`,
    /** 刚盖好一栋，首页那一条上写它，点了去图鉴那条街。旁边没有房子的图，所以写清在图鉴里；「我的」里有图，用 towns.fresh。name 是 towns.houses 里的 */
    built: (name: string) => `图鉴里的${name}盖好了`,
  },

  /* ---------- 「我的」：今天练了什么 ---------- */
  today: {
    title: '今天练了什么',
    /** 一样一行，左边是名字（names.vocab、names.sentences、place.clips），右边是这几句。是 0 的那样不出 */
    words: did, lines: did,
    clips: (n: number) => `听完 ${n} 段`,
    /** 今天什么都没做 */
    none: '今天还没有练习记录',
  },

  /* ---------- 「我的」：学到哪了 ---------- */
  title: '学习进度',
  /** 三行，名字是 names.vocab、names.sentences、things.name，右边是它：「已掌握 128 / 2000」。单词页、句子页的标题下面也用 */
  known: (n: number, all: number) => `${names.known} ${n} / ${all}`,
  /** 第三行：练熟了几件事。about 是名字下面一行，说清数的是什么 */
  things: {
    name: place.clips, about: '结账算一件，问路算一件',
    /** 点了问号，接在下面的 about 后面（练过变形的，中间还有 forms.how），另起一段：一件事怎么算掌握。照 progress/sum.ts 的 thingsOf（learn.done）写：六成的问在三个不同的日子答对过，出「试 5 个新句子」，对四个就过，以后不收回 */
    how: `${place.clips}里的一件事，隔几天练几回，它那一页会出现「${place.tryNew}」。答对 4 个，就算${names.known}。`,
  },
  /**
   * 单词、句子怎么算掌握：复习页一直摆着，单词页、句子页、「我的」点开才出，都是这一段。照裁决 142、memory 的 stateOf 写。只说两件事：凭什么说他会了，什么时候会掉回来。
   * 凭什么：三个不同的日子答对过、换过两种问法、要说的真说出来过一回；算出来隔 21 天以上才用再考，写成「估计三个星期内忘不了」（写「不用再复习」，猜的人当成是会了以后的好处）。
   * 想得久、说得不顺的，不打回去，所以不写
   */
  about: `在不同的三天、换着问法都答对，估计三个星期内忘不了，就算${names.known}。要开口说的句子，还得说对过一次。答错或蒙对，会回到「${names.learning}」。`,
};
