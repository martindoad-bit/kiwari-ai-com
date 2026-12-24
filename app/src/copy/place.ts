/** 地方：名牌、一个地方那一页、挑对话。名牌表和为什么这么叫，见 docs/文案.md 第 3 节 */
import { common } from './common';
import { play } from './play';

const { names } = common;

/** 名牌：门口挂的招牌。大场景的号 → 名牌 */
export const signs: Record<number, string> = {
  0: '寺子屋', 1: '便利店', 2: '定食屋', 3: '街坊', 4: '车站', 5: '诊所', 6: '家门口', 7: '公司', 8: '交番', 9: '居酒屋', 10: '电话亭', 11: '役所', 12: '不动产', 13: '会议室', 14: '总机', 15: '理发店',
};

export const place = {
  signs,
  back: common.tabs.home,
  /** 大标题下面：这个地方一共有多少，听过多少 */
  total: (all: number, heard: number) => (!heard ? `${all} 段对话` : heard >= all ? `${all} 段对话，都听过了` : `${all} 段对话，听过 ${heard} 段`),
  /** 主按钮：放挑好的这些 */
  play: names.playThese,
  sum: (n: number, secs: number) => `${n} 段，${common.about(secs)}`,
  /** 前面的听过了：从第几段接着放 */
  sumFrom: (n: number, at: number) => `${n} 段，从第 ${at} 段起`,
  /** 主按钮下面一行：现在挑的是哪些，点开能改。「基础、常见 · 轮着来」 */
  now: {
    /** 只挑了一件的写它的名字 */
    units: (n: number) => `挑了 ${n} 件事`,
    allLevels: '全部难度',
    levels: (names: string[]) => names.join('、'),
    /** 挑得很窄，又没写是哪件事：「只有「长对话」」「只有「常见」里没听过的」。几段，上面的按钮写着 */
    only: (names: string[], fresh: boolean) => `只有${names.map((x) => `「${x}」`).join('')}${fresh ? (names.length ? '里没听过的' : '没听过的') : ''}`,
    fresh: '没听过的',
    /** 读屏 */
    open: (now: string) => `${names.pick}，现在是：${now}`,
  },
  /** 展开以后最上面一行：现在怎么放，不是平常的连着听才有 */
  way: { name: play.fine.parts.play, flow: `换回「${names.flow}」` },
  /** 没网，这里又没存：大按钮换成放得出来的几处 */
  playSaved: (signs: string[]) => (signs.length > 3 ? `听存着的 ${signs.length} 处` : `听${signs.join('、')}`),
  /** 几处一起听，去「找」里挑 */
  morePlaces: '再加几处',
  /** 列表 */
  list: '对话',
  listAbout: '点一段，从那段往下放',
  /** 接着放的是这一段 */
  here: '从这段起',
  /** 前面听过的收着 */
  before: (n: number) => `前面还有 ${n} 段`,
  stopped: (line: number) => `停在第 ${line} 句`,
  /** 点过「会了」的不在列表里 */
  sure: (n: number) => `会了的 ${n} 段`,
  moreRows: (n: number) => common.moreClips(n),
  rowLabel: (name: string) => `从这段放：${name}`,
  marks: { heard: '听过', said: '讲过' },
  /** 一行右边的书签（读屏） */
  laterFor: (title: string) => `${names.later}：${title}`,

  /** 这样挑，一段也没有。按钮只放点了真会有的那一个 */
  none: {
    text: '这样挑，一段也没有',
    fresh: '听过的也要',
    levels: '别的难度也要',
    /** 挑了几件，那几件就是没有 */
    places: '别的事也要',
  },
  /** 价格、片假名这些没有对话 */
  onlyQuiz: '这里没有对话，只有题',
  quiz: { count: (all: number, done: number, right: number) => (done ? `${all} 题，做过 ${done} 题，对 ${right} 题` : `${all} 题`) },
  quizTag: '题',

  tools: {
    title: '还能做的',
    phrases: names.phrases, words: names.words, mine: names.mine, quick: names.quick, quiz: names.quiz, talk: names.talkWen, say: names.howToSay,
    /** 做题、找文桑聊一次只能一件：挑了不止一件时，点了先问是哪件 */
    which: (tool: string) => `${tool}：哪件事`,
  },
  /** 跟打工有关的 */
  work: '能不能打工，看在留资格',
  /** 归在别处、可是会来这里找的 */
  also: { title: '在别的地方', at: (sign: string, n: number) => `${sign}里，${n} 段` },
  /** 挑对话的几个开关 */
  filters: {
    title: names.pick,
    places: '地方', units: '哪些事', levels: '难度', order: '顺序',
    /** 什么都没挑 = 都要 */
    all: '全部',
    /** 挑了几样，写在开关名字旁边 */
    picked: (n: number) => `挑了 ${n} 件`,
    pickedPlaces: (n: number) => `挑了 ${n} 处`,
    /** 在选中的一处里再挑 */
    inside: (sign: string) => `${sign}里的事`,
    fresh: '只要没听过的',
    /** 记过的在前：手帐里有词、有说法才出 */
    orders: { mix: '轮着来', seq: '按顺序', rand: '打乱', met: '记过的在前' },
    /** 排法不藏着 */
    ordersAbout: { mix: '每件事轮着放一段，从没听过的开始', seq: '一件事放完，再放下一件，容易的在前', rand: '每次排得都不一样', met: '有手帐里的词、说法的，排在前面' },
    /** 读屏：一个开关后面有几段 */
    count: (name: string, n: number) => (n ? `${name}，${n} 段` : `${name}，这里没有`),
    quizOnly: (name: string) => `${name}，只有题`,
  },
};
