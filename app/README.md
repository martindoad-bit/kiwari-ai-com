# Kiwari V15

在日本生活的中国人练听和说。用户自己选场景、选难度、定每一段学多深；产品把合适的下一段递过来，把学到的留在学习本里。

先读 `docs/产品设计.md`（为什么这么做，哪些不能动）、`docs/文案.md`（字怎么写）、`docs/难度规则.md`（难度怎么定）。

## 目录

| 位置 | 内容 |
|---|---|
| `src/engine/` | 下一段给什么、记录怎么改。纯函数，有测试 |
| `src/queue.ts` | 现在听到哪一段、列表里的下一段 |
| `src/store/` | 学习记录，存在本机 `kiwari.15`；第一次打开会搬 V14 或 V13 的记录 |
| `src/notes.ts` | 往学习本里记 |
| `src/audio/` | 播放、单句循环和放慢、一段接一段放（锁屏也放）、录音、手机自带的发音和听写 |
| `src/ai/` | 问 AI、看复述。走 Cloudflare 代理，提示词在 `prompts.ts` |
| `src/copy/` | 全部界面文字，一页一个文件 |
| `src/pages/`、`src/study/`、`src/steps/` | 页面；原文、词卡、问 AI、复述；一问一答和做题 |
| `src/ui/` | 公共零件、颜色字号（`base.css`）、每个词能点的一句（`Tap.tsx`） |
| `src/data/` | 自动生成的目录和图标，不要手改 |
| `levels/` | 每个小节的难度标注 |
| `tools/` | 内容加工，见下 |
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
| `tools/says.json` | 说法表：写法、意思、怎么找到它、画不画虚线、是不是店员专用 |
| `tools/picks.json` | 每段「可以记的」 |
| `tools/numbers.mjs` | 7時、4日、3階 这些数字怎么念、什么意思 |
| `tools/long.json` | 长对话由哪几段接成。改完跑 `node tools/build-long.mjs`（要 ffmpeg）接录音 |
| `tools/long-new.json` | 新写的 30 条长对话，还没配音。配音照 `kana` 念 |
| `tools/tok.json` | 台词切词，`python3 tools/words.py` 生成 |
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
