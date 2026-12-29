// 【系统：学习记录的格式在这里｜最不能坏】只加不改；动之前读 docs/系统.md，先出方案，用户点头再改。
/** 全 App 共用的类型。改这里之前先看 docs/产品设计.md。 */

/** 1 基础 / 2 常见 / 3 进阶 / 4 实战 */
export type Level = 1 | 2 | 3 | 4;
export const LEVELS: Level[] = [1, 2, 3, 4];
export const LEVEL_NAME: Record<Level, string> = { 1: '基础', 2: '常见', 3: '进阶', 4: '实战' };

export type UnitType = '应答' | '办事' | '聊天' | '只听' | '短句' | '题库';
export type Use = 'main' | 'extra' | 'exam';

/* ---------- 内容（content/编号.json，只读） ---------- */
export interface Line {
  speaker: string;
  /** true = 学习者说的那一方，界面上叫「你」 */
  isMe: boolean;
  ja: string; zh: string; kana: string;
  /** 标好读音的日文：「{袋|ふくろ}ご{利用|りよう}ですかー？」。没有汉字、数字的句子不带 */
  ruby?: string;
  /** 相对 audio/ 的路径 */
  recording: string;
  /** 能点的词：[起, 止, 词]。词是 words.json 的键 */
  w?: [number, number, string][];
  /** 说法：[起, 止, 说法号]，画虚线；末尾带 1 的太常见，点得开、不画线。号是 grammar.json 的键 */
  g?: [number, number, string, 1?][];
  /** 这句在问哪件事（Ask 的编号）／ 你这句在答哪件事 */
  q?: string | string[]; r?: string | string[];
  /** 临时拼起来的才有：本来在哪段对话的第几句；放多快 */
  origin?: { clip: string; line: number; /** 放的是那一问的另一种说法，不是那段里的原句：1.1-Q1/3 */ at?: string }; rate?: number;
  /** 手帐里的哪一条。自己加的、AI 写的没有原来的对话，靠它找回那一条 */
  note?: string;
}
/** 编辑挑好的「值得记的」：line 行里的 ja 这一截 */
export interface Pick1 { line: number; ja: string; base: string; zh: string; why: string; /** 从第几个字开始 */ s: number; /** 对得上的词、说法 */ w?: string; g?: string }
export interface Clip {
  id: string; title: string; use: Use;
  /** 场合。播放前必须显示 */
  scene: string;
  /** 场合里可以换行的地方用「|」标出来，大字显示时用 */
  seg?: string;
  note: string | null;
  lines: Line[];
  /** 整段录音：starts 是每一句开始的秒数。null = 临时拼起来的（手帐里的句子、一件事的各种问法），一句一个录音 */
  track: { path: string; starts: number[] } | null;
  lv: Level;
  /** -1 慢 / 0 正常 / 1 快：只影响对方的话 */
  pace: -1 | 0 | 1;
  noise: 0 | 1;
  /** 这段比更容易的一档多了什么（≤14 字） */
  point: string;
  /** 只听类：听完你该怎么做。有它才问「你该怎么做」 */
  todo?: string;
  picks?: Pick1[];
  /** 长对话：由哪几段接成。from 是从第几句开始，gap 是换地方时的一句过场 */
  parts?: { id: string; from: number; gap?: string }[];
}
/** 词典 */
export interface Word { read: string; zh: string; note?: string; pos?: string }
export interface Say { ja: string; zh: string; note: string; ex?: { ja: string; zh: string }; /** 几乎都是对方（店员、医生）在说，自己用不上 */ heard?: 1 }
export interface Phrase { ja: string; zh: string; kana: string; ruby?: string; recording?: string }
export interface Variant extends Phrase {
  lv: Level;
  /** 这一句问法的示范回答；null = 没有对得上的录音，界面上不许诺「听示范」 */
  reply: Phrase | null;
  /** 公共问法里不适合这个场合的，不出题也不显示 */
  off?: true;
  /** 答「はい」等于什么：「要」「不要」。只有会答反的问法才写 */
  yes?: string;
}
export interface Ask {
  id: string; intent: string; variants: Variant[];
  /** off：不用了的，序号留着 */
  replies: (Phrase & { off?: true })[];
  /** 这几种说法之间：不写 = 同一个意思，换个讲法 ／ diff 同一类事，说的内容不一样（多少钱、怎么走） ／ both 行和不行都有 */
  kind?: 'diff' | 'both';
}
export interface TestOption { ja: string; zh: string; kana?: string; ruby?: string; recording?: string }
export interface Test {
  id: string;
  /** 有就必须在答题前显示 */
  context: string | null;
  listen: Phrase; correct: TestOption; wrong: TestOption[]; why: string; lv: Level;
}
export interface BankItem {
  id: string;
  /** 听：听录音选；看：看 show 选；说：看 show 自己说 */
  mode: '听' | '看' | '说';
  /** ruby、kana：原句和整句假名，切好了换行的地方。没有就用 audio、read */
  ruby?: string; kana?: string;
  group: string; audio: string; read: string; show: string; ok: string; ng: string[]; zh: string; why: string; recording?: string; lv: Level;
  /** 说的题：对方先说的那句，和给他看的（「你想要芥末」）。没有的看 show */
  lead?: Phrase; you?: string;
}
export interface Unit {
  id: string; name: string; type: UnitType; canDo: string;
  asks: Ask[]; /** before：后来补的，列在第几句前面；序号还是它自己的 */ say: (Phrase & { before?: number })[]; keywords: Phrase[]; clips: Clip[]; tests: Test[]; bank: BankItem[];
  /** 快答选项用：意思一样的说法不能互相当干扰项。[["1.1-Q3/5","1.1-Q5/2"]]，不带序号 = 整个问题 */
  same?: [string, string][];
  /** 快答选项用：问题少于 3 个的小节，补充的中文干扰项 */
  extra?: string[];
}

