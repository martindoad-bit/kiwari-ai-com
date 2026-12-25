# 这个文件夹：素材的加工工具，和检查、出包

总规矩在 `docs/系统.md`（七条）。一次只动一个系统；动之前说出是哪一个。在这里另外记住：

- 改内容：改这里的稿（`scene-fix.json`、`labels.json`、`intents.json`、`picks.json`……），再跑 `npm run data`。不要直接改 `content/*.json`。
- 台词是上游。改日文，录音就对不上：先记进 `docs/待重配.md`，日文不动。
- `systems.json` 是系统归属表，`scope.mjs` 报这次改动碰了哪几个系统。
- `release.mjs` 出包就是准备上线，要用户同意。只同步说明和工具，加 `--source`。
