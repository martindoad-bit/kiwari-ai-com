# 波波岛日语

给住在日本、说中文的人练听和说。挑一件生活里的事，听到跟得上，说得出口，隔几天还会。

**先读 `docs/系统.md`，照它报到**：九条纪律和系统地图。每次只改一个系统，好的碰不到。每个文件夹里的 `AGENTS.md` 写着那一块最容易弄坏的地方；哪个文件归哪个系统，以 `tools/systems.json` 为准。

再读 `docs/产品设计.md`（有哪些页面、叫什么、上限），`docs/裁决.md`（为什么这么定、谁输了），`docs/文案.md`（字怎么写），`docs/审查员守则.md`（改完找谁来骂）。改内容再看 `docs/难度规则.md`，画图看 `docs/画图清单.md`。

## 目录

| 位置 | 内容 |
|---|---|
| `src/review/` | 复习：什么进来、哪天再来、一组怎么排、什么算「会了」「熟了」。规矩只写在这里，纯函数，有测试 |
| `src/steps/` | 练一练、试 5 句、你要怎么说。题怎么出只写在 `kinds.ts`（在问什么、答はい是要还是不要、数字、该怎么回）；`pairs.ts` 哪句问配哪句答 |
| `src/play/` | 播放页：`deck.ts` 播放器和列表（全 App 一个），`steps.ts` 一句放完接下来做什么，`open.ts` 从别的页面开始放，`missed.ts` 按了「没听懂」以后，`Lines.tsx`＋`line/` 气泡 |
| `src/engine/` | 日子、快慢、挑对话、记录怎么改。纯函数 |
| `src/world/` | 地图、每件事的短名和小图（`things.ts`）、谁用哪张脸（`faces.ts`）、哪段配什么画（`art.ts`） |
| `src/store/` | 学习记录，存在本机 `kiwari.17`，另写 `kiwari.16`、`kiwari.15` 两份给旧版本；会接上 V13 以后的。新字段要在 `shape.ts` 里登记 |
| `src/audio/` | 唯一的声音、录音、手机自带的发音和听写 |
| `src/ai/` | 文桑。走 Cloudflare 代理，提示词在 `prompts.ts`，读回来在 `read.ts` |
| `src/offline.ts`、`tools/sw.template.js` | 下载，没网也能听 |
| `src/copy/` | 全部界面文字，一页一个文件 |
| `src/pages/`、`src/study/` | 页面；查词、问文桑 |
| `src/ui/` | 按钮、卡片、分段条、颜色字号（照 GPT 的美术包）；每个词能点的一句（`Tap.tsx`）；换了意思的按钮 0.4 秒不接点按（`settle.tsx`） |
| `src/data/` | 大多是生成的（`npm run data`）。手写的：`first.ts` 每件事先放哪几段，`pairs.json` 逐对看过的问和答，`near.json` 听着像、意思不一样的错选项 |
| `levels/` | 每件事的难度标注 |
| `tools/` | 内容加工，见下；出图三步，按顺序跑，后面跟美术包目录：`python3 tools/make-art.py <v2 包> --v3 <v3 包>`、`python3 tools/art-stand-ins.py <v2 包> --v3 <v3 包>`（还没画的小图先顶着）、`python3 tools/make-faces.py <v2 包> <v3 包>`、`python3 tools/make-atlas.py <v4 包>`（图鉴的地图）。美术包是仓库的 `art-bobo-island-v2`、`-v3`、`-v4` 三个分支，检出到仓库外面。各工具文件头写着怎么跑。`make-faces.py`（人像：换色变出来的课长、前台、警察……，要 numpy）；`make-voices.py`、`brand/` |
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
| `tools/intents.json` | 452 问各叫什么（「要不要袋子」）。写成对方那句话的中文，不写分类 |
| `tools/labels.json` | 每段对话的短名：没听过也看得见，所以不能露答案。没写的先用场合的前半句顶着 |
| `tools/ask-edit.json`、`say-more.json` | 拆开的问法、几种说法之间的关系（`kind`）、答「はい」等于什么（`yes`）；补写的「你要说的」（还没配音，手机念） |
| `tools/says.json` | 说法表：写法、意思、怎么找到它、画不画虚线、是不是店员专用 |
| `tools/picks.json` | 每段「可以记的」 |
| `tools/numbers.mjs` | 7時、4日、3階 这些数字怎么念、什么意思 |
| `tools/long.json` | 长对话由哪几段接成。改完跑 `node tools/build-long.mjs`（要 ffmpeg）接录音 |
| `tools/long-new.json` | 新写的 40 条长对话。改了哪句，用 `python3 tools/speak.py long` 重配（要本机的 VOICEVOX），照 `kana` 念 |
| `tools/details.json` | 长对话的听力题，一段三道。改完 `node tools/details-check.mjs` |
| `tools/vocab/` | 2000 个单词：分几本、几组、先后，写法见里头的说明。缺的声音 `node tools/build-vocab.mjs --need > 单子.json`，再 `python3 tools/speak.py course 单子.json` |
| `tools/phrases/` | 200 句：场合、错的选项、挖空、拆块。改完 `node tools/phrases/check.mjs` |
| `tools/grade/` | 难度 1 到 5 的尺子、找起点的题。规矩在 `docs/难度规则.md` |
| `tools/course/` | 三十个话题（`topics.json`）。82 节课的稿留着，不生成。改完 `node tools/course/check.mjs`；缺的声音 `node tools/build-course.mjs --need --topics > 单子.json` |
| `tools/tok.json`、`tok-light.json` | 台词切词，`python3 tools/words.py`，再跑 `python3 tools/words_light.py` |
| `src/data/homophones.json` | 听写用的同音写法，`python3 tools/homophones.py` 生成。取自 mecab-ipadic，版权说明在文件里 |
| `tools/shared-off.json`、`quick.json`、`bank-why.json`、`todo.json`、`speakers.json`、`icons.json` | 不适合这个场合的公共问法、不能互相当错项的说法、题库解释、只听类该怎么做、说话人中文名、小节图标 |

Python 工具要 `pip install pyopenjtalk sudachipy sudachidict_core budoux jieba`，只在做数据时用。

## 常用命令

```bash
npm install
mkdir -p site && for d in content audio art old/mark.svg old/apple-touch-icon.png old/manifest.webmanifest old/pwa-192.png old/pwa-512.png; do ln -sfn ../../$d site/$(basename $d); done   # 源码在仓库的 app/ 里时
npm run data      # 改了 levels/ 或 tools/*.json 以后跑
npm run dev       # http://127.0.0.1:5189
npm test
npm run lint:copy
npm run check     # 上面几样一起跑，再报这次改动碰了哪几个系统
node tools/scope.mjs --only 记忆   # 说好只动一个系统：碰了别的就报错
node tools/release.mjs ..   # 构建并放到仓库的 old/，推到 main 就上线
node tools/release.mjs .. --source   # 源码不在仓库的 app/ 里时：只同步说明、检查和工具，不出新包
node tools/scope.mjs --who src/play/deck.ts   # 这个文件归哪个系统
node tools/back.mjs --list             # 从上一版到现在动过哪些系统；node tools/back.mjs 画 演练退回
```

内容或格式变了，把 `src/content.ts` 里的 `V` 加一；换了录音，把 `tools/sw.template.js` 里录音缓存的版本加一。

## 退回

退回 V16（最后一版 `15f9618a`）：把仓库根目录换回那一版就行，不用改 `sw.js`。学习记录不用管：V17 一直另写一份 V16 读得了的，退回去接着用；再升上来，V17 才有的（会了的、熟了的、哪天该再来）也还在。
