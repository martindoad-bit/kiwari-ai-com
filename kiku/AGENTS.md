# 每日日语：纪律

给每一个来干活的人和 AI，不管是哪家的模型。这个文件夹是一个单独的 App（界面上叫「波波岛」，https://kiwari-ai.com/ 和 https://kiwari-ai.com/kiku/ 都是它），2027-01-02 起自己管自己：跟旁边的波波岛日语（`app/`）不共用纪律，不共用代码，只共用插画 `/art/`。

## 先报到

动手之前，先 `git pull`，读完这一页，再把这句话说给派你来的人听：

> 我已经知晓每日日语的纪律，最新版本为「[这一页末尾写的版本和暗号]」。这次动的系统：[哪个]。仓库最新到：[提交号前 8 位]。

每次开工都报，同一个对话里报过了也要重读、重报。提交说明里带一行 `纪律：每日日语 第 N 版 · 暗号`。只聊天、不碰仓库，不用报。

## 十条

1. **一次只动一个系统。** 先在下面的地图里找到它。几个系统共用 `app.js`、`core.js`，只改自己那一段。要动好几个，就分几次提交，一次一个。
2. **内容最要紧。** 听力和书是这个 App 的本钱，别的都是壳。写之前读 `script/写听力.md`、`script/难度.md`。写的人、审故事的人、审日语的人，是三个不同的人；两份审稿的「必须改」没改完，不配音。赶数量的时候也一样：宁可少上一部。
3. **这几样先问他再改：** 一天多少、怎么算听懂、放完接什么、什么时候变难、哪天再复习，和他夸过的（单子在 README）。别的直接做，做完告诉他改了什么、怎么退。
4. **手在他手里。** 放不放、停不停、走不走下一步，等他自己点；他按了播放才接着放。每一步都要有「再来一遍」。
5. **不拿激励哄人。** 屏幕上的数只写真的发生过的、量得出来的。不编成就，不催，不说欠了多少天。拿不准有没有反作用的，不放。
6. **话说得短，说人话。** 用户看得见的字只写在 `copy.js`。不自己造词，不评价他，不解释我们怎么做的。写法照 `../app/docs/文案.md`。
7. **记录只追加。** 老的不改不删，会没会、到几级，都是算出来的。文件和篇的编号用过就不改。
8. **仓库是公开的。** 密码、钥匙、学习记录、聊了什么，一样都不进来。钥匙只放 Cloudflare 的 Secret。
9. **新 App 要能在旧的云上用。** 云（`cloud/`）要在他的 Mac 上放，比 App 晚。先改 App 也不许坏，记录也不许丢。
10. **看过才推，推了就是上线。** 测试过了，再在手机大小的真浏览器里把改到的那几页走一遍，390 和 320 两种宽。没试过的（真手机、真声音）写明没试，不说试过。

每日日语纪律版本：第 1 版 · 点灯

（改了「先报到」「十条」里的任何一句，版本加一，换一个暗号。暗号只写在这里。）

## 地图

| 系统 | 管什么 | 文件 |
|---|---|---|
| 内容 | 听力和书的稿、中文、读音、词，录音怎么配、怎么切，多难，先后 | `script/`、`data/`、`audio/`、`tools/draft.py`、`tools/speak.py`、`tools/speak-read.json`、`tools/voices.json`、`tools/voice_pieces.py`、`tools/make_pieces.py`、`tools/grade.py`、`tools/jlpt.txt`、`tools/make_books.py`、`tools/book/`、`test/read.test.mjs` |
| 文案 | 用户看得见的每个字 | `copy.js` |
| 看板 | 目标、爬坡图、打卡格、听力到哪一级 | `board.js`、`board.css`，`core.js` 的 `goals()`、`daily()`、`board()`、`tally()`、`stairs()` |
| 选篇 | 下一篇放什么、跟哪一部连续剧、跳过以后怎么办、他在哪一级 | `core.js` 的 `states()`、`score()`、`level()`、`next()`、`follow()`、`verdict()`、`again()`、`times()` |
| 听力 | 听力那一页、一部连续剧那一页、盲听到跟读的五步 | `app.js`、`style.css` |
| 对话 | 跟 AI 聊：规矩、记忆、语音、每天花多少 | `talk.js`、`talk.css`、`wav.js`、`cloud/talk.js`、`cloud/talk.test.mjs`、`cloud/try.mjs` |
| 复习 | 单词、语法、错句：存、搜、隔几天再考 | `deck.js`（只算）、`words.js`、`words.css`、`tools/make_dict.py`、`tools/make_grammar.py`、`script/语法表.txt`、`script/词/`、`data/dict.json`、`data/grammar.json`、`test/deck.test.mjs` |
| 阅读 | 书架、一本书、读一集。跟听力是两条线 | `read.js`、`read.css`、`test/apart.test.mjs` |
| 播放 | 出声、录音 | `player.js` |
| 记录和同步 | 账号，记下发生过什么，几台设备合起来 | `session.js`、`store.js`、`sync.js`、`cloud/`、`core.js` 的 `merge()`、`test/sync.test.mjs` |
| 离线 | 没网能打开，有网就是最新的；录音存哪些、什么时候删 | `sw.js`、`stock.js`、`update.js`、`version.js`、`files.json`、`fresh.html`、`fresh.js`、`tools/stamp.mjs`、`test/stock.test.mjs` |
| 说明 | 这一页、README、检查的工具 | `AGENTS.md`、`README.md`、`tools/check.mjs` |

谁能用谁：页面（`app.js`、`talk.js`、`words.js`、`read.js`、`board.js`）→ 只算不碰屏幕的（`core.js`、`deck.js`）→ 记录（`store.js`）→ 内容（`data/`）。下面的不认识上面的。页面之间不互相拿，要用别家的东西，由 `app.js` 接过去（`X.link({…})`）。

## 改完

```bash
node kiku/tools/stamp.mjs        # 写版本号。不跑，手机上拿不到新的
node kiku/tools/check.mjs        # 测试，再看每个提交合不合上面几条
git push origin HEAD:main        # 两到五分钟后就是线上
```

- 提交标题：`【每日日语】<系统>：做了什么`。一个提交里不要混进 `kiku/` 外面的文件。
- 动了 `cloud/`：再跑一遍云的测试（怎么跑、怎么放上去，看 `cloud/README.md`），把给他 Mac 上那个 AI 的话写好，交给他。
- 退回：`git revert <那个提交>`，再跑 `stamp.mjs`，再推。
- 整个网站最多 1 GB。2027-01-02 清过一次，给这个 App 留了 400 多 MB，够再放 14 小时左右的听力。再往上，要把录音搬到别处，只改 `stock.js` 里「录音在哪」那一行。
