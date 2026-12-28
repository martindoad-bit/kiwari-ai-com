/**
 * 开关：新功能各带一个。关掉比退回快：改成 false，出包，上线。
 * 归「检查和发布」。别的系统只读，不在这里写规矩。
 */
export const FLAGS = {
  /** 图鉴（/atlas）：独立导航入口。关了：入口不出，网址也进不去；已经得过的星留着 */
  atlas: true,
  /** 基础（/basics）和开口（/speak）。关了：入口不出，网址进不去；学过的记录（kiwari.base）留着 */
  basics: true,
  /** 难度第三档「长对话」和听力题。关了：只有「简单｜稍难」，长对话照旧跟在稍难后面，/detail 进不去 */
  long: true,
} as const;
