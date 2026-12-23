# Kiwari 系统架构说明（V9）

## 1. 核心路由（2 层直达）

- `tabs`（底部 2 Tab：`场景` / `我的`，无红点）
  - `SceneMapView.tsx`：简洁顶部（`Kiwari` + 搜索 + 按需 `继续上次` / `复习`）+ 4 分区 15 场景卡片 + 拓展 `方言`
  - `ProfileView.tsx`：本周/累计时长、15 场景客观状态、收藏与词本、添加到桌面与提前缓存
- `outline-scene` → `OutlineSceneView.tsx`：平铺任务卡（`开始练` / `继续练` / `挑段` 底部抽屉）、`完整情境长对话` 抽屉、`常用表达` 抽屉、离线轻缓存
- `short-deck` → `ShortClipDeckView.tsx`：3 步自然流（盲听 → 展开原文与逐句听 → 诚实反馈 & `试着开口接话`），支持跨包 `epItems` 连播
- `ep-player` → `EpisodePlayerView.tsx`：长对话与深度精听 / 模拟对练（`1 · 盲听 → 2 · 逐句听 → 3 · 开口`）
- `numbers` → `NumberDrillV3View.tsx`：支持 `initialMode`（`price` / `date` / `time` / `mix`），音频播毕开始 3 秒计时
- `katakana-drill` → `KatakanaDrillView.tsx`：`0.7 片假名`，读取 `vocabIndex` 内 31 个高频外来词及例句音频
- `review-queue` → `ReviewQueueView.tsx`：按意图拆分为 `没听清的` / `想学会说的` / `词与短语`

## 2. 101 小节映射与兼容性

- `src/v4/outline.ts` 是全站唯一的大纲数据源：15 个主场景、101 个小节、6 种类型（`reply / task / chat / listen / short / drill`）。
- 每个小节通过 `sources: [{ packId, subSceneIds }]` 无损映射到现网 R2 音频（`p00`–`p18`、`ear1`、`ear2`），**0 音频断链、0 历史进度丢失**。
- 大纲中等待 Claude 补稿配音的 15+ 个小节诚实显示为 `筹备中`（含目标说明），不阻塞现有练习。

## 3. V9 已彻底删除的旧模块

- `src/v4/SceneGroupView.tsx`（3 层空壳中转页）
- `src/v4/V5SubSceneList.tsx`（满屏手风琴折叠墙）
- `src/v4/SceneDetailView.tsx`（旧目标分场景页）
- `src/v4/sceneGroups.ts`（旧合并分组）
- 以及更早删除的 `TodayView.tsx`、`recommend.ts`、`session.ts`、`SessionPlayerView.tsx`。
