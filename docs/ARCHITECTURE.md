# Kiwari 系统架构说明（V6）

## 1. 技术栈与运行形态

- **前端**：React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Zustand
- **离线能力**：`vite-plugin-pwa` (Workbox) + Cache Storage (`kiwari-offline-audio-v1`) + IndexedDB / `localStorage`
- **内容与音频分发**：
  - 静态前端部署于 GitHub Pages（`kiwari-ai.com`）
  - 20 个场景的剧本 JSON 与全量 MP3（1,405 段对话、整段 + 逐句音频）托管于 Cloudflare R2 公共桶，通过构建期环境变量 `VITE_V4_BASE` 注入
- **AI 讲解**：按需调用 DeepSeek API（仅在用户点击单句「讲解」或「为什么这么说？」时触发，带本地缓存与字数约束）

## 2. 目录与模块职责

```text
src/
├── App.tsx                     # 顶层路由壳（无 SessionPlayerView，全站统一 EpisodePlayerView）
├── lib/
│   ├── audio.ts                # 单例音频引擎（倍速、Seek、MediaSession 锁屏控制、串行队列）
│   └── recorder.ts             # 浏览器录音封装（仅用于跟读与开口 AB 对比，不强迫录音）
├── v3/
│   ├── BottomTabs.tsx          # 底部 3 Tab：首页 / 场景 / 我的（无红点）
│   ├── store.ts                # 路由、知识库（词汇/语法/片假名）、备份导入导出
│   ├── SearchSheet.tsx         # 全库双语同义词检索
│   ├── SettingsSheet.tsx       # 语速、假名、刷新更新、备份管理
│   └── NumberDrillV3View.tsx   # 数字、时间与金额听辨专项
└── v4/
    ├── difficulty.ts           # [V6 核心] 绝对难度映射表(L1–L4) + 舒适区浮标 U + 相对达标标准
    ├── recommend.ts            # [V6 核心] 句型亲缘图 + 双区间螺旋推荐引擎 + 随便练练抽选器
    ├── session.ts              # 按绝对难度划分的稳定小组引擎（4 段一组，中途不漂移）
    ├── store.ts                # 持久化进度、舒适区基准、近期硬骨头目标、SRS 与难句
    ├── TodayView.tsx           # 首页（继续练习 + 随便练练 + 顺手换换 + 近期要办 + 按需复习）
    ├── SceneMapView.tsx        # 场景目录（按真实 L1–L4 筛选 + 真实难度区间标签）
    ├── SceneDetailView.tsx     # 大场景详情页（硬骨头开关 + 离线轻下载 + 翻转层级列表）
    ├── V5SubSceneList.tsx      # [V6 重构] 第一层大难度块 → 第二层自由折叠的细分小场景
    ├── EpisodePlayerView.tsx   # 唯一核心播放器（1盲听 → 2逐句听 → 3开口 + 相对标准轻提示 + 随便练练续抽）
    ├── ReviewQueueView.tsx     # 艾宾浩斯间隔复习（仅消费用户主动标记的内容）
    ├── ProfileView.tsx         # 13 级成长路线、舒适区微调、场景自评、使用记录与离线管理
    ├── ExplainSheet.tsx        # 逐句词法/语法拆解与 AI 追问
    ├── levels.ts               # 13 级客观积分公式（隔离自评）
    ├── match.ts                # 词库/语法/片假名自动匹配（含人名停用词过滤）
    ├── meta.ts                 # 20 个场景中文名、简介、防剧透标题与隐藏包配置
    └── offline.ts              # 轻量离线下载（整段 mp3 优先）与静默预缓存
```

## 3. 状态持久化与隔离边界

| 状态键 | 存储内容 | 隔离约束 |
|---|---|---|
| `settings.activePackId` | 首页「继续练习」的主线场景 | 仅首页切换或点「设为当前练习」时更新；浏览场景页绝不改写 |
| `settings.urgentPackId` | 用户手动指定的「近期要办的事（硬骨头）」 | 最多 1 个；其 `hard` 自评**不拉低**舒适区浮标 $U$ |
| `settings.comfortOverride` | 用户在「我的」中可选的舒适区手动基准 | 默认 `auto`（算法平滑估算） |
| `progress[packId].epListened` | 每段已听遍数 | 按绝对难度分组统计，支撑倒 U 局部扎根与升阶判断 |
| `stuckLines` / `srsCards` | 用户亲手标记的难句与收藏卡片 | **严格仅限用户显式点击写入**，0 静默写入 |

## 4. 离线加载策略

- **自动静默预缓存**：首页打开时静默预缓存「继续练习当前组 + 下一组」的 `fullAudio`（约 1~2 MB），保证移动端秒开。
- **场景整包下载（`lite` 模式）**：只下载该场景所有整段 `fullAudio`（~10~25 MB，请求数减少约 10 倍），单句点听按需加载并由 Workbox 运行时缓存。
