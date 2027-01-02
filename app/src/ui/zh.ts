/** 中文在哪里可以换行。浏览器默认每个字后面都能断，「结账」会断成「结 / 账」。纯函数，测试在 zh.test.ts */

/** 浏览器的词典里没有、会从中间切开的词 */
const WHOLE = new RegExp(`
便利店 药妆店 杂货店 用品店 快餐店 快餐 荞麦面店 咖啡店 面包店 手机店 吧台 收银机 收银台 收银 售票机 点餐机 自动门 对讲机 报警器 感应器 换气扇 条形码 二维码 号码牌 缴费单 积分卡 交通卡 银行卡 在留卡 信用卡 小票 扫码 刷卡 刷不过
电话号码 工作日 工作人员 工作服 下班时间 休息日 交流会 演唱会 欢送会 俱乐部 自我介绍 负责人 管理员 列车员 站务员 快递员 药剂师 美容师 引导员 组织者 外国人 陌生人 联系人 联系方式 注意事项 会议室 会议记录 生日礼物 营业所 避难所 失物招领处 不动产 停车场 购物中心 会展中心 体检中心 出租车 公交车 自行车 婴儿车 新干线 检票口 始发站 末班车 后备箱 红绿灯
山手线 京王线 京急线 井之头线 中央线 半藏门线 小田急线 千代田线 秋叶原 涩谷 高圆寺 立川 羽田机场 山脚下
有没有 能不能 要不要 会不会 带不带 去不去 停不停 行不行 用不用 加不加 对不上 不太会 不太能 不太想 听懂 听不懂 没听懂 听不清 没听清 听得懂 说得出 说得快 答得上 接得住 接不住
日元 分钟 一口气 一会儿 待会儿 一阵子 一长串 一点点 一两个 两个人 两个 三个 好几个 好久没见 几分钟 几号 几点 几个 几类 几级 哪天 哪边 哪条 哪里 哪家 哪种 哪趟 哪一排 第二天 第一轮 第一杯 第几个 两件事 两种 三种 一瓶 一笔 两句 什么样
结账 付现金 找零 退货 换货 取药 挂号 看病 看牙 初诊 复诊 问诊表 确认书 仿制药 腹痛 燃气 煤气 宽带 水电 停运 绕路 进站 出站 换乘 下楼 右转 左转 打车 迁入 迁出 退租 押金 礼金 收礼 送礼 番茄酱 三明治 热咖啡 味噌汤 隐形眼镜 口腔溃疡 电热水壶 火灾保险 身高体重 人身事故
点单 下单 点菜 报菜名 杯型 尺码 换尺码 试穿 搭话 应声 排长队 朋友家 工作证 餐馆 餐位 台子 脱鞋 畅饮 开席 续摊 香菜 贴纸 名字 顺口 敬语 网购 话费 交通费 时段 清理 清楚 说清 道别 擦身而过 一览表 三位数 说明 私了 本人确认 替代 停用 停机 停卡 急事 小摩擦 平板 地址 理由 名片 告辞 收尾 转接 留言 复述 半句 车灯 车主 车种
二十分钟 三十分钟 十五分钟 十分钟 医嘱 就诊卡 怎么办 不明说 洗衣机 热水器 塑料瓶 燃气灶 止痛药 钡餐 退烧 到点 大件 旧衣 京叶线 电费 项目组 十二点 十一点 问法 喝一杯 六七个 五六个 大热天 前阵子 这周 用药手册 吃的药 一边 一上午 一大串 几张 几周 几公里 几件 一个月 在留期限 几天内 联络单 手续费 保证公司 哪一栏 煤气味 救护车 打过去 打过来 下一步 按摩店 健身房 外来词 哪了
`.trim().split(/\s+/).sort((a, b) => b.length - a.length).join('|'), 'g');

/** 数字跟单位不分开：「7 日元」「第 3 页」「打 110」 */
const NUMBER = /(?:第|打|拨|约|共|每|前|后|剩|按|选)? ?\d[\d,.:：‑-]* ?(?:万?日元|分钟|小时|个月|号线|号|点半?|分|个|段|句|题|天|年|月|日|周|次|岁|度|页|楼|层|室|人|位|份|杯|盒|件|张|公里|厘米|块)?/g;

