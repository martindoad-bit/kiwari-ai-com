# 每日日语（kiku）

一个人用的听读小本：https://kiwari-ai.com/kiku/ 。跟波波岛是两个 App，只借它的插画 `/art/` 和对话内容，不进它的包。没有构建，改完就是成品。

## 系统：一次只改一个，别的文件不碰

| 系统 | 管什么 | 文件 |
|---|---|---|
| 内容 | 对话的稿、中文、读音、词，录音怎么切 | `tools/make_pieces.py`、`data/`、`audio/` |
| 文案 | 用户看得见的每个字。别的文件里不写字 | `copy.js`，写法照 `../app/docs/文案.md` |
| 看板 | 爬坡图、打卡格、到 3 月 31 日的进度 | `board.js`、`board.css`，`core.js` 里的 `PLAN`、`board()` |
| 选篇 | 下一篇放什么、跳过以后怎么办、难度 | `core.js` 里的 `states()`、`next()` |
| 听一篇 | 盲听到跟读的五步 | `app.js` 的「听一篇」、`style.css` |
| 播放和录音 | 出声、录音 | `player.js` |
| 记录和同步 | 记下发生过什么，几台设备合起来 | `store.js`、`sync.js`、`core.js` 里的 `merge()`、`daily()` |
| 离线 | 没网也能打开 | `sw.js`、`tools/stamp.mjs` |

用户定过的（2027-01-01），进度和打卡是两件事：
- 进度：虚线是平均每天对话 10 句、听力 3 篇，到 3 月 31 日 900 句、270 篇；实线是累计。领先还是落后，写清数目。
- 打卡：对话 1 句、听力 1 篇，这天就算打上，不拿 10 和 3 要求每一天，不催。

一天多少、怎么算听懂、放完接什么，要改先问他。

- 改了任何文件：`node kiku/tools/stamp.mjs`（写版本号，不跑手机上拿不到新的），再 `node --test kiku/test/core.test.mjs`
- 外壳、录音放 IndexedDB，不放 Cache：主站更新会清掉不认识的 Cache
- 加对话：`kiku/tools/make_pieces.py` 的 PICKS 末尾加一行再跑。编号用过就不改，记录靠它认

## 记录

在私有仓库 `martindoad-bit/jp-log`，`events/<设备>.json`，每台设备只写自己的。**这个仓库是公开的，学习记录和钥匙不放进来**（只有开头那天的 14 句写在 app.js 的 SEED 里，那天还没有这个 App）。

`{"device":"claude","events":[{"id":"talk-2027-01-02","at":毫秒,"day":"2027-01-02","k":"talk","n":12}]}`

Claude 写 `events/claude.json`：一天一条，`id` 是 `talk-日期`，当天多练了就改同一条的 `n`。
App 写的 `k`：`blind` 盲听完一遍，`done` 精听完（`hard` 第二遍没听清的句子，从 0 数；`still` 看懂以后还没听清的），`skip` 跳过，`why` 跳过的理由，`sec` 练了几秒。`p` 是对话编号。