/* ---------- 目录（src/data/catalog.json，打包进 App） ---------- */
export interface ClipHead { id: string; title: string; lv: Level; use: Use; /** 大约几秒 */ sec?: number; /** 短名，各处都写它：标题常常就是答案，短名不会。见 tools/labels.json */ s?: string }
/** 长对话的目录 */
export interface LongHead extends ClipHead { scene: number; units: string[]; /** 由哪几段接成 */ parts?: string[] }
export interface UnitHead {
  id: string; scene: number; name: string; type: UnitType; canDo: string;
  /** 大图：图片名，或「i:图标名」 */
  art: string;
  /** 列表里用的小图标，每一节不同 */
  icon?: string;
  clips: ClipHead[]; asks: number; tests: number; bank: number;
}
export interface SceneHead { no: number; name: string; shelf: string; art: string; units: string[] }

/* ---------- 挑哪些、怎么放（全由用户拨，产品绝不自己改） ---------- */
/** 难度。long = 长对话 */
export type Want = Level | 'long';
export const WANTS: Want[] = [1, 2, 3, 4, 'long'];
/** mix 每件事轮着来（排出来不变，从没听过的第一段开始放）；seq 按目录顺序；rand 打乱；met 里面有手帐记过的东西的先 */
export type Order = 'mix' | 'seq' | 'rand' | 'met';
/** 挑哪些来放 */
export interface Filter {
  /** 大场景的号（'5'）、小地方的编号（'5.3'），可以混着多选。空 = 哪里都行 */
  places: string[];
  /** 空 = 都要 */
  levels: Want[];
  /** 只要没听过的 */
  fresh: boolean;
  order: Order;
}
/** 一个地方里挑的，不含是哪几件事 */
export type Spot = Pick<Filter, 'levels' | 'fresh' | 'order'>;
/** 句子后面留多久：句子长度的几倍；wait = 停下来等他点 */
export type Gap = 0 | 1 | 1.5 | 2 | 'wait';
/** 怎么放 */
export interface Way {
  /** list 放完一轮从头再来 ／ clip 这段反复 ／ line 这句反复 */
  loop: 'list' | 'clip' | 'line';
  /** 每句放几遍 */
  times: 1 | 2 | 3 | 5;
  gap: Gap;
  /** 你的话：play 放 ／ quiet 不放，轮到你时留空（留多久看 gap，不留的话按这句的长度留）／ after 留空给你说，说完再放一遍示范 */
  mine: 'play' | 'quiet' | 'after';
  /** 放完一段接着放下一段 */
  next: boolean;
  /** 每段放几遍，再去下一段 */
  laps: 1 | 2 | 3;
  /** 段和段之间：0 不停 ／ 1 停两秒 ／ 2 够把场合看完 */
  rest: 0 | 1 | 2;
}
/** 四种现成的放法 */
export type WayName = 'flow' | 'stop' | 'echo' | 'role';
/** 盖着 ／ 日文 ／ 日文和中文 ／ 只有中文 */
export type Show = 'none' | 'ja' | 'zh' | 'cn';

