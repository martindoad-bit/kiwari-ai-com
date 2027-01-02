// 【功能】
/**
 * 变形（寺子屋里的动词变形、形容词变形）：首页、一种形、练、看中文说、动词表。每种形一行用途、讲解、例外在内容里（content/forms.json）。
 * 形的名字只写在这里：首页和寺子屋等不到内容，所以页面一律用 forms.name，不用内容里的。
 * 别处已经有的叫法直接用，这里不再写：还剩几个、答对了、没答对、再问一次（quiz.left、right、wrong、again）；继续（quiz.next，最后一题也是它，所以不写「下一题」）；
 * 再听一遍（common.replay）；不方便出声、恢复出声（quiz.quiet、loud）；需要再练、结束练习（quiz.over.wrong、leave）；再来一组（quiz.over.more）；网址不对（common.noPage）；没声音的几句（common.sound）。
 * 练的时候，题面只有下面的 ask：点词尾的写要变成什么；放进句子的不写，中文、空格、几个键摆在一起，看得出要做什么。
 */
import { common } from './common';

const { names } = common;

type Of = 'verb' | 'adj';
/** 题里的那个词，传 q.word 就行 */
interface Word { ja: string; kana: string; of: Of; type: 1 | 2 | 3 }
/** 错在哪：src/forms/ask.ts 的 Why，一字不差。下面的不认识上面的，所以这里照抄一份；那边多一种、改一种，页面传进来的时候类型对不上，就知道这里没跟上 */
type Why =
  | { code: 'rule'; ends: string[]; to: string[]; any?: true } | { code: 'voice'; ends: string[]; to: string[]; more: boolean }
  | { code: 'suru'; word: string } | { code: 'as2'; word: string; like: boolean } | { code: 'as1'; word: string }
  | { code: 'odd'; word: string; base: string } | { code: 'asI'; word: string } | { code: 'asNa'; word: string } | { code: 'no'; word: string }
  | { code: 'type'; word: string; type: 1 | 2 | 3; got: number; like: boolean } | { code: 'use'; want: string; got: string };

/**
 * 【学习】十七种形。name 名字，全 App 就这一个叫法。ask 点词尾的题面，不写的是「变成て形」。
 * mean 只给「用错了形」那句用：这种形是干什么的，只写一个，几个字（320 宽、最大字号，整句两行）。两种形摆在一起要看得出差别。
 * here 是句子里该用它的时候，代替 mean。て形用处太多，写「正在…」，「可以开窗吗」就对不上；那些句子一样的是后面都还接着话。点错成て形的时候不能这么写：「睡觉前」后面也接着话。
 * 都不拿「…」开头：紧挨着括号的「…」，ui/zh.ts 切开的时候会挪到括号外面去，「（…的）」变成「…（的）」
 * 形容词的名字不拿变好的样子叫（くない形）：那就是答案。接动词、接名词说的是它后面跟着什么，接动词看名字就够了，没有 mean
 */
const FORMS: Record<string, { name: string; mean?: string; here?: string; ask?: string }> = {
  type: { name: '动词分类', ask: '这是哪一类？' },
  masu: { name: 'ます形', mean: '客气地收尾' },
  te: { name: 'て形', mean: '正在…', here: '后面接着说' },
  ta: { name: 'た形', mean: '做了、做过' },
  nai: { name: 'ない形', mean: '不…' },
  dic: { name: '辞书形', mean: '原来的样子', ask: '变回辞书形' },
  can: { name: '可能形', mean: '能…、会…' },
  yo: { name: '意向形', mean: '提议、打算' },
  ba: { name: 'ば形', mean: '要是…' },
  do: { name: '命令形', mean: '口气很冲' },
  pass: { name: '被动形', mean: '被…' },
  make: { name: '使役形', mean: '让…做' },
  'a-nai': { name: '否定形', mean: '不…' },
  'a-ta': { name: '过去形', mean: '昨天、以前' },
  'a-te': { name: 'て形', mean: '又…又…', here: '后面接着说' },
  'a-ku': { name: '接动词', ask: '后面要接动词' },
  'a-na': { name: '接名词', mean: '什么样的', ask: '后面要接名词' },
};
const name = (form: string): string => FORMS[form]?.name ?? '';
/** 「て形（正在…）」 */
const told = (form: string, mean = FORMS[form]?.mean) => name(form) + (mean ? `（${mean}）` : '');

/** 动词三类：分类那一题的三个键（键上是 1、2、3）、动词表的三段。形容词两种：形容词表的两段 */
const TYPES: Record<Of, Record<string, string>> = { verb: { 1: '一类', 2: '二类', 3: '三类' }, adj: { 1: 'い形容词', 2: 'な形容词' } };

