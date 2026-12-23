# Kiwari V14

在日本生活的中国人练听和说。用户选场景，产品安排怎么练。

先读 `docs/产品设计.md`（为什么这么做，哪些不能动）和 `docs/难度规则.md`（档位怎么定）。

## 目录

| 位置 | 内容 |
|---|---|
| `src/engine/` | 学习引擎：下一步练什么、什么时候变难变简单、隔几天再来。纯函数，有测试和模拟 |
| `src/store/` | 学习记录，存在本机 `kiwari.14`；第一次打开会搬 V13 的记录 |
| `src/audio/` | 播放、快慢、背景人声、录音 |
| `src/steps/` | 听、说、一问一答、自测、题库五种练习 |
| `src/pages/` | 首页、一组练习、目录、小节、常用说法、收藏、记录、设置 |
| `src/ui/` | 公共零件、颜色字号（`base.css`）、日文注音和中文断行 |
| `src/data/` | 自动生成的目录和图标，不要手改 |
| `levels/` | 每个小节的难度标注，改难度改这里 |
| `tools/` | 内容加工，见下 |
| `site/` | 指向仓库根目录的 `content`、`audio`、`art`（本地软链接，不提交） |
| `docs/打磨/` | 颜色、文案、显示、手感四份细则和理由 |
| `docs/内容缺口.md`、`docs/待重配.md`、`docs/音高.csv` | 接下来要补的内容、要重录的句子 |

## 内容怎么改

不要直接改 `content/*.json`（`npm run data` 会覆盖），改这里：

| 文件 | 管什么 |
|---|---|
| `levels/编号.json` | 档位、快慢、吵不吵、一句说明 |
| `tools/patches.json` | 中文译文、标题、备注、小节名和目标、解释 |
| `tools/scene-fix.json` | 场合。改完跑 `python3 tools/scene_seg.py`（切好换行的地方） |
| `tools/kana.json` | 假名，`python3 tools/kana.py` 生成；再跑 `tools/ruby.py --write tools/ruby.json`、`tools/ruby_break.py`（标到汉字上、切好换行，题库的在 `bank-lines.json`） |
| `tools/reply-*.json`、`variant-replies.json` | 每一句问法配哪一句示范。`reply-fix-3.json` 是最后逐对审过的，优先 |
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
