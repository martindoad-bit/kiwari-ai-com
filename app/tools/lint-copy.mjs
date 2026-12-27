#!/usr/bin/env node
/**
 * 查界面文字（npm run lint:copy）。规矩见 docs/文案.md。只拦三种：名字写错的、说「我」「您」的、哄人催人的；语气上的（SOFT）只提醒，留不留由签字的人定。
 *
 * 1. src/copy/ 里不能有「不写」的词，中文和数字、英文之间要空一格。有就报错。
 * 2. src/copy/ 以外的 .ts、.tsx 不能写死中文界面文字。旧页面还没换完，现在只数一数；换完把 STRICT 改成 true。
 *    想先看看打开以后的样子：node tools/lint-copy.mjs --strict。想看每一处在哪：--all
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';

/** 旧页面都换完以后改成 true */
const STRICT = true;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const strict = STRICT || process.argv.includes('--strict'), all = strict || process.argv.includes('--all');

/** 字分四类（docs/文案.md）：每个文件头一行写默认归哪类，例外的在那一条上面的注释里写【提示】这样的标记 */
const KINDS = ['功能', '学习', '岛屿', '提示'];
/** 只查某几类的：[词或正则, 为什么, 查哪几类] */
const ONLY = [
  [/^(?!我的$)[^，。：？]{1,7}的$/, '名字不用「…的」收尾，用通行的叫法', ['功能']],
  [/隔天|原速|连着|不同问法|\d/, '岛屿只写画面，规矩另起一行归功能', ['岛屿']],
  [/这儿|哪儿|那儿|一下子|咱/, '功能不用口语', ['功能']],
];
/** [词或正则, 为什么 ／ 改成什么, 哪几类不查]。名字跟 docs/文案.md 的定稿表、docs/产品设计.md 第 1 节一起改 */
const BANNED = [
  // 口气
  [/[!！]/, '不用感叹号'], [/我(?!的$)/, '界面上只有「你」'], [/您/, '叫「你」'], [/请(?!假)/, '不客套，直接说', ['提示']],
  [/恭喜|加油|太棒|很棒|真棒|厉害|继续努力|再接再厉|别灰心/, '不哄人'],
  [/打卡|挑战|连胜|通关|拿下|毕业|任务|闯关|坚持|连续 ?(\d+|\$\{\}) ?天/, '不催、不比赛'],
  [/抱歉|对不起|遗憾|糟糕|哎呀/, '不道歉，说怎么办'], [/出错了|失败/, '说怎么办', ['提示']],
  [/应该|你该|该[^。，]{1,8}了|必须|务必|推荐|最好|记得|别忘|赶紧|快来/, '不替用户下判断、不催'], [/需要|建议/, '不替用户下判断', ['提示', '学习']],
  [/[哦啦哟呀嘛～]|亲爱|小伙伴/, '不撒娇'], [/欢迎|哈喽|嗨|你好/, '不寒暄，直接说这里有什么'],
  // 演岛、占位、冒充
  [/金币|体力|升级|签到|奖励|成就|宝箱|冒险|岛民|村民|剧情/, '岛是地方，不是游戏'],
  [/厅桑|厅厅仔|花酱|花花仔|另老师|玩偶/, '有名字的只有文桑，别人写身份：「店员」「你」'],
  [/敬请期待|即将|开发中|占位/, '没做好的不露出来'],
  [/真人/, '录音不说是真人的，AI 念的写「手机念的」'],
  // 广告腔、AI 腔
  [/轻松|助你|开启|沉浸|赋能|提升|高效|快速|解锁|探索|旅程|精准|地道|量身|专属|全新|智能|一键|畅|尽情|夯实|巩固|强化|魅力|不仅|不但|让你/, '广告腔'],
  [/舒适区|硬骨头|打穿|保命|磨耳朵|练耳朵|抓瞎|鸡肋|换换口味|刷一遍|刷题/, '不用比喻俗语'],
  // 做产品的人的词
  [/段落|材料|素材|本节|模块|当前|档|到期|范围|系统|后台|引擎|算法|数据|缓存|同步|初始化|参数|配置|版本|模式|TTS|VOICEVOX(?!:)|合成|i\+1/i, '做产品的人的词'],
  [/语法|句型|词汇量|中级|初级|高级|\bN[1-5]\b|水平|难点|考点|升阶|薄弱/, '考试的词'],
  [/点击|进行|立即|暂无|操作/, '说明书的词：点、选，空着的时候写怎么才会有'], [/查看|输入|成功|完成/, '只在功能、提示里用', ['功能', '提示']],
  // 一样东西一个名字：docs/产品设计.md 第 1 节的词表
  [/Kiwari(?!备份)/, '叫「波波岛」'], [/岛上|回岛/, '叫「首页」'], [/手帐|手账|学习本(?!里的都在这里)|生词本|笔记/, '叫「复习」，存进去叫「收藏」'],
  [/记下来|记下了|回头再听|常听的|记住了/, '叫「收藏」'], [/找文桑|接着聊|讲一遍|你要说的/, '叫「和文桑聊」「复述」「你要怎么说」'],
  [/一句一停|精听|连着听/, '叫「逐句暂停」「听」'], [/换种/, '叫「别的说法」'], [/存到手机|离线/, '叫「下载」'],
  [/基础|进阶|实战/, '不给用户分档'], [/太难|太简单|忘了/, '叫「没听懂」'], [/有意外|岔子|难一点的|容易的/, '叫「简单」「稍难」'], [/会了的|(?<!没)听过的(?![句对、])|没听完的/, '叫「已掌握」「收听记录」「未听完」'], [/随便听听|只听(?!懂|到)/, '叫「随机播放」「连续播放」'], [/(?<!添)加到(?:主屏|桌面)/, '叫「添加到主屏幕」'], [/值得(?:收藏|记)/, '叫「这段常用的」'],
  [/泛听|影子|角色扮演|对练|陪练|小助手|机器人/, '看词表'], [/单词/, '叫「词」'], [/场景|小节|筛选|队列|歌单|穿插|乱序/, '做产品的人的词'],
  // 汇报状态
  [/共 ?\$\{\}|约 ?\$\{\} ?分钟|\$\{\} ?段|\$\{\} ?条|从第 ?\$\{\}/, '不报数'],
];