/** 【学习】一条规则：「む、ぶ、ぬ → んで」。没有词尾的（静か → 静かな）是直接加，前后一样的（高い店）是不用变 */
const arrow = (ends: string[], to: string[]) => (ends.join() === to.join() ? `${ends.join('、')}不用变` : ends.join('') ? `${ends.join('、')} → ${to.join('、')}` : `直接加${to.join('、')}`);

/** 【学习】为什么是这一类：看る前面的音 */
function kind({ ja, kana, type }: Word, like = false): string {
  if (type === 3) return kana.endsWith('する') ? '带する的都是三类' : '三类只有来る和带する的';
  if (type === 2) return `${ja}是二类：る前面的音是 ${/[いきぎしじちにひびみり]る$/.test(kana) ? 'i' : 'e'}`;
  return like ? `${ja}看着像二类，其实是一类` : kana.endsWith('る') ? `${ja}是一类：る前面的音不是 i、e` : `${ja}是一类：结尾不是る`;
}
/** 【学习】浊音弄反了：对的那个假名 ／ 他点的。to 是 んで、more 是 false（漏了两点）→「是で，不是て」 */
function dots([to]: string[], more: boolean): string {
  const flip = (c: string) => (more ? `${c}\u3099`.normalize('NFC') : c.normalize('NFD').replace('\u3099', '')), right = [...to].find((c) => [...flip(c)].length === 1 && flip(c) !== c);
  return right ? `是${right}，不是${flip(right)}：` : '';
}
/** 【学习】自己一套的，键是 Why 的 base。写的都得在哪种形里都成立：行く只有て形、た形不一样，ある只有ない形 */
const ODD: Record<string, (word: string) => string> = {
  いく: () => 'く结尾的，只有行く例外：行って、行った',
  ある: () => 'ある的ない形就是ない，不说あらない',
  いい: () => 'いい按よい变：よくない、よかった',
  する: (word) => (word === 'する' ? 'する是三类，每种形单独记' : `${word}是三类，跟着する变`),
  くる: () => '来る是三类，每种形单独记',
};
/** 【学习】错在哪，一种一句 */
const WHY: { [C in Why['code']]: (x: Extract<Why, { code: C }>, w: Word) => string } = {
  // る结尾的，一类、二类变法不一样，先说它是哪一类：「食べる是二类：る → て」。any 是哪一类都一样变（ば形、被动形），说了反倒像只有二类这样
  rule: ({ ends, to, any }, w) => `${w.of === 'verb' && w.kana.endsWith('る') && !any ? `${w.ja}是${TYPES.verb[w.type]}：` : ''}${arrow(ends, to)}`,
  voice: ({ ends, to, more }) => dots(to, more) + arrow(ends, to),
  suru: ({ word }) => `${word}自己就是动词，不加する`,
  as2: ({ like }, w) => kind(w, like),
  as1: (_, w) => kind(w),
  odd: ({ word, base }) => ODD[base]?.(word) ?? `${word}不照规则变，单独记`,
  // きれい、嫌い：写出来也是い结尾，最容易认错
  asI: ({ word }) => (word.endsWith('い') ? `${word}看着像い形容词，其实是な形容词` : `${word}是な形容词，不照い形容词变`),
  asNa: ({ word }) => `${word}是い形容词，不照な形容词变`,
  no: ({ word }, w) => (w.type === 2 ? `${word}接名词加な，不加の` : `${word}直接接名词，不加の`),
  type: ({ word, type, got, like }, w) => (got === 3 ? `${word}是${TYPES.verb[type]}，三类只有来る和带する的` : kind(w, like)),
  use: ({ want, got }) => `是${told(want, FORMS[want]?.here)}，不是${told(got)}`,
};

/** 页面、寺子屋里那两条、标签页上的名字 */
const TITLE = { verb: '动词变形', adj: '形容词变形' };

