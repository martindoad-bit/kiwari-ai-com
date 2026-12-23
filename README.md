# Kiwari — 日本生活口语实战训练系统（V9）

**Kiwari** 是一款面向准备赴日或已在日本生活的中文母语者的轻量化日语听力与口语实战训练 PWA（https://kiwari-ai.com/）。

---

## 核心架构（V9）

1. **15 场景 / 101 小节 / 2 层直达**
   - 严格对齐《生活日语内容大纲》，按 **`基本功 / 每天用 / 住在日本 / 上班`** 四区呈现 15 张主场景卡片 + 1 张拓展方言卡。
   - **砍掉三层空壳中转页**（`SceneGroupView`）与**满屏手风琴折叠墙**（`V5SubSceneList`），首页点击直达平铺的任务卡列表。
   - 6 种小节类型：`应答`、`办事`、`聊天`、`只听`、`短句`、`题库`；待补稿小节诚实标为 `筹备中`。
2. **诚实状态评估（移除「目标分 60/80/90」）**
   - 根据真实练习记录显示状态（`未开始 / 在练 / 熟悉 / 常见对话听得懂 / 能应付常见交流`）。
   - 修复旧版 `scoring.ts` 虚高漏洞（取消无 quiz 的 20 分保底、加入难度权重与按真实段数缩放）。
3. **短对话 3 步自然流（`ShortClipDeckView`）**
   - ① 先盲听（带情境与类型化引导）→ ② 醒目卡片按钮 **`看原文与逐句听`** & **`逐句拆解、录音对比与讲解`** → ③ 诚实反馈与 **`试着开口接话`**（直达隐藏己方台词的模拟对练）。
4. **按意图分流的复习系统（`ReviewQueueView`）**
   - 拆分为 **`没听清的`**（听清移出）、**`想学会说的`**（看中文试说）、**`词与短语`**（记忆间隔卡片）。
5. **内置专项题库**
   - `0.3 价格`、`0.4 时间和日期`：3 秒反应计时（音频播毕开始计时）。
   - `0.7 片假名`：基于高频外来词的识别练习（附例句原声）。

---

## 文档导航

| 文档 | 说明 |
|---|---|
| [AGENTS.md](./AGENTS.md) | 协作总则、V9 红线与上线验收标准 |
| [docs/COPYWRITING.md](./docs/COPYWRITING.md) | 文案规范与自动拦截词表 |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | V9 模块结构、路由与 R2 映射说明 |
| [docs/DIFFICULTY_AND_RECOMMENDATION.md](./docs/DIFFICULTY_AND_RECOMMENDATION.md) | 难度权重与诚实评分参考 |

## 本地开发与构建

```bash
npm install
npm run dev
npm run lint:copy
npx tsc --noEmit
VITE_V4_BASE=https://pub-3a4aba80fb474e02baa085f48e0b4113.r2.dev npm run build
```
