// 【岛屿】
/**
 * 图鉴（/atlas）：一张竖着的地图，三片街区，每片六处。没听完过一段的地方盖着雾。
 * 三种字分开写：画面归岛屿（hint、mist、scenes），只写画里看得见的，不讲规矩；怎么到下一个样子归功能（next），单独一行；名字和按钮归功能。
 * 地方叫什么不在这里：用 world 的 signOf（便利店、车站）。卡右上角的叉用 common.close。盖着雾的不说是哪里，读屏也不说。
 * 讲「怎么才到」的几句（mist 的第二句、next）是照 atlas/stars.ts 的 RULE 1 写的；那边的规矩一变，这几句要跟着重写（atlas.test.ts 会拦）。
 */
import type { Stars } from '../atlas/stars';
import type { Area } from '../world/atlas';
import { common } from './common';
import { things } from './things';

const { names } = common;

/** 一星、二星、三星的样子各叫什么。键是地方的号，只有便利店有 */
const levels: Readonly<Record<string, readonly [string, string, string] | undefined>> = { '1': ['老街小店', '社区便利店', '樱花露台店'] };
/**
 * 【功能】下一个样子怎么来：[二星的，三星的]。
 * 二星：「隔天再练」是练过的那天不算，要改天；「听懂…的不同问法」是换了说法也听得出，袋子、积分卡、加热三问个个都要。
 * 三星：「练熟」是一件事的「试 5 个新句子」过了，跟练完那一页上写的（practice.passed）是一个词
 */
const HOW: Record<string, readonly [string, string] | undefined> = {
  '1': ['隔天再练，听懂袋子、积分卡、加热的不同问法', `练熟${things['1.1']}和${things['1.3']}`],
};

export const atlas = {
  /** 【功能】页面最上面的标题 */
  title: names.atlas,
  /** 【功能】标题下面那条分段，三片街区。键是 world/atlas.ts 里 Area 的 id */
  areas: { riverside: '樱川', harbor: '灯塔港', business: '银杏站前' } satisfies Record<Area['id'], string>,
  /** 【功能】那条分段（读屏） */
  pick: '选择街区',
  /** 地图下面的一句。只在他一处都还没去过（三片全是雾）的时候出 */
  hint: '还没去过的地方，都藏在雾里。',

  /** 【功能】雾的卡的标题 */
  unvisited: '未到访',
  /** 【功能】地图上盖着雾的一处（读屏）：分得出是哪一团，不说是哪里 */
  fogAt: (n: number) => `第 ${n} 处，未到访`,
  /** 雾的卡：先是画面，再是雾怎么散。所有地方都是这两句 */
  mist: ['雾里好像有人在说话。', '听完一段对话，雾就会散开。'] as readonly [string, string],

  levels,
  /** 三个样子各一句，写的是那张图里看得见的。顺序跟 levels 一样 */
  scenes: { '1': ['招牌掉了几块漆，灯还亮着。', '招牌重新刷过，门口停着一辆自行车。', '二楼开了露台，樱花伸过了栏杆。'] } as Readonly<Record<string, readonly [string, string, string] | undefined>>,
  /** 【功能】地图上去过的一处（读屏）：「车站」「便利店，社区便利店，2 颗星」 */
  spot: (sign: string, look?: string, stars?: number): string => [sign, look, stars ? `${stars} 颗星` : ''].filter(Boolean).join('，'),

  /** 【功能】卡上唯一的按钮：去这个地方那一页 */
  go: '进去看看',

  /**
   * 【功能】下一个样子叫什么、怎么来；是 null 就不出。
   * stars：starsOf 照现在的记录算出来的那份。got：这个地方得过的最高星（store/awards 里的 lv，没得过是 0）。
   * 盖着雾的归 mist 管，这里不出。一级压一级：二星没到，不出三星那句。
   * 得过的比现在算出来的多（规矩改过、记录不全）：不出，说不准下一个怎么来。量不了的（na）也不出：没有哪句话是照着做就到的
   */
  next: (place: string, stars: Stars, got: number): { title: string; how: string } | null => {
    const how = HOW[place], look = levels[place], [, two, three] = stars.steps;
    if (!how || !look || !stars.been || got > stars.lv || two.na || (two.done && (three.done || three.na))) return null;
    const i = two.done ? 1 : 0;
    return { title: `下一阶段：${look[i + 1]}`, how: how[i] };
  },
};
