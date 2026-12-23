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
}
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
}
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
export interface ClipHead { id: string; title: string; lv: Level; use: Use }
export interface UnitHead {
  id: string; scene: number; name: string; type: UnitType; canDo: string;
  /** 大图：图片名，或「i:图标名」 */
  art: string;
  /** 列表里用的小图标，每一节不同 */
  icon?: string;
  clips: ClipHead[]; asks: number; tests: number; bank: number;
}
export interface SceneHead { no: number; name: string; shelf: string; art: string; units: string[] }

/* ---------- 学习记录 ---------- */
/** 听完的感觉：0 没听懂 / 1 大概懂 / 2 全懂了 */
export type Feel = 0 | 1 | 2;
/** 说的结果：0 还不行 / 1 看了提示才说出来 / 2 自己说得出 */
export type Spoke = 0 | 1 | 2;

export interface UnitState {
  /** 现在听第几档 */
  listen: Level;
  /** 在这一节里一共听过几段（用来找位置） */
  listens: number;
  /** 正数：连着几段全懂；负数：连着几段没听懂 */
  streak: number;
  /** 用户自己指定了从哪一档练 */
  pinned?: boolean;
  /** 自己指定之前听到第几档、听过几段：没听就改回自动，照原样还回去 */
  before?: { listen: Level; listens: number };
  at: number;
}
export interface ClipState {
  heard: number;
  feel?: Feel;
  /** 听的时候开着原文，这次的「全懂了」不用来升档 */
  aided?: boolean;
  /** 最近一次是放慢了听的 */
  slow?: boolean;
  /** 最近一次没有自己听懂（没听懂、大概懂、看了原文或放慢才懂）是什么时候。后来听懂了也留着 */
  stuck?: number;
  /** 以前没听懂，后来不看原文、正常速度全听懂了：第一次做到的时间 */
  won?: number;
  at: number;
  spoke?: Spoke;
  /** 最近一次开口是刚听完、给了中文的 */
  cued?: boolean;
  /** 最近一次开口点开过中文或原文 */
  peeked?: boolean;
  /** 自己说出来过几次（决定下次隔多久） */
  step?: number;
  spokeAt?: number;
  /** 下次该再说一遍的时间 */
  due?: number;
}
export interface AskState { lv: Level; right: number; wrong: number; streak: number; at: number }
export interface TestState { first: boolean; last: boolean; at: number }
export interface BankState { right: number; wrong: number; last: boolean; ms: number; at: number }
/** ruby、isMe 是后来加的：以前收藏的，等读到那一节的内容再补上（fillSaved） */
export interface SavedLine { clip: string; line: number; ja: string; zh: string; kana: string; ruby?: string; isMe?: boolean; recording: string; at: number; why: 'saved' | 'missed' }

/** 看日文的几个地方，中文各记各的：lost 没听懂以后的原文；check 其他时候看的原文；list 常用说法、收藏 */
export type ZhPlace = 'lost' | 'check' | 'list';
export interface Prefs {
  /** 汉字上面标不标读音：到处一样 */
  kana: boolean;
  zh: Record<ZhPlace, boolean>;
  /** 用户自己的倍速，乘在段落本身的快慢上 */
  speed: number;
  /** 嘈杂的段落放人声背景 */
  noise: boolean;
}
export interface Learn {
  v: 14;
  /** 正在练的小节 */
  unit: string | null;
  recent: string[];
  units: Record<string, UnitState>;
  clips: Record<string, ClipState>;
  /** key: 问题 id，例如 1.1-Q1 */
  asks: Record<string, AskState>;
  tests: Record<string, TestState>;
  bank: Record<string, BankState>;
  saved: SavedLine[];
  prefs: Prefs;
}

/* ---------- 一组练习 ---------- */
export interface QuickItem { ask: string; variant: number; lv: Level }
export type Step =
  | { kind: 'listen'; unit: string; clip: string; lv: Level; why: string; /** 对方的话放慢（没听懂，又没有更简单的了） */ slow?: true }
  | { kind: 'speak'; unit: string; clip: string; from: 'fresh' | 'review'; why: string }
  | { kind: 'quick'; unit: string; items: QuickItem[]; why: string }
  | { kind: 'check'; unit: string; tests: string[]; why: string }
  | { kind: 'bank'; unit: string; items: string[]; why: string };

export type StepResult =
  | { kind: 'listen'; clip: string; feel: Feel; aided: boolean; slow?: true; /** 录音放不出来，跳过了 */ skipped?: true }
  | { kind: 'speak'; clip: string; spoke: Spoke; said: number[]; /** 这段一共要说几句 */ total?: number; /** 点开过中文或原文的那几句 */ hinted?: number[]; /** 想不起来、没说好的那几句 */ bad?: number[]; skipped?: boolean }
  | { kind: 'quick'; answers: { ask: string; variant: number; lv: Level; ok: boolean; ms: number }[] }
  | { kind: 'check'; answers: { test: string; lv: Level; ok: boolean }[] }
  | { kind: 'bank'; answers: { item: string; ok: boolean; ms: number }[] };

/** 听完选了懂没懂、还没点下一步：刷新或被系统清掉以后，回到选好的样子。at：第一次选的时间 */
export interface Pending { clip: string; feel: Feel; aided: boolean; at: number }
/** 一问一答、自测、题库做到一半：做的是哪几句（题），做完了前 at 句，答了什么。看了原文的不在 answers 里 */
export interface Half<K extends 'quick' | 'check' | 'bank' = 'quick' | 'check' | 'bank'> { step: Extract<Step, { kind: K }>; at: number; answers: Extract<StepResult, { kind: K }>['answers'] }
/** 说到一半：轮到第几轮（从 0 数），前面几句说得怎么样，说之前点开过中文的是哪几句。at 等于一共几轮，就是说完了、还没点下一步 */
export interface Talk { step: Extract<Step, { kind: 'speak' }>; at: number; marks: Record<number, boolean>; looked: number[] }
export interface Session {
  unit: string;
  startedAt: number;
  done: { step: Step; result: StepResult }[];
  /** 开始这一组时听到第几档，小结里用来对比 */
  from: Level;
  pending?: Pending | Half | Talk;
}
