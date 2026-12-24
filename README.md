# 波波岛日语（V16）

在日本生活的中国人练听和说。网址 https://kiwari-ai.com/ 。岛上每个地方有那里的人会说的话：自己挑哪些、多难、怎么放，产品不替他定；听到的、想说的，记在手帐里。

**推到 `main` 就是上线。**（GitHub Pages 直接发布这个仓库的根目录。）

| 位置 | 内容 |
|---|---|
| `app/` | 源码和说明，从 [app/README.md](./app/README.md) 看起 |
| `app/docs/产品设计.md` | 「轻引导，重功能」：每一页有什么、为什么这么做、什么不做 |
| `app/docs/文案.md` | 界面上的字怎么写 |
| `app/docs/画图清单.md` | 要画哪些图、多大、叫什么名字。画好放进 `art/` |
| `app/docs/难度规则.md` | 材料分四档的依据 |
| `app/docs/内容缺口.md`、`app/docs/待重配.md` | 接下来要补的内容、要重录的句子 |
| `index.html`、`404.html`、`assets/`、`sw.js` | 构建出来的，不要手改 |
| `content/编号.json`、`content/` 里的 `long`、`words`、`grammar`、`index`、`search` | 每个小节的内容、长对话、词典、说法表、反查表、搜索，由 `app/` 里的 `npm run data` 生成，不要手改 |
| `audio/`、`art/` | 录音和配图。`audio/long/` 是接好的长对话 |
| `docs/`、`scripts/`、`phrases.json`、`content/catalog.json`、`content/packs`、`content/v3` | V13 以前留下的，现在不用，只作参考 |

## 改完怎么上线

```bash
git pull
cd app && npm install
# 改 src/、levels/ 或 tools/ 里的东西
npm test
node tools/release.mjs ..     # 检查文案、检查类型、构建，放到仓库根目录
cd .. && git add -A && git commit && git push
```

## 出了问题怎么退回

V15 的最后一版是 `99402bad`。退回去：

```bash
git revert --no-edit 99402bad..HEAD   # 把 V15 之后的提交都退掉
# 推之前，改 sw.js 第 16 行：保留名单里加上 'k16-saved'，不然用户存到手机的录音会被删掉（详见 V16 的 app/README.md「退回」）
git push
```

学习记录存在各人自己的浏览器里。V16 每次都另写一份 V15 读得了的，退回去接着用；以后再升到 V16，两边的都在。