/** 只提醒、不拦的：看「为什么」那句认。全拦的时候，正常的说法写不出来，只好绕着写，更怪（docs/裁决.md 118） */
const SOFT = /感叹号|不客套|不替用户下判断(?!、不催)|不道歉|说怎么办|不撒娇|不寒暄|广告腔|不用比喻俗语|做产品的人的词|考试的词|说明书的词|只在功能、提示里用|不报数|不替用户下判断、不催/;

/** 整个不查的文件：测试、内容、搜索的同义词表、发给 AI 的话、中文断行用的词表、照内容里的说话人和小节类型写的规则。都不显示在界面上 */
const NOT_UI = ['src/play/line/match.ts', 'src/pages/ca-search.ts', 'src/pages/book-fill.ts', 'src/ai/prompts.ts', 'src/ui/zh.ts', 'src/study/SayKeys.ts', 'src/world/faces.ts', 'src/pages/place-kit.ts'];
const SKIP = (f) => f.startsWith('src/data/') || /\.test\.tsx?$/.test(f) || NOT_UI.includes(f);
/** 文件里不查的变量：内容里本来就有的名字 */
const SKIP_VARS = { 'src/types.ts': ['LEVEL_NAME'], 'src/content.ts': ['SHELVES'] };

const HAN = /[\u4e00-\u9fff]/, HAN_END = /[\u4e00-\u9fff]$/, HAN_START = /^[\u4e00-\u9fff]/, TIGHT = /[\u4e00-\u9fff][A-Za-z0-9]|[A-Za-z0-9][\u4e00-\u9fff]/;
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const f = path.join(dir, e.name); return e.isDirectory() ? files(f) : /\.tsx?$/.test(e.name) && !/\.(test|fixture)\.tsx?$/.test(e.name) ? [f] : []; });   // 测试里的字不上屏幕

