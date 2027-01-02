// 【系统：变形库】动词、形容词变好的样子，每种形的讲解，放进句子的例句。类型和读取都在这一个文件里，别的系统只从这里拿。稿在 tools/forms/，由 tools/build-forms.mjs 写成 content/forms.json。先读 docs/系统.md、docs/寺子屋.md。
import { V } from '../version';

export type Of = 'verb' | 'adj';
/** 变好的样子。kana 一律平假名 */
export interface Shape {
  ja: string; kana: string;
  /** {漢字|かな}：{読|よ}んで、{来|こ}ない。没有汉字的跟 ja 一样。最后一截一定是 tail，在花括号外面：ruby.slice(0, -tail.length) 是词干，可以分开上色 */
  ruby: string;
  /** 词尾那一截，ja 去掉它是词干：来て → て，来ます → ます。する、いい 整个都变，词干是空的：して、よくない；勉強して → して */
  tail: string;
  /** 文件名一定有，声音不一定配好了 */
  recording: string;
}
/** 一个词。id 就是原形（読む），定了就不改。跟词库里写法一样、读音不一样的，后面加括号：「開く（あく）」，给人看的是 ja */
export interface Word {
  id: string; of: Of;
  /** 动词三类；形容词 1 是い形容词，2 是な形容词（ja 不带な：静か） */
  type: 1 | 2 | 3;
  ja: string; kana: string;
  /** {読|よ}む。没有汉字的跟 ja 一样 */
  ruby: string;
  zh: string; recording: string;
  /** 键是 Form.id。没有的形就是不自然、没人这么说，不出题：わかる没有命令形。「动词分类」（type）不在这里，答案是上面的 type */
  shapes: Partial<Record<string, Shape>>;
}
/**
 * 一条规则：词尾 ends 换成 to。两个一样多，就一个对一个；to 只有一个，就都换成它。都是假名。
 * ends 里的 '' 是直接加在后面（静か → 静かな）。「动词分类」那一页写 'iる'：る前面的音是 i；to 是 '一类'、'二类'、'三类'。
 */
export interface Rule {
  id: string; ends: string[]; to: string[];
  /** 归这条规则管的词，全在这里：一个词的一种形，正好在一条规则的 eg 里。头几个是挑过的，头一个最好记，写在表上 */
  eg: string[];
  /** 一句话：把什么变成什么，单看这一句也懂。没写的，看 ends → to 就够了（む、ぶ、ぬ → んで） */
  note?: string;
}
export interface Form {
  /** 动词 type masu te ta nai dic can yo ba do pass make；形容词 a-nai a-ta a-te a-ku a-na */
  id: string; of: Of; tier: 'base' | 'more'; name: string;
  /** 一行：干什么用的 */
  zh: string;
  /** 题面出哪个样子：辞书形从ます形变回来，别的都从原形变 */
  from: 'dic' | 'masu';
  /** 什么时候用，三句，用法各不一样。「动词分类」是空的 */
  use: Line[];
  rules: Rule[];
  /** 注意：最多三行，用 \n 分开，一行一件事，单看一行也不会错 */
  note?: string;
}
export interface Line {
  id: string; form: string; word: string; zh: string;
  /** 挖了空，空写成「＿＿」：ちょっと＿＿ください。ruby 是 {漢字|かな}，文节之间有看不见的换行点（\u200b）：{朝|あさ}はいつもパンを＿＿。 */
  ja: string; kana: string; ruby: string;
  /** 填好的整句。full.ruby 就是上面的 ruby 把「＿＿」换成那个样子的 ruby：要给变了形的那一截上色，在「＿＿」那里切开，不用找 */
  full: { ja: string; kana: string; ruby: string; recording: string };
  /** 整句里变了形的那一截，full.ja 里的原字，正好一处：待って。只有讲解里的三句（Form.use）有，练习的句子空在哪儿就是哪儿 */
  mark?: string;
  /** 这一句为什么用这种形，给他看的一句中文，20 个字以内：先说看哪里，再说用什么（「のが好き前面，用辞书形」「昨天的事，用た形」）。同样的结构说法一样。FormsData.lines 里每句都有；讲解的三句没有 */
  hint?: string;
  /** 放进去也说得通的别的形，不能拿来当错的键。样子一模一样的也在里面（食べられる：能、被） */
  also?: string[];
}
/** forms 照先后排：动词在前，形容词在后 */
export interface FormsData { v: 1; forms: Form[]; words: Word[]; lines: Line[] }

let kept: Promise<FormsData> | undefined;
/** 全部。读一次就留着；失败的不留，可以重试 */
export function loadForms(): Promise<FormsData> {
  if (!kept) {
    const p = fetch(`./content/forms.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(`forms ${r.status}`); return r.json() as Promise<FormsData>; });
    kept = p; p.catch(() => { if (kept === p) kept = undefined; });
  }
  return kept;
}
