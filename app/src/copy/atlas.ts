/**
 * 图鉴（/atlas）：从「我的」进，一张竖着的地图，三片街区，每片六处。没听完过一段的地方盖着雾。
 * 地方叫什么不在这里：用 world 的 signOf（便利店、车站）。卡右上角的叉用 common.close，返回用 common.back。
 * 图没下载到：不出替代的字，图不显示就行，名牌、名字都还在，照样点得开。
 * 讲「怎么才到」的几句（next）是照 atlas/stars.ts 的 RULE 1 写的，一句一句对过；那边的规矩一变，这几句要跟着重写（atlas.test.ts 会拦）。
 */
import type { Stars } from '../atlas/stars';
import type { Area } from '../world/atlas';
import { common } from './common';
import { practice } from './practice';
import { things } from './things';

const { names } = common;

/** 便利店二星看的三问，写进句子里的叫法。键是 stars.ts 里那一问的编号（Task 的 id） */
const ASKS: Record<string, string> = { '1.1-Q1': '要不要袋子', '1.1-Q2': '积分卡', '1.2-Q1': '加热' };

/** 没听完过一段的地方：怎么雾才散。所有地方都是这一句 */
const LIFT = '听完这里的一段对话，雾就散了。';
/**
 * 有几个样子的地方，下一个样子怎么来：[二星的，三星的]。键是地方的号。
 * 二星那句，「带没带袋子」单放在后半句、不跟着「别的说法」：它只有一种说法，换不出，规矩里是待验证（unproven）。屏幕上不另写「待验证」，也没有哪句说他什么说法都听得懂。
 * 三星那句用的是现成的词：一件事「熟了」，就是它的试 5 句过了（practice.passed）
 */
const HOW: Record<string, readonly [string, string] | undefined> = {
  '1': [
    `练过以后，改天店员用${names.other}问${ASKS['1.1-Q2']}、${ASKS['1.2-Q1']}、${ASKS['1.1-Q1']}，不用放慢，一听就懂。问带没带袋子，也不会答反。`,
    `等${things['1.1']}、${things['1.3']}都${practice.passed}。`,
  ],
};
/** 二星量不了：这几问的说法全练过了，还没到，再没有没练过的可换。asks 是量不了的那几问的编号 */
const stuck = (asks: string[]): string => {
  const xs = asks.flatMap((id) => ASKS[id] ?? []);
  return `${xs.length ? `店员问${xs.join('、')}的说法，你` : '有一问，店员的说法你'}都练过了，没有别的了。这一家还到不了。`;
};

export const atlas = {
  /** 页面最上面的标题 */
  title: names.atlas,

  /** 标题下面那条分段，三片街区。键是 world/atlas.ts 里 Area 的 id */
  areas: { riverside: '樱川', harbor: '灯塔港', business: '银杏站前' } satisfies Record<Area['id'], string>,
  /** 那条分段（读屏） */
  pick: '看哪一片',

  /** 地图上的一处（读屏）：「车站，盖着雾」「车站」「便利店，社区便利店」。look：有几个样子的地方，现在是哪个样子的名字 */
  spot: (sign: string, been: boolean, look?: string) => (!been ? `${sign}，盖着雾` : look ? `${sign}，${look}` : sign),

  /** 卡上唯一的按钮：去这个地方那一页。盖着雾的、来过的、便利店，都是它 */
  go: '去这里',

  /** 便利店那张卡上并排四个样子，最左边那个的名字 */
  fog: '雾',
  /** 一星、二星、三星的样子各叫什么，写在那个样子下面。键是地方的号，只有便利店有；别的地方没有这一排 */
  levels: { '1': ['老街小店', '社区便利店', '樱花露台店'] } as Readonly<Record<string, readonly [string, string, string] | undefined>>,
  /** 那一排里的一个样子（读屏）：到了的只念名字，暗着的后面多一句 */
  look: (name: string, got: boolean) => (got ? name : `${name}，还没到`),

  /**
   * 卡上的一句话：下一步怎么来。一张卡只出这一句，摆在名字（便利店是那一排样子）下面；是 null 就不出。
   * stars：starsOf 照现在的记录算出来的那份。got：这个地方得过的最高星（store/awards 里的 lv，没得过是 0），卡上亮到哪就是它。
   * 盖着雾的，哪个地方都是怎么雾才散；来过的，只有便利店有：二星没到出二星的，量不了出量不了的，二星到了出三星的，都到了不出。
   * 二星没到的时候不出三星那句：一级压一级，光做三星那句到不了。
   * 得过的比现在算出来的多（规矩改过、记录不全）：不出。亮着的那个样子底下不能写它还没到，下一个样子怎么来也说不准，宁可不写
   */
  next: (place: string, stars: Stars, got: number): string | null => {
    if (got > stars.lv) return null;
    if (!stars.been) return LIFT;
    const how = HOW[place], [, two, three] = stars.steps;
    if (!how) return null;
    if (two.na) return stuck(two.tasks.filter((t) => t.na).map((t) => t.id));
    if (!two.done) return how[0];
    return three.done || three.na ? null : how[1];
  },
};
