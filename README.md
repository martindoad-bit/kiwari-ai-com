# Kiwari — 日本生活口语实战训练系统（V10）

**Kiwari** 是一款面向准备赴日或已在日本生活的中文母语者的轻量化日语听力与口语实战训练 PWA（https://kiwari-ai.com/）。

---

## 当前体验

1. 首次进入可一键试听三段便利店对话，也可从 15 个主场景和方言拓展中挑选。回到首页可从原队列和段落继续。选段抽屉支持按标题、段号查找。
2. 先听或看原文，自选语速、假名和中文。点「试着回答」听对方说话，按自己的意图开口，再听示范。问法和回答只在有对应录音时出现。需要录音或讲解时进入完整练习。
3. 复习分为没听清的句子、想学会说的句子、词与短语。新收藏的示范保留当时的意图和问题录音。已完成的卡片按间隔再次出现，按钮会提示下次时间。
4. 「我的」显示练过的场景、收藏和生活笔记。默认保持安静，完成提示音在设置中开启。备份包含学习记录，录音留在本机。
5. 开发时以本地素材清单为准。101 个小节中 85 个有实际入口，16 个尚待补充。未配齐的内容单独标出。用 `node scripts/check-scenes.mjs` 复核映射与音频文件。

## 文档导航

| 文档 | 说明 |
|---|---|
| [AGENTS.md](./AGENTS.md) | 协作总则、V9 红线与上线验收标准 |
| [docs/COPYWRITING.md](./docs/COPYWRITING.md) | 文案规范与自动拦截词表 |
| [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) | V10 模块结构、路由与 R2 映射说明 |
| [docs/DIFFICULTY_AND_RECOMMENDATION.md](./docs/DIFFICULTY_AND_RECOMMENDATION.md) | 难度权重与诚实评分参考 |

## 本地开发与构建

```bash
npm install
npm run dev
npm run lint:copy
npx tsc --noEmit
VITE_V4_BASE=https://pub-3a4aba80fb474e02baa085f48e0b4113.r2.dev npm run build
```
