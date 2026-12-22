# Kiwari 系统架构说明（V8）

## 1. 技术栈与运行形态

- **前端**：React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Zustand
- **离线能力**：`vite-plugin-pwa` (Workbox) + Cache Storage (`kiwari-offline-audio-v1`) + IndexedDB / `localStorage`
- **内容与音频分发**：
  - 静态前端部署于 GitHub Pages（`kiwari-ai.com`）
  - 20 个场景的剧本 JSON 与全量 MP3（整段 + 逐句音频）托管于 Cloudflare R2 公共桶，通过构建期环境变量 `VITE_V4_BASE` 注入
- **AI 讲解**：按需调用 DeepSeek API（仅在用户点击单句「讲解」或「为什么这么说？」时触发，带本地缓存与字数约束）

## 2. 目录与模块职责

```text
src/
├── App.tsx                     # 顶层路由壳（scene-group / ep-pack / short-deck / ep-player / numbers）
├── lib/
│   ├── audio.ts                # 单例音频引擎（倍速、Seek、MediaSession 锁屏控制、串行队列）
│   └── recorder.ts             # 浏览器录音封装（仅用于跟读与开口 AB 对比，不强迫录音）
├── v3/
│   ├── BottomTabs.tsx          # 底部 2 Tab：场景（即首页）/ 我的（无红点）
│   ├── store.ts                # 路由（含 short-deck）、知识库（词汇/语法/片假名）、备份导入导出
│   ├── SearchSheet.tsx         # 全库双语同义词检索
│   ├── SettingsSheet.tsx       # 语速、假名、刷新更新、备份管理
│   └── NumberDrillV3View.tsx   # 数字、时间与金额 3 秒反应专项（听辨 + 开口，播毕计时）
└── v4/
    ├── difficulty.ts           # [V8 纯净] 绝对难度映射表(L1–L4)、掌握状态、collectAllUnifiedEpisodes
    ├── scoring.ts              # [V8 诚实] 0–100 听/说双轨评分（仅播放 = 0 分）与数字专项滚算
    ├── sceneGroups.ts          # 诚实场景卡片分组（便利店与生活服务独立拆分）
    ├── store.ts                # 持久化进度、目标分、lastEpTitle、SRS 与难句（已清除 legacy 幽灵字段）
    ├── SceneMapView.tsx        # 首页 = 场景卡片（诚实双进度条、等高卡片、精确继续上次）
    ├── SceneGroupView.tsx      # 多包场景聚合页（坐车出门 / 基本功 / 认识人与聚餐 / 家里和邻居 等）
    ├── SceneDetailView.tsx     # 单包场景详情页（双轨分数、目标分 60/80/90、统一「常用表达」入口）
    ├── V5SubSceneList.tsx      # [V8 精简] 第一层 L1–L4 大按钮 → 第二层 3 段预览 + 展开全部 N 段
    ├── ShortClipDeckView.tsx   # [V8 新增] 短对话（<=35s）轻量卡片流，就地切换上/下段
    ├── EpisodePlayerView.tsx   # 长对话与深度学习播放器（1盲听 → 2逐句听 → 3开口自然模拟）
    ├── ReviewQueueView.tsx     # 艾宾浩斯间隔复习（仅消费用户主动标记的内容）
    ├── ProfileView.tsx         # 精简「我的」（时长与各场景分数、收藏与词本、安装缓存与设置）
    ├── InstallCacheSheet.tsx   # 独立「添加到桌面与提前缓存」引导面板
    ├── ExplainSheet.tsx        # 逐句词法/语法拆解与 AI 追问
    ├── levels.ts               # 13 级客观积分参考（隔离自评）
    ├── match.ts                # 词库/语法/片假名自动匹配（含人名停用词过滤）
    ├── meta.ts                 # 20 个场景中文名、cleanDialogueTitle 标题清洗、防剧透与隐藏包
    └── offline.ts              # 轻量离线下载（整段 mp3 优先）与静默预缓存
```

### V8 已彻底删除的旧模块
- `src/v4/TodayView.tsx`（旧「今天」作业首页）
- `src/v4/recommend.ts`（旧 `comfortAnchor` / 螺旋推荐算法）
- `src/v4/session.ts`（旧 4 段小组封装）
- `src/v4/SessionPlayerView.tsx`（更早版本已删除）

## 3. 状态持久化与隔离边界

| 状态键 | 存储内容 | 约束 |
|---|---|---|
| `settings.lastPackId` / `lastEpId` / `lastEpTitle` | 首页「继续上次」入口 | 记录精确对话名（自测未完成时防剧透）；重置时一并清空 |
| `settings.targetScores[groupId]` | 用户为各场景自选的目标分 | `60 / 80 / 90`（默认 `80`） |
| `settings.numberListenHistory` / `numberSpeakHistory` | 数字时间与金额 3 秒反应记录 | 音频播放结束后才开始计时 |
| `progress[packId].epListened` | 每段已听遍数 | **不直接折算成听/说分数** |
| `progress[packId].epUnderstoodAt` / `epSpokenDone` | 用户确认听懂 / 整段能说 | 诚实计分唯一覆盖来源 |
| `stuckLines` / `srsCards` | 用户亲手标记的难句与收藏卡片 | **严格仅限用户显式点击写入**，0 静默写入 |

## 4. 离线加载策略

- **独立安装与预缓存入口**：首页与「我的」均提供 `InstallCacheEntry`，引导添加到主屏幕并提前缓存常用场景。
- **场景整包下载（`lite` 模式）**：只下载该场景所有整段 `fullAudio`（请求数减少约 10 倍），单句点听按需加载并由 Workbox 运行时缓存。
