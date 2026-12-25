> **已过时（V9–V10），只作参考，不要照着做。** 现在的规矩在 [app/docs/系统.md](../app/docs/系统.md)，文案在 `app/docs/文案.md`，难度在 `app/docs/难度规则.md`。

# Kiwari 交互与数据结构（V10）

## 页面和返回位置

- 首页保留场景和我的两个入口。首次推荐为 `p01 / 01A-L1-01…03`。短对话入口与续练分别在 `SceneMapView.tsx` 和 `resumePractice.ts`。保存轻量队列引用，跨包以包号和段号共同定位。回到当前段时从头播放，在同一页暂停后从原秒数继续。
- `OutlineSceneView` 从可用小节中优先显示最近练过的一节。初次体验三段和完整选段列表分别标明。支持标题或全角、半角数字过滤。加载过程中可撤销进入练习的请求。
- `ShortClipDeckView` 保留中文与假名开关、逐句重听和标记。回答时，`answerPractice.ts` 在现有录音中按条件配对，支持购物袋、加热、筷子、积分卡、付款。回到上一句会保留当前段内的选择。每条可选录音仍有原始段号。只听场景不显示开口任务。
- `EpisodePlayerView` 用于深入逐句、开口与录音。由搜索和复习跳转时保留原页位置和练习记录。默认关闭的 `lib/feedback.ts` 只为主动确认听懂、结束复习或设置试听提供提示音，播放对话时静音。
- `ReviewQueueView` 每轮最多 12 张。新标记的开口句带有可选的 `speakingCue`，旧记录缺少此字段时仍可使用原翻译。查看原对话再返回时保留已揭晓的答案。
- `v3/backup.ts` 检查导入数据，确认覆盖后以事务方式写入。导入不会删除本机录音。清空学习记录和导入备份是不同操作。

## 素材和测试

`src/v4/outline.ts` 定义 15 个主场景、101 个小节和 6 种类型。旧素材 10A 混有两个电话场景，列表、续练、进度都需用 `sectionAllowsEpisode` 核对。新加段落时需人工核实归属后更新映射。空栏目继续显示筹备中。

在项目根目录运行 `node scripts/check-scenes.mjs [v5素材目录]`。默认读取相邻的 japanese-dialogue-audio/subscenes_v5/pwa。脚本检查段落归属、续练反查、音频非空和问答来源。线上音频权限和手机离线缓存需单独验证。

## 3. V9 已彻底删除的旧模块

- `src/v4/SceneGroupView.tsx`（3 层空壳中转页）
- `src/v4/V5SubSceneList.tsx`（满屏手风琴折叠墙）
- `src/v4/SceneDetailView.tsx`（旧目标分场景页）
- `src/v4/sceneGroups.ts`（旧合并分组）
- 以及更早删除的 `TodayView.tsx`、`recommend.ts`、`session.ts`、`SessionPlayerView.tsx`。