/** 不放在一行开头的标点；不留在一行末尾的标点 */
const CLOSE = /^[，。、；：！？）」』》〉”’…～・·%‰,.;:!?)\]}]/, OPEN = /[（「『《〈“‘([{]$/;
/** 跟着前面走的字：不放在一行开头 */
const TAIL = /^[的了吗呢吧啊着过们地得时里]$/;

/**
 * 中文里夹的日语：浏览器照中文切，会从词中间断开（くだ/さい、静か/な店、電話/を切る）。连着的假名不断，紧挨着的前面那个汉字也不断。
 * 前面是 SAID 这几样的，是中文说到一半才轮到日语（「是/ない」「备份里的/ます形」），照旧断。一行都放不下的，样式里的 overflow-wrap 会断
 */
const KANA = /^[ぁ-ゖァ-ヺー]/, STEM = /[ぁ-ゖァ-ヺー\u4e00-\u9fff々]$/, SAID = /(?:[的了是说叫把给跟和或就也还不个这种类变带答掉现]|[变换改]成|[不再]加|跟着|变回|只有|一瓶|也念|面接|学到|练熟)$/;

let cutter: Intl.Segmenter | null | undefined;
const segmenter = () => (cutter ??= typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null);

const known = new Map<string, string[]>();
/** 切成一块一块，只在块和块之间换行。浏览器太老、切不了时整句是一块 */
export function chunks(text: string): string[] {
  let out = known.get(text);
  if (!out) known.set(text, (out = cut(text)));
  return out;
}

function cut(text: string): string[] {
  const s = segmenter();
  if (!s) return [text];
  const inside = new Set<number>();
  // 词典里的词，和引号里短短的一句，都不切开
  for (const re of [WHOLE, /「[^」]{1,12}」/g, NUMBER]) for (const m of text.matchAll(re)) for (let i = 1; i < m[0].length; i++) inside.add(m.index + i);
  // 先按词典拼成词，标点跟着前面（开括号跟着后面）；一段标点里的词放在一起
  const parts: string[][] = [[]];
  let open = '';
  for (const { segment: w, index } of s.segment(text)) {
    const now = parts[parts.length - 1], before = now.length ? now : parts[parts.length - 2];
    if (inside.has(index)) { if (now.length && !open) now[now.length - 1] += w; else now.push(open + w); open = ''; continue; }
    // 括号刚开，后面又是标点（「（…的）」）：跟着括号走，不能挪到括号前面去
    if (CLOSE.test(w) && open) { open += w; continue; }
    if (CLOSE.test(w)) { if (before) before[before.length - 1] += w; else now.push(w); if (now.length) parts.push([]); continue; }
    if (OPEN.test(w)) { if (now.length) parts.push([]); open += w; continue; }
    now.push(open + w); open = '';
  }
  if (open) parts[parts.length - 1].push(open);
  const out: string[] = [];
  // 只并、不另外切：别处的换行一个都不变
  for (const w of parts.flatMap(join)) { const was = out.at(-1) ?? ''; if (KANA.test(w) && STEM.test(was) && !SAID.test(was)) out[out.length - 1] += w; else out.push(w); }
  return out;
}
/** 词，一个一个的（搜索用） */
export function wordsOf(text: string): string[] {
  const s = segmenter();
  if (!s) return text ? [text] : [];
  const inside = new Set<number>(), out: string[] = [];
  for (const m of text.matchAll(WHOLE)) for (let i = 1; i < m[0].length; i++) inside.add(m.index + i);
  for (const { segment, index } of s.segment(text)) if (inside.has(index)) out[out.length - 1] += segment; else out.push(segment);
  return out;
}
const size = (w: string) => w.replace(/[\s\p{P}]/gu, '').length;
/** 单个字不自己待着：「的、了」跟着前面，别的跟着后面，最后一个字跟着前面 */
function join(words: string[]): string[] {
  const out: string[] = [];
  let held = '';
  for (const w of words) {
    if (!held && out.length && (TAIL.test(w) || !w.trim() || /\s$/.test(out[out.length - 1]))) { out[out.length - 1] += w; continue; }
    const x = held + w;
    if (size(x) < 2) { held = x; continue; }
    out.push(x); held = '';
  }
  if (held) { if (out.length) out[out.length - 1] += held; else out.push(held); }
  return out;
}
