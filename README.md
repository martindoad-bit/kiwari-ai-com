# 波波岛

**2027-01-02 起，主网址 https://kiwari-ai.com/ 是 `kiku/` 那一个（波波岛，以前叫每日日语），看 [kiku/README.md](./kiku/README.md)。** 下面说的是以前的波波岛日语，现在在 https://kiwari-ai.com/old/ ，留着能用。

给住在日本、说中文的人练听和说。挑一件生活里的事，听到跟得上，说得出口，隔几天还会。

**推到 `main` 就是上线。**（GitHub Pages 直接发布这个仓库的根目录。）

| 位置 | 内容 |
|---|---|
| `app/` | 源码和说明，从 [app/README.md](./app/README.md) 看起 |
| `app/docs/系统.md` | **先读。** 八条纪律和系统地图：每次只改一个系统，好的碰不到 |
| `AGENTS.md`（这里、`app/` 和每个文件夹里） | 给 AI 的提醒。几家 AI 读同一份，所以没有 `CLAUDE.md` |
| `app/docs/产品设计.md` | 每一页有什么、叫什么、复习的规矩、上限 |
| `app/docs/裁决.md` | 为什么这么定，吵过什么、谁输了 |
| `app/docs/审查员守则.md` | 改完找谁来挑错、怎么挑 |
| `app/docs/文案.md` | 界面上的字怎么写 |
| `app/docs/画图清单.md` | 要画哪些图、多大、叫什么名字。画好放进 `art/` |
| `app/docs/难度规则.md` | 难度 1 到 5 怎么算 |
| `app/docs/练到哪了.md` | V19 的拆法：单词、句子、复习的标准，各系统的门 |
| `app/cloud/部署.md` | 登录、同步、录音转文字：在 Cloudflare 上怎么开 |
| `app/docs/内容缺口.md`、`app/docs/待重配.md` | 接下来要补的内容、要重录的句子 |
| `index.html`、`404.html`、`sw.js` | 主网址，只做一件事：去 `kiku/`。手写的 |
| `old/` | 波波岛日语的网页，构建出来的，不要手改。内容、录音、图它从根目录取 |
| `content/编号.json`、`content/` 里的 `long`、`words`、`grammar`、`index`、`search` | 每个小节的内容、长对话、词典、说法表、反查表、搜索，由 `app/` 里的 `npm run data` 生成，不要手改 |
| `content/vocab.json`、`content/phrases.json`、`content/topics.json`、`content/details.json` | 2000 个单词、200 句、三十个话题、长对话的听力题，也是 `npm run data` 生成的 |
| `audio/`、`art/` | 录音和配图。2027-01-02 给每日日语腾地方：整段录音（`audio/full/`、`audio/long/`）只留寺子屋、买东西、在外吃饭三个场景的，别的场景一句一句接着放，单句的都在。要拿回来，去提交 `a7f1b282` |
| `docs/`、`scripts/`、`phrases.json`、`content/catalog.json` | V13 以前留下的，现在不用，只作参考。`content/packs`、`content/v3` 2027-01-02 删了 |

## 改完怎么上线

```bash
git pull
cd app && npm install
# 改 src/、levels/ 或 tools/ 里的东西
npm run check                  # 类型、测试、文案，再报这次改动碰了哪几个系统
node tools/release.mjs ..     # 构建，放到 old/。只改了说明和工具：加 --source，不出新包
cd .. && git add -A && git commit && git push
```

## 出了问题怎么退回

V16 的最后一版是 `15f9618a`。退回去：

```bash
git revert --no-edit 15f9618a..HEAD   # 把 V16 之后的提交都退掉
git push
```

（这样退，主网址也会变回波波岛日语。只想把主网址换回来，退「主网址换成波波岛」那一版就行，交账 V19.3。）

学习记录存在各人自己的浏览器里。V17 每次都另写一份 V16 读得了的，退回去接着用；以后再升上来，两边的都在。下载的录音也不会丢。