/* ---------- 学习记录 ---------- */
/** 一个地方：大场景，或者只要其中一个小地方 */
export interface Place { scene: number; unit: string | null }

export interface ClipState {
  /** 听过几遍 */
  heard: number;
  at: number;
  /** 没听完就跳过了，什么时候 */
  passed?: number;
  /** 标了「回头再听」 */
  later?: number;
  /** 点了「会了」：以后挑出来的里面都没有它。只有他自己点，能放回来 */
  sure?: number;
  /** 没听完就走了，停在第几句。听完就没了 */
  stop?: number; stopAt?: number;
  /** 打开过细学 */
  studied?: number;
  /** 最近一次「只说你那几句」，一共几次 */
  said?: number; saidN?: number;
}
/** 手帐里的一条。word 词，say 说法，line 整句 */
export interface Note {
  /** w:書く ／ g:teoku ／ s:〜もらえますか ／ l:5.3-01/2 */
  id: string;
  kind: 'word' | 'say' | 'line';
  /** 句子里的那一截（変わってません），中文是这一截的意思。原形、套路写在 base（変わる、〜といて），对得上才不会学错 */
  ja: string; base?: string; ruby?: string; read?: string; zh: string;
  /** 一两句说明（词典的用法、编辑写的、AI 答的） */
  why?: string;
  /** 自己写的 */
  mine?: string;
  /** 自己加的（外面听来的），没有原来的对话：from.clip 是空的，from.recording 也是空的 */
  own?: true;
  /** 自己写在哪儿听到的 */
  where?: string;
  /** 自己加的归到哪个地方（大场景的号）。没有就是「外面听来的」 */
  place?: number;
  /** 读音、意思、用法里有 AI 写的。在哪儿显示、导出去，都带着「AI 写的」 */
  ai?: true;
  /** 记的时候是哪一句 */
  from: { clip: string; line: number; ja: string; zh: string; ruby?: string; recording: string };
  at: number;
  /** 记住了，什么时候点的 */
  known?: number;
  /** 后来在别的对话里又听到几次 */
  again: number;
}
/* ---------- V17：速度、停在哪、复习 ---------- */
/** 说话多快。全 App 一个设置，见 docs/产品设计.md 第 5 节 */
export type Pace = 'slow' | 'normal' | 'fast';
/** 一件事的对话分三堆：平常的 ／ 难一点的（三、四档） ／ 进阶的（长的，V18）。V18 以前的版本不认识 long，读到当 easy，别的不动 */
export type Pile = 'easy' | 'hard' | 'long';
/** 停在哪。键是哪件事（'1.1'）或者哪个地方混着听（'s1'）；难的那一堆自己记一个，后面带个加号（'1.1+'、's1+'） */
export interface Stay { clip: string; line: number; at: number }
/** 复习里的一样东西为什么在这儿：keep 收藏的 ／ lost 听的时候按过「没听懂」 ／ drill 练一练里答过的 */
export type From = 'keep' | 'lost' | 'drill';
/**
 * 考的是什么。机器判的（steps/kinds.ts）：intent 他在说什么 ／ yes 答はい还是いえ ／ number 几点、几号、多少钱 ／ reply 该怎么回。
 * 自己说的：hear 听懂没有（听的时候按「没听懂」也是它） ／ say 说出来没有 ／ word 认不认识 ／ talk 接话走一遍
 */
export type Asked = 'intent' | 'yes' | 'number' | 'reply' | 'hear' | 'say' | 'word' | 'talk';
/** 答过一次。how：pick 选的，机器判；self 他自己点的 */
export interface Tried { day: number; ok: boolean; how: 'pick' | 'self'; kind?: Asked; /** 哪种说法 */ v?: number; /** 放的是哪一句：「1.1-01/3」。照键和 v 算得出来的不写（review/cards.ts 的 placeOf） */ at?: string; /** 同一件事记在几张卡上，那天排第几次。只有一张卡的不写 */ nth?: number; pace: Pace }
/**
 * 复习里的一样东西。键：
 *   n:笔记编号（收藏的词、说法、句子，内容在 learn.book 里） ／ c:对话编号（收藏的对话，接话走过的对话） ／ q:问的编号（1.1-Q1，听的）
 *   m:哪儿/第几句：1.1-01/2 没听懂的一句，不属于哪一问的 ／ 1.4-say/0 他要说的 ／ 1.1-Q1/r/2 一问的答法。听和说分开记：没说出来的是后两种
 */
