// 【功能】
/**
 * 课程：首页（/basics）、词汇表和挑生词（/basics/words/1-2）、一节的五步（/basics/lesson/1-03）、词汇复习（/basics/go）。
 * 几个名字在 common.names：课程 basics、词汇表 wordList、词汇复习 wordReview。每一节的标题、每一张词汇表的名字在课程的内容里，不在这里。
 * 别处已经有的叫法直接用，这里不再写：认识、不认识、其实不认识、继续、撤销、放回复习（review）；不知道、听听怎么说、轮到你（practice）；没说出来、说出来了、录音对比、不再复习、再来一组、结束练习（common.names）；答对了、没答对（play.quiz）；都听懂了、都说出来了、练完了（review.allRight、review.done）。
 * 没有录音的词和句子：common.sound.phone、common.sound.none。
 * 联着网却没读出来的，用 common.failed 和 common.retry。
 */
import { common } from './common';
import { play } from './play';
import { review } from './review';

const { names } = common;

export const basics = {
  /** 页面最上面的标题 */
  title: names.basics,

  /* ---------- 首页 /basics ---------- */
  /** 最上面那张卡，说接下来学哪一节。大字是那一节的标题，在内容里；下面是绿的 start */
  card: {
    /** 大字上面的小字：一节都没学过 */
    first: '从这一节开始',
    /** 大字上面的小字：学过几节了 */
    next: '下一节',
    start: '开始学',
    /** 都学完了：大字换成它，没有按钮 */
    done: '课程全部学完了',
    /** 都学完了，大字下面的小字 */
    after: '学过的词还会出现在复习里',
  },
  /** 卡下面的分段条，两栏。label 是读屏 */
  tabs: { lessons: '目录', words: names.wordList, label: '课程内容' },
  /* 「目录」最底下那一行去寺子屋，用现成的字：名字 place.signs[0]，小字 home.subs[0]（学数字、片假名） */
  /** 五组。「目录」「词汇表」两栏里的小标题，about 是小标题下面一行。键是课程里的 g */
  groups: {
    1: { name: '日常应答', about: '打招呼、要不要、没听懂时怎么说' },
    2: { name: '出门办事', about: '买东西、付钱、点餐、约时间' },
    /** 只考听，不考说 */
    3: { name: '店员用语', about: '店员和窗口说的客气话，能听懂就行' },
    4: { name: '聊聊自己', about: '吃喝、爱好、昨天做了什么' },
    5: { name: '表达想法', about: '为什么、喜欢什么、想做什么、哪个更好' },
  } as Readonly<Record<number, { name: string; about: string }>>,
  /** 「词汇表」一栏的两大块，about 是名字下面一行。键是课程里的 layer */
  layers: {
    1: { name: '核心词汇', about: '最常用的词，课程里一节一节学' },
    2: { name: '扩展词汇', about: '经常听到的词，能听懂就行' },
  } as Readonly<Record<1 | 2, { name: string; about: string }>>,
  /** 词汇表的一行，挑到一半停下的，右边的小字。没开始的不写，挑完的打勾 */
  half: '未完成',
  /** 读屏：打了勾的一节、一张 */
  doneOf: (name: string) => `${name}，已完成`,

  /* ---------- 词汇表 /basics/words/1-2 ---------- */
  /** 还没挑过、没挑完的一张 */
  pick: {
    /** 开始之前那一屏，按钮上面的一句 */
    about: '把不认识的词挑出来，认识的不用再学',
    /** 绿的按钮：没挑过 ／ 停在半路 */
    start: '开始挑生词', resume: '继续挑生词',
    /** 【学习】放完一个词，字还没出来，写在两个按钮上面。按钮是 review.strange、review.know；揭开以后左边是 review.not.word */
    ask: '认识这个词吗？',
    /** 顶上的小字：这一张还剩几个，正在问的也算 */
    left: (n: number) => `还有 ${n} 个`,
    /** 挑完了的标题，顶上写着是哪一张。下面分两栏，小标题是 review.strange 和 review.know */
    done: '挑完了',
    /** 挑完了，一个不认识的都没有：标题换成它 */
    all: '这些词全都认识',
    /** 「不认识」那一栏下面的一句。键是 layer：核心词汇在课程里学，扩展词汇直接进复习 */
    then: { 1: '这些词会在课程里学到', 2: '这些词已加入复习' } as Readonly<Record<1 | 2, string>>,
    /** 也是「不认识」那一栏下面的一句，只有核心词汇用：有的词在学过的小节里，已经在复习了，有的还没学到。一个都没学到用 then[1]，全都在复习了用 then[2] */
    mixed: '学过的已加入复习，没学过的会在课程里学到',
    /** 挑完了的两个按钮。最后一张没有 next */
    next: '下一张词汇表', leave: '返回词汇表',
  },
  /** 挑过的一张，每个词右边的小签。认识、不认识是挑的时候选的；听得懂、说得出是复习里考出来的，考出来了就换成它们 */
  mark: { yes: review.know, no: review.strange, ear: '听得懂', say: '说得出' },

  /* ---------- 一节 /basics/lesson/1-03 ---------- */
  /** 五步，写在顶上，现在是哪一步 */
  steps: { words: '新词', hear: '听一听', note: '用法', say: '说一说', end: '小结' },
  /** 读屏：顶上的进度 */
  stepAt: (n: number) => `第 ${n} 步，共 5 步`,
  /** 【学习】第一步：放完一个词，跟挑生词问的一样 */
  ask: '认识这个词吗？',
  /** 【学习】揭开以后，词下面那一句的小标题；第三步讲解下面几句的也是它 */
  ex: '例句',
  /** 【学习】第二步的题面，下面是两三个中文意思 */
  hear: names.saying,
  /** 【学习】第二步答完，两句摆在一起，点了都能放：上面的小标题 */
  pair: '两句的区别',
  /** 【学习】第四步的题面，下面是中文 */
  say: play.turn.pick,
  /** 第五步 */
  end: {
    title: '这一节学完了',
    /** 两栏的小标题 */
    words: '这一节的词', says: '这一节的句子',
    /** 「这一节的词」下面一句。那一栏只列这一节出过的词；早就划掉、没出过的不列。一个都没有，两样都不出 */
    added: '已加入复习',
    /** 去听一段：小标题，下面是那段对话的名字和绿的 names.start。这一节没有合适的对话，不出 */
    clip: '听一段用到这些词的对话',
    /** 底下两个不是绿的按钮。没有对话可听的，next 是绿的；最后一节没有 next */
    next: '学下一节', leave: '返回课程',
  },

  /* ---------- 词汇复习 /basics/go ---------- */
  go: {
    title: names.wordReview,
    /** 【学习】听：放一个词，下面三个中文意思，再加一个 practice.unknown */
    ear: '这个词是什么意思？',
    /** 【学习】说：下面是中文 */
    say: play.turn.pick,
    /** 顶上的小字：这一组还剩几个，正在问的也算 */
    left: (n: number) => `还有 ${n} 个`,
    /** 点了 names.noMore，底下出来的一条，旁边是 review.undo */
    gone: '这个词不再复习了',
    /** 练完一组，今天到日子的还有：标题是 part，不写「练完了」（review.done）；全对的照旧写 review.allRight。标题下面一行 rest，n 是还剩几个。再练一组的键是 names.again */
    part: '这一组练完了',
    rest: (n: number) => `还剩 ${n} 个，随时可以接着练`,
    /** 【学习】练完，没过的分两栏。听的里头有选错的，也有点了「不知道」的，所以不写「没答对」「没听懂」（docs/裁决.md 115、117） */
    weak: { ear: '刚才没听出来的词', say: '刚才没说出来的词' },
    /** 这两栏下面的一句：没过的第二天再来（review/words.ts） */
    again: '这些词明天会再出现',
    /** 【学习】练完，今天头一回算「听得懂」「说得出」的几个，小标题。每个词右边是 mark.ear、mark.say */
    fresh: '新掌握的词',
  },

  /* ---------- 打不开 ---------- */
  /** 【提示】没网，这一页的内容手机里又没有 */
  off: { home: '没网，课程打不开，连上再学', lesson: '没网，这一节打不开，连上再学', words: '没网，词汇表打不开，连上再看', go: '没网，词汇复习打不开，连上再练' },
  /** 【提示】地址不对。底下的按钮：end.leave、pick.leave */
  none: { lesson: '找不到这一节', words: '找不到这张词汇表' },
};
