/** 街区地图上的七处。数字是占整张图的百分比（从左上角算）：box 整栋房子，点哪儿都行；sign 名牌的中心 */
export interface Spot { no: number; box: [x: number, y: number, w: number, h: number]; sign: [x: number, y: number]; /** 光看名牌不知道里面是什么事的，下面补一行场景名 */ sub?: true }
export const TOWN: Spot[] = [
  { no: 0, box: [6, 9, 34, 20], sign: [23.5, 15.6], sub: true },
  { no: 4, box: [46, 19.5, 43, 16.5], sign: [66.5, 25.6] },
  // 街坊没有房子，牌子插在路口，左右都有人走过
  { no: 3, box: [38, 32, 30, 12.5], sign: [55.5, 41.8], sub: true },
  { no: 1, box: [5, 40, 45, 22.5], sign: [29.3, 47.3] },
  { no: 2, box: [59, 45, 37, 20], sign: [78, 50.6] },
  { no: 6, box: [1, 69, 42, 23], sign: [20.6, 74.6], sub: true },
  { no: 5, box: [54, 71, 37, 21.5], sign: [70.4, 80.8] },
];
/** 地图上没有的，排在「别的地方」里：住在日本会去的在前，上班的在后 */
export const OTHERS = [8, 11, 12, 15, 10, 9, 7, 13, 14];
