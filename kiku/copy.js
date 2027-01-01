// 【系统：文案】用户看得见的每个字都在这里，别处不写字。怎么写：../app/docs/文案.md
// 每一组后面标着归哪类：功能、学习、提示
export const T = {
  /* 名字、标签【功能】 */
  app: '每日日语', tabs: { home: '今天', list: '听力', log: '记录' }, listen: '听力', talk: '对话',
  date: (m, d, n) => `${m} 月 ${d} 日 · 第 ${n} 天`, minutes: (n) => ` · 听力 ${n} 分钟`,
  /* 首页【功能】 */
  resume: (name) => `接着听：${name}`, start: (name) => `听下一篇：${name}`, loading: '正在读对话…',
  claude: '打开 Claude 练对话', claudeNote: (link) => `句数由 Claude 记。${link('连上同步')}以后会自动出现在这里。`,
  install: { title: '加到主屏幕', android: '点浏览器右上角的菜单，选「添加到主屏幕」。', ios: '点 Safari 的分享键，选「添加到主屏幕」。', why: '这样没网也能打开，录音和记录也不会被系统清掉。', ok: '知道了' },
  /* 看板【功能】 */
  board: {
    unit: { listen: '篇', talk: '句' }, even: '刚好到线', ahead: '领先', behind: '还差', today: '今天', sum: (n, due) => `累计 ${n}，该到 ${due}`, aria: (n, due) => `累计 ${n}，今天该到 ${due}`, end: '到 3 月 31 日',
    miles: { talk: [[100, '加语音'], [300, '和老师聊'], [600, '约看房'], [900, '租到房']], listen: [[30, ''], [90, ''], [180, ''], [270, '']] },
  },
  /* 听力列表【功能】 */
  list: { all: (n) => `${n} 篇，都已存进手机，没网也能听`, some: (n, k) => `${n} 篇，已存 ${k} 篇到手机`, stream: '连着泛听', meta: (t, n) => `${t} · ${n} 句`, done: (n) => `精听 ${n} 次`, skipped: '跳过了', heard: '听过' },
  /* 记录【功能】 */
  log: { title: '记录', cols: ['日期', '精听', '泛听', '听力时间', '对话'], min: (n) => `${n} 分`, unclear: '没听清的句子', none: '精听时标过的句子会收在这里。下次整篇听清，它就自己拿掉。' },
  /* 听一篇【学习】 */
  steps: ['盲听', '标记', '看懂', '再听', '跟读'], back: '返回', other: '换一篇', speed: '速度', toggle: '播放或暂停', rewind: '退回上一句',
  blind: { tip: '先整篇听一遍，不看字。', go: '精听这篇', next: '再听一遍，标出没听清的', again: '再盲听一遍' },
  mark: { tap: '没听清', still: '还是没听清', tip: '听到哪句不清楚，就点这里', marked: (i) => `第 ${i} 句标上了`, chips: '每一句，点一下标记或取消', was: '橙色框是上次没听清的。', undo: '点数字可以标上或取消。', look: (n) => `看没听清的 ${n} 句`, clear: '都听清了，直接跟读', full: '先看全文', relook: (n) => `再看这 ${n} 句`, shadow: '先跟读', clear2: '都听清了，跟读', shadow2: '直接跟读' },
  study: { play: '放这句', slow: '慢', got: '懂了', fold: '收起其他句子', more: (n) => `看其他 ${n} 句`, none: '还没有标过的句子，下面是全文。点一句可以听。', open: '细看', next: '合上字，再听一遍' },
  shadow: { one: '单句循环', full: '全篇循环', hidden: '字盖住了', phases: ['原声', '你说', '原声', '你的'], prev: '上一句', toggle: '开始或停下', next: '下一句', rec: '录音对比', text: '看字', only: '只练标过的', tipFull: '一句一句跟完，再从头对比原声和你的声音。', tipOne: '听原声，跟着说，再对比。一直循环，到你点下一句。', tipNo: '听原声，空出来的时间你来说。', finish: '完成这篇' },
  over: { title: (n) => `今天第 ${n} 篇`, marked: (name, n) => `${name}，标了 ${n} 句，都收在「记录」里`, clean: (name) => `${name}，一句都没标`, next: (name) => `下一篇：${name}`, home: '回到今天' },
  skip: { said: '跳过了', why: ['太难', '太简单', '没意思'] },
  /* 出了事【提示】 */
  err: { full: '手机存储满了，这一条没记上。清出一点空间再试', sync: '同步出错了，过一会儿再试', noAudio: '这篇还没存进手机，现在又没有网。先听别的，或者连上网再来', noAudioLine: '录音还没存进手机，连上网再听', allSkipped: '都跳过了，没有能放的', micDenied: '没有麦克风权限，先不录音。要录，在系统设置里打开这个网站的麦克风', micBroken: '麦克风打不开，先不录音', micNone: '这个浏览器不能录音。用 Safari 或 Chrome 打开', closed: '没有打开', first: '第一次要连着网打开，以后没网也能用。' },
  /* 同步【提示】。link(字) 会变成能点的链接 */
  sync: {
    title: '同步', bad: '没同步上', on: '已连接', last: (t) => `上次同步 ${t}`, never: '还没同步过', now: '现在同步', off: '断开',
    about: '记录存在你自己的 GitHub 私有仓库里，手机、电脑和 Claude 看到的是同一份。没连之前，记录只在这台设备上。',
    how: [(link) => `${link('新建仓库 jp-log')}，选 Private，勾上 Add a README`, (link) => `${link('做一把钥匙')}：只选 jp-log 这个仓库，Contents 选 Read and write`, () => '把钥匙贴在下面。它只存在这台设备里'],
    repo: '仓库', key: '钥匙', go: '连接', going: '连接中…', busy: '同步中…', done: '同步好了', left: '断开了。这台设备上的记录还在', linked: '连上了，记录已经同步', noKey: '先把钥匙贴进来', badRepo: '仓库写成 名字/仓库名，比如 martindoad-bit/jp-log',
    net: '连不上 GitHub，记录先存在这台设备里，有网再传', wrong: '钥匙不对或者过期了，重新做一把贴进来', deny: '这把钥匙没有权限写这个仓库，或者今天请求太多。检查 Contents 是不是 Read and write', missing: (r) => `找不到仓库 ${r}。先建好它，再确认钥匙选的是这个仓库`, other: 'GitHub 没接受，过一会儿再试', open: (r) => `${r} 是公开的，别人看得到你的记录。在 GitHub 改成 Private 再连`, cannot: (r) => `写不进 ${r}。确认钥匙选了这个仓库，Contents 是 Read and write`,
  },
};