export const forms = {
  title: TITLE,
  /** 「て形」。没有这种形给空的 */
  name,
  types: TYPES,
  arrow,

  /** 寺子屋里，名字（title）下面一行。form 是 formsLine 给的。没练过的写里头练什么，不写「变形」是什么，举个例子就看得懂 */
  line: (of: Of, form: string | null) => (form && name(form) ? `学到${name(form)}` : of === 'verb' ? '把読む变成読んで、読んだ' : '把高い变成高くない、高かった'),

  /* ---------- 变形首页 /forms/verb、/forms/adj ---------- */
  /** 最上面那张卡，形的名字上面的小字。on：练过，还没走完 ／ next：头一回碰到。一次都没练过的不写，按钮上是「开始」 */
  now: { on: common.study.on, next: '下一种' },
  /** 没有要往下走的（next 给 null）：代替形的名字、用途。也可能是今天开够了、隔了两个星期才回来，所以不写「都练过了」 */
  mix: { name: '混合练习', about: '练过的几种形，混着出题' },
  /** 绿的按钮：一次都没练过 ／ 练过。跟「继续听」「继续学」一个说法。一组做完，再来一组也是 go */
  start: '开始', go: '继续练',
  /** 所有的形，分两段。形容词只有头一段，不用写 */
  tiers: { base: '基本', more: '更多' },
  /** 小签：一种形、一条规则、放进句子都用它。没练过的不写 */
  state: { on: names.learning, done: names.known },
  /** 最下面一行，点了是一张表；那一页的标题也是它 */
  words: { verb: '动词表', adj: '形容词表' },

  /* ---------- 一种形 /form/te ---------- */
  page: {
    /** 三个小标题。分类那一页没有「什么时候用」，「怎么变」写 sort。note 下面不只是例外，还有「跟て形一个变法」这样的，所以不写「例外」 */
    use: '什么时候用', how: '怎么变', sort: '怎么分', note: '注意',
    /** 规则下面单独一行，右边是小签：放进句子练得怎么样 */
    line: '放进句子',
    /** 每条规则右边的小按钮 ／ 读屏，rule 是 arrow 给的 */
    only: '练', onlyOf: (rule: string) => `只练这一条：${rule}`,
    /** 底下绿的按钮：「练て形」。练的时候顶上的标题也是它；混着来的写 title */
    go: (form: string) => `练${name(form)}`,
    /** 怎么算已掌握（裁决 146），点了问号才出，跟单词页一样。「每一行」是规则和放进句子的那几行 */
    about: `每一行，最近五次都答对，又不全在同一天，就算${names.known}。答错会回到「${names.learning}」。`,
  },

  /* ---------- 练 ---------- */
  /** 头一回碰到一种形，讲解底下绿的按钮 */
  teach: '开始练',
  /** 【学习】点词尾，词上面的一行：「变成て形」 */
  ask: (form: string) => FORMS[form]?.ask ?? `变成${name(form)}`,
  /** 【学习】错了，一句话。why 是 judge 给的，word 是 q.word */
  why: (why: Why, word: Word): string => (WHY[why.code] as (x: Why, w: Word) => string)(why, word),
  /** 【学习】算对（judge 的 also），可念出来的原句用的是另一种。ja 是 q.right.ja：写出那个字，跟他听见的对得上 */
  also: (ja: string) => `也对，原句用的是${ja}`,

  /* ---------- 一组完了 ---------- */
  over: {
    /** 【学习】ok：头一回就答对的几题，all：这一组几题，又来的不算 */
    title: (ok: number, all: number) => (!ok ? '这一组做完了' : ok < all ? `这一组 ${all} 题，${ok} 题一次答对` : all > 1 ? `${all} 题都答对了` : '答对了'),
    /** 「需要再练」下面，一条一行，点了是那种形。what 是 arrow 给的，放进句子错的写 page.line。分类的规则词尾写法一样（食べる、帰る都是 iる、eる），what 写他错的那个词 */
    missed: (form: string, what: string) => `${name(form)}：${what}`,
  },

  /* ---------- 看中文说 /forms/verb/say ---------- */
  say: {
    /** 变形首页的按钮，也是那一页的标题。说的时候五行空着，前面写着形的名字，所以别的说明都不用 */
    title: '看中文，说五种形',
    /** 绿的按钮，说完了点 ／ 五行都出来以后，代替它。最后一个词写 quiz.next */
    check: '对答案', next: common.study.next,
    /** 【学习】五行都出来以后，上面一行 ／ 点了的那一行的小签，再点一下就没了 */
    mark: '没说对的，点一下那一行', wrong: '没说对',
    /** 【学习】做完的标题。ok：五种形都说对的词 */
    over: (ok: number, all: number) => (!ok ? '这一组做完了' : ok < all ? `这一组 ${all} 个词，${ok} 个五种形都说对了` : all > 1 ? `${all} 个词都说对了` : '说对了'),
  },

  /** 【提示】没网，变形还没下载到手机里 */
  off: '没网，变形练习打不开，连上再练',

  /** 读屏：空着的那一截 ／ 下面那几个键 */
  aria: { blank: '空格', tail: '可以选的词尾', line: '可以选的形' },
};