/** 走一遍语法树，把写着中文的字都交给 found。注释不在树里 */
function texts(src, file, found) {
  const skipVars = SKIP_VARS[file] ?? [], kinds = [/^\/\/ 【(功能|学习|岛屿|提示)】/.exec(src)?.[1] ?? null];
  /** 紧挨在它上面的注释里写着归哪类 */
  const mark = (at) => { const c = /\/\*((?:(?!\*\/)[^])*)\*\/\s*$/.exec(src.slice(Math.max(0, at - 1200), at))?.[1]; return c && /【(功能|学习|岛屿|提示)】/.exec(c)?.[1]; };
  const nums = []; // nums：现在这几层函数里，哪些参数是数字
  const walk = (n, up, key) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach((x) => walk(x, up, key)); return; }
    // 类型不会显示出来
    if (n.type?.startsWith('TS') && !['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression'].includes(n.type)) return;
    if (n.type === 'VariableDeclarator' && skipVars.includes(n.id?.name)) return;
    if (n.type === 'Property' || n.type === 'VariableDeclaration') { const k = mark(n.start); if (k) { kinds.push(k); inner(n, up, key); kinds.pop(); return; } }
    inner(n, up, key);
  };
  const inner = (n, up, key) => {
    if (n.type === 'Literal') {
      // 跟内容里的字比一比（item.mode === '听'），或者拿它当键，不是界面文字
      const compare = up?.type === 'BinaryExpression' && /^[!=]==?$/.test(up.operator), isKey = up?.type === 'Property' && key === 'key', isCase = up?.type === 'SwitchCase' && key === 'test';
      if (typeof n.value === 'string' && HAN.test(n.value) && !compare && !isKey && !isCase) found({ kind: kinds.at(-1), text: n.value, at: n.start });
      return;
    }
    if (n.type === 'JSXText') { if (HAN.test(n.value)) found({ kind: kinds.at(-1), text: n.value.trim(), at: n.start + n.value.search(/\S/) }); return; }
    if (n.type === 'TemplateLiteral') {
      const said = n.quasis.map((q) => q.value.cooked ?? '');
      if (said.some((s) => HAN.test(s))) {
        // 紧挨着中文的变量是数字，也要空一格
        const tight = n.expressions.some((e, i) => e.type === 'Identifier' && nums.flat().includes(e.name) && (HAN_END.test(said[i]) || HAN_START.test(said[i + 1])));
        found({ kind: kinds.at(-1), text: said.join('${}'), at: n.start, tight });
      }
      walk(n.expressions, n, 'expressions');
      return;
    }
    const fn = /^(ArrowFunctionExpression|FunctionExpression|FunctionDeclaration)$/.test(n.type);
    if (fn) nums.push((n.params ?? []).filter((p) => p.typeAnnotation?.typeAnnotation?.type === 'TSNumberKeyword').map((p) => p.name));
    for (const [k, v] of Object.entries(n)) if (v && typeof v === 'object') walk(v, n, k);
    if (fn) nums.pop();
  };
  walk(parseAst(src, { lang: file.endsWith('x') ? 'tsx' : 'ts' }).body, null, '');
}

const wrong = [], hard = [], soft = [];
let checked = 0; const total = new Set(), byKind = {};
for (const full of files(path.join(ROOT, 'src'))) {
  const file = path.relative(ROOT, full).replaceAll('\\', '/'), copy = file.startsWith('src/copy/');
  if (!copy && SKIP(file)) continue;
  const src = fs.readFileSync(full, 'utf8'), list = [];
  try { texts(src, file, (t) => list.push(t)); } catch (e) { wrong.push({ file, line: 0, text: String(e.message ?? e).split('\n')[0], why: '读不懂这个文件' }); continue; }
  for (const t of list) {
    const at = { file, line: src.slice(0, t.at).split('\n').length, text: t.text.replace(/\s+/g, ' ').slice(0, 60) };
    if (!copy) { hard.push(at); continue; }
    checked++; total.add(t.text);
    if (!t.kind && !wrong.some((w) => w.file === file && w.kindless)) wrong.push({ ...at, kindless: true, why: `没写归哪类。文件头一行写 // 【功能】（${KINDS.join('、')}）` });
    for (const [re, why, free] of BANNED) { if (free?.includes(t.kind)) continue; const m = re.exec(t.text); if (m) (SOFT.test(why) ? soft : wrong).push({ ...at, why: `「${m[0]}」${why}` }); }
    for (const [re, why, on] of ONLY) { const m = on.includes(t.kind) && re.exec(t.text); if (m) wrong.push({ ...at, why: `【${t.kind}】「${m[0]}」${why}` }); }
    byKind[t.kind] = (byKind[t.kind] ?? 0) + 1;
    if (t.tight || TIGHT.test(t.text.replace('Kiwari备份', ''))) wrong.push({ ...at, why: '中文和数字、英文之间空一格' });
  }
}

if (hard.length) {
  const by = new Map(); hard.forEach((h) => by.set(h.file, [...(by.get(h.file) ?? []), h]));
  console.log(`\n写死在 src/copy/ 外面的中文：${hard.length} 处，${by.size} 个文件${strict ? '' : '（先不算错，换完打开 STRICT）'}`);
  for (const [f, xs] of [...by].sort((a, b) => b[1].length - a[1].length)) { console.log(`  ${String(xs.length).padStart(3)}  ${f}`); if (all) xs.forEach((x) => console.log(`         ${x.line}: ${x.text}`)); }
}
if (soft.length) {
  console.log(`\n${soft.length} 处提醒（不拦，签字的人看一眼）：`);
  soft.forEach((w) => console.log(`  ${w.file}:${w.line}  ${w.why}　${w.text}`));
}
if (wrong.length) {
  console.error(`\n${wrong.length} 处要改：`);
  wrong.forEach((w) => console.error(`  ${w.file}:${w.line}  ${w.why}\n      ${w.text}`));
}
const bad = wrong.length > 0 || (strict && hard.length > 0);
console.log(bad ? '\n没过。' : `\n过了。src/copy/ 查了 ${checked} 条，${[...total].join('').match(/[\u4e00-\u9fff]/g).length} 个字。${KINDS.map((k) => `${k} ${byKind[k] ?? 0}`).join('　')}`);
process.exitCode = bad ? 1 : 0;
