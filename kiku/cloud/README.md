# 每日日语 · 同步服务

正式入口用 [sync.kiwari-ai.com](https://sync.kiwari-ai.com/)，旧入口 [kiku-sync.martindoad.workers.dev](https://kiku-sync.martindoad.workers.dev/) 保留给旧设备和故障回退。两个地址共用同一份学习记录。App 在网络错误、超时、服务出错或回信无法解析时转试旧入口。同一批数据使用原始 ID 和游标，后端按 ID 去重。403、429 等明确的客户端错误不切换。

## 路径和边界

手机 → Cloudflare Pages 项目 `kiwari-kiku-sync` → 服务绑定 `KIKU_SYNC` → 现有 Worker `kiku-sync` → 现有 Durable Object `BOOK`（类 `Book`、实例名 `all`）。

- `pages/public/` 只有 `_worker.js`。直接用绑定传递收到的 Request 和后端响应，原样保留路径、方法、请求体、Origin、CF-Connecting-IP 和 CORS 响应头。没有额外的数据库、缓存、外部 HTTP 转发或写入重试。
- `pages/wrangler.jsonc` 是 Pages 配置。上一级的 `wrangler.jsonc` 属于原 Worker，切域名不部署它。保留 workers.dev 和原绑定，不删服务，不重建库，不换实例名。
- 两个项目都在子域为 `martindoad.workers.dev` 的账户中。用本机 Wrangler 登录，凭据只保留在本机。仓库和浏览器都不需要令牌。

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

## 只读验收

线上只发空 events。下面只打印健康结果、条数和状态码。记录只追加，禁止用示例记录试写。

```sh
U=https://sync.kiwari-ai.com
OLD=https://kiku-sync.martindoad.workers.dev
curl -fsS "$U/"
for base in "$OLD" "$U"; do
  curl -fsS "$base/log" | node -p "JSON.parse(require('fs').readFileSync(0,'utf8')).count"
done
for origin in https://kiwari-ai.com https://example.com; do
  curl -sS -o /dev/null -w '%{http_code}\n' -H "Origin: $origin" \
    -d '{"events":[],"after":0}' "$U/sync"
done
```

期望根路径返回 `{"ok":true}`，没有新学习时两边条数相同，两个 POST 依次为 200、403。大陆网络可能无法直接核对旧接口，需要能访问两边的网络。限流只在本地测。在同一设备上可以用临时、限定探测请求头的 Wrangler tail 对比两条健康检查到达 Worker 时的 CF-Connecting-IP，只核对是否一致，不保存日志或 IP。

## 接口和测试

- `POST /sync`：`{events, after, book}` → `{events, cursor, more, book, full}`。收下没见过的，给回第 `after` 条以后的；`more` 是还有下一页，拿 `cursor` 当下一次的 `after`。`book` 是这一份的号，删掉重放过就变了，手机看到会从头对一遍。`full` 是收不下新的了。
- `GET /log`：全部记录，一条一行，照发生的先后。给 Claude 看他听了多少。
- 不成的时候是 `{error, why}`。

没有门，所以知道地址的人都能看，也能冒充网页往里写。挡着的是：别的网页一律不理；只追加，不改不删；每条核对编号、日子、种类、时间和认得的字段；一次最多 500 条、1 MB，一条最多 2000 字，一共 2 万条（他一天练两小时，够大半年）；同一个来源一分钟 60 次、一天新加 2000 条。里面只有哪天听了哪篇、哪句没听懂。

用例和依赖见两个测试文件开头。在仓库根目录运行另存工具目录的测试，浏览器用本地拦截，Worker 使用本机 workerd，不连线上进度库。

```sh
KIKU_TOOLS=/tmp/kiku-tools node --test kiku/test/*.test.mjs kiku/cloud/worker.test.mjs kiku/cloud/phones.test.mjs
```
