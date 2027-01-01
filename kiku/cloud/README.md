# 每日日语的同步：云上那一份

一个很小的 Cloudflare Worker（`worker.js`），记录存在它自带的一个小库里（Durable Object，免费计划能用）。没有登录：用户定的，「那就不要账号密码，现在没有别人用，你就确定我全平台都同步就行了」。

## 放上去（给帮他部署的 AI）

在他的 Mac 上跑。只要两个文件，不用拉整个仓库。Node 要 22 以上。

```bash
mkdir -p ~/kiku-sync && cd ~/kiku-sync
curl -fsSO https://raw.githubusercontent.com/martindoad-bit/kiwari-ai-com/main/kiku/cloud/worker.js
curl -fsSO https://raw.githubusercontent.com/martindoad-bit/kiwari-ai-com/main/kiku/cloud/wrangler.jsonc
npx --yes wrangler@4.177.0 deploy
```

- 没有别的步骤：不建库，不设密钥。没登录过 Cloudflare 的，它会打开浏览器，让他点一下允许；不弹就先跑 `npx wrangler@4.177.0 login`。
- 它会劝你改用 `cf` 这个工具，不用理，也不用装。
- 终端要走代理才连得上外面的，先设 `https_proxy`。他有好几个 Cloudflare 账号的，选域名是 `martindoad.workers.dev` 的那个。
- 最后印出来的地址要正好是 `https://kiku-sync.martindoad.workers.dev`。不是这个，别改配置，告诉他：要改的是 `kiku/sync.js` 的 `CLOUD` 和 `kiku/index.html` 里的同一个地址。

## 看看好了没有

```bash
U=https://kiku-sync.martindoad.workers.dev
curl -s $U/                                                                          # {"ok":true}
curl -s $U/log                                                                       # {"count":0,"events":[ ]}，他用过以后就不是 0
curl -s -X POST -H 'Origin: https://kiwari-ai.com' -d '{"events":[],"after":0}' $U/sync   # {"events":[],"cursor":0,"more":false,…}
curl -s -X POST -H 'Origin: https://example.com' -d '{}' $U/sync                     # {"error":"origin",…}，别的网页进不来
```

头一回的网址要等一两分钟才通。**别拿假记录去试**：只追加，删不掉，会算进他的进度。

## 以后

- 改了 `worker.js`：把上面四条再跑一遍，记录还在。
- 删掉：`cd ~/kiku-sync && npx wrangler@4.177.0 delete`。云上那份没了，每台设备手里的还在；再放上去，各台下次打开会自己传回来。
- 要加账号：在 `fetch` 里先核对账号，`idFromName('all')` 换成账号名（一个账号一份），`sync.js` 的 `post()` 带上账号。现在不做。

## 接口

- `POST /sync`：`{events, after, book}` → `{events, cursor, more, book, full}`。收下没见过的，给回第 `after` 条以后的；`more` 是还有下一页，拿 `cursor` 当下一次的 `after`。`book` 是这一份的号，删掉重放过就变了，手机看到会从头对一遍。`full` 是收不下新的了。
- `GET /log`：全部记录，一条一行，照发生的先后。给 Claude 看他听了多少。
- 不成的时候是 `{error, why}`。

没有门，所以知道地址的人都能看，也能冒充网页往里写。挡着的是：别的网页一律不理；只追加，不改不删；每条核对编号、日子、种类、时间和认得的字段；一次最多 500 条、1 MB，一条最多 2000 字，一共 2 万条（他一天练两小时，够大半年）；同一个来源一分钟 60 次、一天新加 2000 条。里面只有哪天听了哪篇、哪句没听懂。

## 试

`worker.test.mjs` 试云，`phones.test.mjs` 拿几个浏览器当几台设备试同步。怎么跑写在各自头上。改了 `worker.js` 或者 `../sync.js`，两个都跑。
