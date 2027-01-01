# 每日日语（kiku）

一个人用的听读小本：https://kiwari-ai.com/kiku/ 。跟波波岛是两个 App，只借它的插画 `/art/` 和对话内容，不进它的包。没有构建，改完就是成品。

- `core.js` 只算；`store.js` 存；`sync.js` 同步；`player.js` 出声和录音；`app.js` 画面；`sw.js` 离线
- 改了任何文件：`node kiku/tools/stamp.mjs`（写版本号，不跑手机上拿不到新的），再 `node --test kiku/test/core.test.mjs`
- 外壳、录音放 IndexedDB，不放 Cache：主站更新会清掉不认识的 Cache
- 加对话：`kiku/tools/make_pieces.py` 的 PICKS 末尾加一行再跑。编号用过就不改，记录靠它认

## 记录

在私有仓库 `martindoad-bit/jp-log`，`events/<设备>.json`，每台设备只写自己的。**这个仓库是公开的，学习记录和钥匙不放进来**（只有开头那天的 14 句写在 app.js 的 SEED 里，那天还没有这个 App）。

`{"device":"claude","events":[{"id":"talk-2027-01-02","at":毫秒,"day":"2027-01-02","k":"talk","n":12}]}`

Claude 写 `events/claude.json`：一天一条，`id` 是 `talk-日期`，当天多练了就改同一条的 `n`。
App 写的 `k`：`blind` 盲听完一遍，`done` 精听完（`hard` 第二遍没听清的句子，从 0 数；`still` 看懂以后还没听清的），`skip` 跳过，`why` 跳过的理由，`sec` 练了几秒。`p` 是对话编号。
