# 每日日语 · 同步和对话

正式入口用 [sync.kiwari-ai.com](https://sync.kiwari-ai.com/)，旧入口 [kiku-sync.martindoad.workers.dev](https://kiku-sync.martindoad.workers.dev/) 保留作故障回退，旧版要联网更新后登录。同一账号在两个地址共用同一份学习记录。App 在网络错误、超时、服务出错或回信无法解析时转试旧入口。同一批数据使用原始 ID 和游标，后端按 ID 去重。403、429 等明确的客户端错误不切换。

## 路径和边界

手机 → Cloudflare Pages 项目 `kiwari-kiku-sync` → 服务绑定 `KIKU_SYNC` → 现有 Worker `kiku-sync` → 现有 Durable Object `BOOK`（类 `Book`、001 的实例名 `all`）。

- `pages/public/` 只有 `_worker.js`。直接用绑定传递收到的 Request 和后端响应，原样保留路径、方法、请求体、Origin、CF-Connecting-IP 和 CORS 响应头。没有额外的数据库、缓存、外部 HTTP 转发或写入重试。
- `pages/wrangler.jsonc` 是 Pages 配置。上一级的 `wrangler.jsonc` 属于原 Worker，切域名不部署它。保留 workers.dev 和原绑定，不删服务，不重建库，不换实例名。
- 两个项目都在子域为 `martindoad.workers.dev` 的账户中。用本机 Wrangler 登录，凭据只保留在本机。Cloudflare 管理令牌不进入仓库或前端。

## 部署转发层

在仓库根目录，使用 Node 22 或更新版。先用 `npx wrangler@4.177.0 whoami` 确认账户。现有 Pages 项目已创建。只在首次安装且项目不存在时，才在同一账号下用 `npx wrangler@4.177.0 pages project create kiwari-kiku-sync --production-branch main`。

```sh
cd kiku/cloud/pages
npx wrangler@4.177.0 pages deploy --project-name kiwari-kiku-sync --branch main
```

输出目录已写在配置里。仅部署 public 中的转发代码。GitHub Pages 推送不会自动部署这个独立的 Cloudflare Pages 项目。确认生产环境的服务绑定指向 `kiku-sync`，再用下方验收命令检查 `https://kiwari-kiku-sync.pages.dev`。

## 绑定域名的顺序

1. 在 Cloudflare Pages 的 `kiwari-kiku-sync` 项目里，先在 Custom domains 添加 `sync.kiwari-ai.com`。已添加时保留现状。顺序相反可能报 522。
2. 域名持有人在 j-dns.jp 的 `kiwari-ai.com` 区域新增一条记录。主机 `sync`，类型 `CNAME`，目标 `kiwari-kiku-sync.pages.dev.`（表单不接受末尾点时去掉），TTL 300 秒或默认值。保留现有记录和名称服务器。同名有记录时先停下核对。
3. 等自定义域名显示 Active 且 HTTPS 证书有效，再执行下方检查。App 的同步地址在 `../sync.js`，允许访问的地址在 `../index.html` 的 connect-src。两处要一起更新，再在仓库根目录运行 `node kiku/tools/stamp.mjs`。
4. 回退时让前端重新首选旧入口，重新运行 stamp、测试并发布。无需修改 DNS 或 Worker。不要拆除旧版或已缓存的客户端还在用的地址。

## 五个账号和原有 Worker

两个域名均要求登录，匿名访问进度返回 401。仍用已有的 `kiku-sync`、`BOOK`、`Book` 及已有的迁移。001 始终指向 `all`，其余四个用各自完整账号名作为实例名。不删除或重建服务，不复制旧库，不用请求体的 user 或 book 选择记录本。登录限额使用独立的 login-limits 实例。

**正常更新**。从仓库根目录执行以下命令。确认目标账号、服务名、绑定和已有的 KIKU_ACCOUNTS Secret。先发后端，再验收，最后更新 App。无需改动 Pages 或 DNS。

```sh
cd kiku/cloud
npx wrangler@4.177.0 secret list --name kiku-sync
npx wrangler@4.177.0 deploy --keep-vars
```

**对话的钥匙**。DeepSeek 的 key 放成 Secret，名字 `DEEPSEEK_KEY`，在上面那个目录里跑下面这条，它问的时候把 key 贴进去。只用放一次，正常更新不动它。不写进文件、不写进命令行、不提交。没放的时候，App 里写着「对话还没开通」，别的都不受影响。

```sh
npx wrangler@4.177.0 secret put DEEPSEEK_KEY --name kiku-sync
```

**仅首次初始化或明确要重置全部五个密码时**，在上述目录中，使用 Node 22.18+，选择 Git 仓库之外、尚不存在的私有文件。不要将管道内容打印、保存到日志或加入 Git。现在已经初始化，正常更新跳过这一步。

```sh
set -o pipefail
node accounts.mjs "$HOME/Downloads/kiku-access-NEW.txt" | npx wrangler@4.177.0 secret put KIKU_ACCOUNTS --name kiku-sync
```

本机名单仅限文件所有者读取。服务端 Secret 保存各账号的盐、口令校验值和独立的随机令牌。令牌在重置前长期有效，退出只清除这台设备的登录。重置不会换记录本，其他设备再次同步会要求登录。个人设备使用，不提供公开注册、自助找回或本地数据加密。原有公开的 `data/talk.json` 只展示在 001，不要写入隐私信息。

## 只读验收

- `GET /` 返回 `{"ok":true}`。两个地址的 `POST /login` 接收 JSON `{user,password}`，带 `Origin: https://kiwari-ai.com`，成功返回 `{user,token}`。同一来源每分钟最多 10 次登录。凭证只通过 HTTPS 请求体、响应或授权头传递，不放在 URL、命令行参数或日志中。
- 后续请求带 `Authorization: Bearer <user>.<token>`。用同一个账号读两个域名的 `GET /log`，比较 count。带上述 Origin 调 `POST /sync`，线上只能发 `{"events":[],"after":0}`。比较两边的 user、book、cursor 和记录。一个账号在两处应一致，五个账号的 book 应各不相同。错误 Origin 返回 403，缺少或错配凭证返回 401。
- 浏览器的 OPTIONS 预检允许 Authorization。限流只在本地测试。用带唯一标记请求头的两次 GET / 和按此标记过滤的临时 Wrangler tail 核对同一设备经过两条路径的 CF-Connecting-IP，不保留 IP 或登录信息。大陆网络可能无法直接核对旧入口。
- 在仓库根运行 `node kiku/tools/stamp.mjs`、下方测试及版本检查，再推 GitHub Pages。遇到故障时回退到兼容账号隔离的版本，不要恢复匿名读写。

## 接口和测试

- `POST /sync`：`{events, after, book}` → `{user, events, cursor, more, book, full}`。收下没见过的，给回第 `after` 条以后的；`more` 是还有下一页，拿 `cursor` 当下一次的 `after`。`book` 是这一份的号，删掉重放过就变了，手机看到会从头对一遍。`full` 是收不下新的了。
- `GET /log`：当前账号的全部记录，照发生的先后。
- `POST /talk`：对话，代码在 `talk.js`。`{do:'open', before?, lv?}` 最近说过的，`ears` 是能不能听人说话；`{do:'say', id, text, day, act?, lv?}` 说一句，`act` 是按了哪个快速按钮，回的是一段一段的字，`\u001e` 后面跟一段 JSON；`{do:'settings'}`、`{do:'change', me?, level?, drop?}` 看记忆、改记忆。同一个 `id` 再来，给存着的，不再花钱。对话、记忆跟学习记录在同一个 `Book` 里，一人一份；大家一共花了多少记在单独一本 `talk-purse`。上限写在 `talk.js` 的 `CAP`。用哪个模型可以用变量 `TALK_MODEL` 换。
- `POST /hear`：一段录音（请求体就是声音）→ `{text}`。用 Cloudflare 自己的 Workers AI（`wrangler.jsonc` 里的 `ai`，不用另外的钥匙），声音不存。没有这一项的时候，App 里不出话筒。
- 不成的时候是 `{error, why}`。

登录后，别的网页一律不理；只追加，不改不删；每条核对编号、日子、种类、时间和认得的字段；一次最多 500 条、1 MB，一条最多 2000 字，一共 2 万条（他一天练两小时，够大半年）；同一个来源一分钟 60 次、一天新加 2000 条。里面只有哪天听了哪篇、哪句没听懂。

用例和依赖见两个测试文件开头。在仓库根目录运行另存工具目录的测试，浏览器用本地拦截，Worker 使用本机 workerd，不连线上进度库。

```sh
KIKU_TOOLS=/tmp/kiku-tools node --test kiku/test/*.test.mjs kiku/cloud/worker.test.mjs kiku/cloud/talk.test.mjs kiku/cloud/phones.test.mjs
```
