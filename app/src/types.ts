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
  /** 整段录音：starts 是每一句开始的秒数 */
  track: { path: string; starts: number[] };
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
}
export interface Ask { id: string; intent: string; variants: Variant[]; replies: Phrase[] }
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
}
export interface Unit {
  id: string; name: string; type: UnitType; canDo: string;
  asks: Ask[]; say: Phrase[]; keywords: Phrase[]; clips: Clip[]; tests: Test[]; bank: BankItem[];
  /** 快答选项用：意思一样的说法不能互相当干扰项。[["1.1-Q3/5","1.1-Q5/2"]]，不带序号 = 整个问题 */
  same?: [string, string][];
  /** 快答选项用：问题少于 3 个的小节，补充的中文干扰项 */
  extra?: string[];
}

/* ---------- 目录（src/data/catalog.json，打包进 App） ---------- */
export interface ClipHead { id: string; title: string; lv: Level; use: Use; /** 大约几秒 */ sec?: number }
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

/* ---------- 学习记录（V15） ---------- */
/** 想听多难的。long = 长对话 */
export type Want = Level | 'long';
export const WANTS: Want[] = [1, 2, 3, 4, 'long'];
/** 现在在听哪里：一个大场景，或者只要其中一个小节 */
export interface Range { scene: number; unit: string | null; want: Want }

export interface ClipState {
  /** 听过几遍 */
  heard: number;
  at: number;
  /** 没听完就跳过了，什么时候 */
  passed?: number;
  /** 标了「回头再听」 */
  later?: number;
  /** 打开过细学 */
  studied?: number;
  /** 最近一次「只说你那几句」，一共几次 */
  said?: number; saidN?: number;
}
/** 学习本里的一条。word 单词，say 说法，line 整句 */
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
  /** 记的时候是哪一句 */
  from: { clip: string; line: number; ja: string; zh: string; ruby?: string; recording: string };
  at: number;
  /** 记住了，什么时候点的 */
  known?: number;
  /** 后来在别的对话里又听到几次 */
  again: number;
}
export interface AskState { lv: Level; right: number; wrong: number; streak: number; at: number }
export interface TestState { first: boolean; last: boolean; at: number }
export interface BankState { right: number; wrong: number; last: boolean; ms: number; at: number }
/** 一天做了多少：听了几段、几秒，细学几段，记了几条 */
export interface Day { clips: number; secs: number; study: number; notes: number }

/** 细学时原文先给到哪：藏着 ／ 日文 ／ 日文和中文 */
export type Show = 'none' | 'ja' | 'zh';
export interface Prefs {
  /** 汉字上面标不标读音 */
  kana: boolean;
  /** 列表里（常用说法、学习本）给不给中文 */
  zh: boolean;
  show: Show;
  speed: number;
  /** 吵的场合放背景人声 */
  noise: boolean;
}
export interface Learn {
  v: 15;
  /** 在听哪里、多难的。null = 第一次用，还没选 */
  range: Range | null;
  /** 最近选过的范围，新的在前 */
  recent: { scene: number; unit: string | null }[];
  clips: Record<string, ClipState>;
  book: Note[];
  asks: Record<string, AskState>;
  tests: Record<string, TestState>;
  bank: Record<string, BankState>;
  /** 键是第几天（早上 4 点换天） */
  days: Record<string, Day>;
  prefs: Prefs;
}

/* ---------- 想做才做的练习 ---------- */
export interface QuickItem { ask: string; variant: number; lv: Level }
export type Step =
  | { kind: 'quick'; unit: string; items: QuickItem[]; why: string }
  | { kind: 'check'; unit: string; tests: string[]; why: string }
  | { kind: 'bank'; unit: string; items: string[]; why: string };
export type StepResult =
  | { kind: 'quick'; answers: { ask: string; variant: number; lv: Level; ok: boolean; ms: number }[] }
  | { kind: 'check'; answers: { test: string; lv: Level; ok: boolean }[] }
  | { kind: 'bank'; answers: { item: string; ok: boolean; ms: number }[] };
