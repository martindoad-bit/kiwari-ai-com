# 波波岛日语 V16

给住在日本、说中文的人练听和说。一座像素小岛，点一处，就听到那里的人在说什么。难度、顺序、怎么放、看不看字，都由用户自己拨；工具都在手边，不点就不出来。

先读 `docs/产品设计.md`（为什么这么做，哪些不能动）、`docs/文案.md`（叫什么、怎么写）、`docs/难度规则.md`（难度怎么定）、`docs/画图清单.md`（还缺哪些画）。

## 目录

| 位置 | 内容 |
|---|---|
| `src/engine/` | 挑哪些、怎么排、记录怎么改。纯函数，有测试 |
| `src/play/` | 播放页：`deck.ts` 播放器和播放列表（全 App 一个），`steps.ts` 一句放完接下来做什么，`open.ts` 从别的页面开始放，`virtual.ts` 把手帐里的句子、各种问法拼成能放的「对话」，`Lines.tsx`＋`line/` 气泡和一句的工具，`Filters.tsx` 挑对话 |
| `src/world/` | 岛：地图、名牌、头像、每段对话配什么画 |
| `src/store/` | 学习记录，存在本机 `kiwari.16`，另写一份给 V15 的 `kiwari.15`；会接上 V15、V14、V13 的 |
| `src/notes.ts` | 往手帐里记 |
| `src/audio/` | 唯一的声音、单句、录音、手机自带的发音和听写 |
| `src/ai/` | 文桑：问、日语怎么说、接着聊、讲一遍。走 Cloudflare 代理，提示词在 `prompts.ts`，读回来在 `read.ts` |
| `src/offline.ts`、`tools/sw.template.js` | 存到手机，没网也能听 |
| `src/copy/` | 全部界面文字，一页一个文件 |
| `src/pages/`、`src/study/`、`src/steps/` | 页面；词卡、问文桑；一问一答和做题 |
| `src/ui/` | 公共零件、颜色字号（`base.css`）、每个词能点的一句（`Tap.tsx`） |
| `src/data/` | 自动生成的目录、大小和图标，不要手改 |
| `levels/` | 每件事的难度标注 |
| `tools/` | 内容加工，见下；`make-art.py`、`make-voices.py`、`brand/` 出图 |
| `site/` | 指向仓库根目录的 `content`、`audio`、`art`（本地软链接，不提交） |

## 内容怎么改

不要直接改 `content/*.json`（`npm run data` 会覆盖），改这里：

| 文件 | 管什么 |
|---|---|
| `levels/编号.json` | 档位、快慢、吵不吵、一句说明 |
| `tools/patches.json` | 中文译文、标题、备注、小节名和目标、解释 |
| `tools/scene-fix.json` | 场合。改完跑 `python3 tools/scene_seg.py`（切好换行的地方） |
| `tools/kana.json` | 假名，`python3 tools/kana.py` 生成；再跑 `tools/ruby.py --write tools/ruby.json`、`tools/ruby_break.py`（标到汉字上、切好换行，题库的在 `bank-lines.json`） |
| `tools/reply-*.json`、`variant-replies.json` | 每一句问法配哪一句示范。`reply-fix-3.json` 是最后逐对审过的，优先 |
| `tools/words.json`、`words-fix.json` | 词典；切词切错的怎么改、补写的词（后者优先） |
| `tools/line-ask.json`、`line-reply.json` | 对话里对方这句在问哪件事、你这句在答哪件事：「段落编号/第几句」→ 问题编号，两件事写成数组，主要的在前。「换个说法」和 `content/asks.json` 用它。怎么算对得上，见 `审查报告/问法标注自查.md` |
| `tools/labels.json` | 每段对话的短名：没听过也看得见，所以不能露答案。没写的先用场合的前半句顶着 |
| `tools/ask-edit.json`、`say-more.json` | 拆开的问法、几种说法之间的关系（`kind`）、答「はい」等于什么（`yes`）；补写的「你要说的」（还没配音，手机念） |
| `tools/says.json` | 说法表：写法、意思、怎么找到它、画不画虚线、是不是店员专用 |
| `tools/picks.json` | 每段「可以记的」 |
| `tools/numbers.mjs` | 7時、4日、3階 这些数字怎么念、什么意思 |
| `tools/long.json` | 长对话由哪几段接成。改完跑 `node tools/build-long.mjs`（要 ffmpeg）接录音 |
| `tools/long-new.json` | 新写的 30 条长对话，还没配音。配音照 `kana` 念 |
| `tools/tok.json`、`tok-light.json` | 台词切词，`python3 tools/words.py`，再跑 `python3 tools/words_light.py` |
| `src/data/homophones.json` | 听写用的同音写法，`python3 tools/homophones.py` 生成。取自 mecab-ipadic，版权说明在文件里 |
| `tools/shared-off.json`、`quick.json`、`intents.json`、`bank-why.json`、`todo.json`、`speakers.json`、`icons.json` | 不适合这个场合的公共问法、不能互相当错项的说法、问题名、题库解释、只听类该怎么做、说话人中文名、小节图标 |

Python 工具要 `pip install pyopenjtalk sudachipy sudachidict_core budoux jieba`，只在做数据时用。

## 常用命令

```bash
npm install
mkdir -p site && for d in content audio art mark.svg apple-touch-icon.png manifest.webmanifest pwa-192.png pwa-512.png; do ln -sfn ../../$d site/$d; done   # 源码在仓库的 app/ 里时
npm run data      # 改了 levels/ 或 tools/*.json 以后跑
npm run dev       # http://127.0.0.1:5189
npm test
npm run lint:copy
node tools/release.mjs ..   # 构建并放到仓库根目录，推到 main 就上线
```

内容或格式变了，把 `src/content.ts` 里的 `V` 加一；换了录音，把 `tools/sw.template.js` 里录音缓存的版本加一。

## 退回

退回 V15 时，把仓库根目录换回 V15 的文件（V15 的 sw.js 版本号是 `36d3459578`），推之前先改它的 `sw.js` 第 16 行，保留名单里加上 `'k16-saved'`：

```js
// 原来
for (const k of await caches.keys()) if (![SHELL, DATA, MEDIA].includes(k)) await caches.delete(k);
// 改成
for (const k of await caches.keys()) if (![SHELL, DATA, MEDIA, 'k16-saved'].includes(k)) await caches.delete(k);
```

不改的话，用户点「存到手机」存下的录音（在 `k16-saved` 里）会被 V15 整个删掉。V15 自己用不到这些，留着是为了以后再发 V16 时还在，不用重下。学习记录不用管，V16 一直另写一份给 V15。
