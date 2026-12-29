/**
 * 开关：新功能各带一个。关掉比退回快：改成 false，出包，上线。
 * 归「检查和发布」。别的系统只读，不在这里写规矩。
 */
export const FLAGS = {
  /** 图鉴（/atlas）：独立导航入口。关了：入口不出，网址也进不去；已经得过的星留着 */
  atlas: true,
  /** 口语（/speak）。名字是老的：V18 里它跟课程（/basics，V19 拿掉了）一个开关。关了：入口不出，网址进不去 */
  basics: true,
  /** 单词（/words）。关了：入口不出，网址进不去；记的（kiwari.mem）留着。下面几个一样 */
  words: true,
  /** 句子（/lines） */
  lines: true,
  /** 练习时间：首页那一条、「我的」里那几块。关了照样在记，只是不出 */
  time: true,
  /** 攒的时间在图鉴里盖新街 */
  towns: true,
  /** 头一回先听几句找起点（/start）。关了从 2 档开始 */
  start: true,
  /** 登录、同步、录音转文字。云上那一头没部署好之前是关的 */
  cloud: false,
} as const;
