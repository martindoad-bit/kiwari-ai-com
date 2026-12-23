# Kiwari（V14）

在日本生活的中国人练听和说。网址 https://kiwari-ai.com/ 。用户选场景，产品安排怎么练。

**推到 `main` 就是上线。**（GitHub Pages 直接发布这个仓库的根目录。）

| 位置 | 内容 |
|---|---|
| `app/` | 源码和说明，从 [app/README.md](./app/README.md) 看起 |
| `app/docs/产品设计.md` | 产品规则：为什么这么做，哪些不能动 |
| `app/docs/难度规则.md` | 材料分四档的依据 |
| `app/docs/内容缺口.md`、`app/docs/待重配.md` | 接下来要补的内容、要重录的句子 |
| `index.html`、`404.html`、`assets/`、`sw.js` | 构建出来的，不要手改 |
| `content/编号.json`、`content/search.json` | 每个小节的内容，由 `app/` 里的 `npm run data` 生成，不要手改 |
| `audio/`、`art/` | 录音和配图 |
| `docs/`、`scripts/`、`phrases.json`、`content/catalog.json`、`content/packs`、`content/v3` | V13 以前留下的，V14 不用，只作参考 |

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

V13 的最后一版是 `520f3985`。退回去：

```bash
git revert --no-edit 520f3985..HEAD   # 把 V13 之后的提交都退掉
git push
```

学习记录存在各人自己的浏览器里，V14 不改也不删 V13 的记录，退回去还能接着用。