export interface Card { from: From; at: number; /** 过了几关：0 刚进来 … 4 以后只抽查 */ step: number; /** 第几天再来（dayNo） */ due: number; tried: Tried[]; /** 点了「不用再问」 */ off?: number; /** 从哪段对话的第几句来的：1.1-01/0 */ src?: string; /** 不属于哪一问的一句，是哪句话（去了标点）：几个地方一字不差的，算同一句。cards.ts 的 topicOf */ ja?: string; /** 「先不出声」的时候过了一眼，哪天。不算答过 */ saw?: number }

/** 手帐里自己凑的一组：「明天看病」。notes 是编号，拿掉了的留着，放回来还在组里 */
export interface Pack { id: string; name: string; notes: string[]; at: number }
export interface AskState { lv: Level; right: number; wrong: number; streak: number; at: number }
export interface TestState { first: boolean; last: boolean; at: number }
export interface BankState { right: number; wrong: number; last: boolean; ms: number; at: number }
/** 一天做了多少：听了几段、几秒，看原文几段，记了几条 */
export interface Day { clips: number; secs: number; study: number; notes: number }

export interface Prefs {
  /** 汉字上面标不标读音 */
  kana: boolean;
  /** 列表里（对方会怎么说、你要说的）给不给中文。手帐里另有「盖住」 */
  zh: boolean;
  /** 播放页上的字给到哪 */
  show: Show;
  /** 「对方会怎么说」这些列表里的字。跟播放页分开：那边多半先盖着听，这边是来看的 */
  list: Show;
  speed: number;
  /** V17：慢、平常、快。speed 只留着给旧版读 */
  pace: Pace;
  /** 放哪一堆：容易的 ／ 难一点的 ／ 进阶的。全 App 一个，拨了就记住。见 src/play/list.ts */
  level: Pile;
  /** V19：听、说各在几档，1 到 5（src/grade/）。没有就是还没定。改了 grade，level 跟着写给旧版看 */
  grade?: 1 | 2 | 3 | 4 | 5; sayGrade?: 1 | 2 | 3 | 4 | 5;
  way: Way;
  /** 吵的场合放背景人声 */
  noise: boolean;
  /** 字的大小：0 平常 1 大 2 更大 */
  size: 0 | 1 | 2;
  /** 手帐怎么看：盖住哪一边；最近记的在前，还是按地方 */
  book: { hide: 'none' | 'ja' | 'zh'; by: 'new' | 'place' };
}
export interface Learn {
  v: 15;
  /** 最近一次在地方页挑的 */
  filter: Filter;
  /** 每个地方上次怎么挑的，各记各的。键是大场景的号 */
  spots: Record<string, Spot>;
  /** 在「找」里上次挑的，跟地方页各管各的 */
  mix: Filter;
  /** 存下来常听的几组 */
  groups: { name: string; filter: Filter }[];
  /** 最近去过的地方，新的在前 */
  recent: Place[];
  clips: Record<string, ClipState>;
  book: Note[];
  /** 手帐里自己凑的几组 */
  packs: Pack[];
  asks: Record<string, AskState>;
  tests: Record<string, TestState>;
  bank: Record<string, BankState>;
  /** 键是第几天（早上 4 点换天） */
  days: Record<string, Day>;
  /** V17：每件事停在哪 */
  stays: Record<string, Stay>;
  /** V17：复习里的东西 */
  cards: Record<string, Card>;
  /** V17：会了的问（亮着樱花），第几天会的。开了就不谢 */
  blooms: Record<string, number>;
  /** V17：哪件事，上回「试 5 句」是什么时候：一天一次 */
  tries: Record<string, number>;
  /** V17：「没听过的，试 5 句」过了的事，哪天过的 */
  done: Record<string, number>;
  prefs: Prefs;
}
