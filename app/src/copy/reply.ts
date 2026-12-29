// 【功能】
/**
 * 口语 · 听后回答（/speak/reply）V19 新加的：选难度、答不上来先给中文提示。别的字还在 speak.ts（reply、sample、record）和 quiz（自己判的 say、rule）。
 * 页面顶上右边写现在的难度（grade.name），点了出弹层（grade.title.say、grade.steps）。
 */
export const reply = {
  /** 答不上来，头一个按钮：给出回答的中文。日文还不出 */
  hint: '中文提示',
  /** 【学习】点了以后，中文上面的小标题 */
  hinted: '用日语说出这个意思',
  /** 看了提示还是说不出：第二个按钮，放示范 */
  model: '听示范',
};
