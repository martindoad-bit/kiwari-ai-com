/** 播放页（/play）、细调、播放列表、小播放条 */
import type { Gap, Show, Way } from '../types';
import { common } from './common';

const { names } = common;

export const play = {
  back: common.back,
  /** 顶上那行：在放哪张列表 */
  head: {
    /** 两处写名字，三处以上写几个 */
    places: (signs: string[]) => (signs.length > 2 ? `${signs.length} 个地方` : signs.join('、')),
    clip: (n: number, all: number) => (all === 1 ? '1 段' : `第 ${n} 段，共 ${all} 段`),
    note: (n: number, all: number) => `第 ${n} 条，共 ${all} 条`,
    line: common.lineOf,
    nth: (n: number) => `第 ${n} 段`,
    /** 读屏：点开播放列表 */
    open: (where: string, at: string) => `${names.list}：${[where, at].filter(Boolean).join('，')}`,
  },
  /** 临时插进来听别的：点了回到原来那张列表 */
  goBack: (where: string, at: string) => `回到${/^\d/.test(where) ? ' ' : ''}${where}，${at}`,
  /** 从上次停的地方接着放时 */
  restart: '从头放', resumed: (n: number) => `从第 ${n} 句接着放`,
  /** 这一段以后不用再放 */
  sure: { name: '会了', done: '会了，收到「听过的」里了', undo: common.putBack },
  later: names.later,
  /** 第一次点「回头再听」：说一声去哪找 */
  laterFirst: `在「${common.tabs.home}」的「${names.later}」里`,

  /** 字给到哪 */
  show: { label: '字', none: '盖着', ja: '日文', zh: '日文和中文', cn: '中文' } satisfies Record<Show | 'label', string>,

  empty: { title: `还没${names.pick}`, home: common.toHome },
  /** 临时拼起来的一批，上面写在放什么 */
  made: { asks: names.phrases, mine: names.mine, book: names.book, lastBook: '最近一天记的' },

  /** 四种放法。about 只在鼠标停在上面时出：点了马上听得出来，不用再说一遍 */
  ways: {
    label: '怎么放',
    flow: names.flow, stop: names.stop, echo: names.echo, role: names.role,
    about: { flow: '一段接一段放，不停', stop: '放一句停下来，点了再放下一句', echo: '放一句，空一会儿，跟着说', role: '轮到你就停下来，说完放一遍示范' },
  },

  loop: {
    label: '循环',
    list: '循环列表', clip: '循环这段', line: '循环这句',
    /** 图标底下、细调里的两个字 */
    short: { list: '列表', clip: '这段', line: '这句' },
    now: (name: string) => `循环：现在是${name}`,
  },
  speed: common.speed,
  speedNow: common.speedNow,
  times: (x: number) => `${x} 倍`,
  /** 一句的工具里也有的那个「放慢」。开着时，倍速按钮底下写它 */
  slow: { name: '放慢', about: '每句再慢两成', now: (x: number) => `${common.speedNow(x)}，放慢开着` },

  prevClip: common.prevClip, nextClip: common.nextClip, prevLine: common.prevLine, nextLine: common.nextLine,
  /** 中间的大按钮，字写在图标下面 */
  main: { play: common.play, pause: common.pause, next: common.nextLine, said: '说完了', again: common.replay, retry: common.retry },

  /** 大按钮上面的一行 */
  now: {
    line: (who: string, n: number, all: number) => `${who ? `${who} · ` : ''}第 ${n} 句，共 ${all} 句`,
    turn: '轮到你',
    echo: '跟着说',
    /** 不想看动画的人：写出空几秒 */
    secs: (n: number) => `${n} 秒`,
    between: '下一段',
    /** 每段放几遍 */
    lap: (n: number, all: number) => `第 ${n} 遍，共 ${all} 遍`,
    /** 接话：你说完以后放的那一遍 */
    model: '示范',
    ended: '放完了',
    loading: common.sound.loading,
    offline: `${common.offline.clip}，连上接着放`,
    /** 有网，只是慢 */
    slow: '录音加载得慢，还在等',
    /** 没网，列表后面有放得出来的，跳过去了 */
    stored: '没网，先放存下来的',
    /** 这一句没有录音 */
    spoken: '手机念的',
    noVoice: '没有录音，这台设备也没有日语声音',
    skipLine: '这句没放出来，跳到下一句了',
    skipClip: '这段没放出来，跳到下一段了',
    solo: '循环这句',
    range: (a: number, b: number) => `循环第 ${a} 到 ${b} 句`,
    rangeOff: '放整段',
    slept: '时间到，停了',
  },
  strip: '放到哪一句',
  at: common.lineNo,

  /** 「听这些」下面写出现在怎么放，免得躺下才发现只出一句就停。平常的连着听不写 */
  wayLine: {
    times: (n: number) => `每句 ${n} 遍`, laps: (n: number) => `每段 ${n} 遍`,
    wait: '每句停下来等你点', gap: (name: string) => `句后留空「${name}」`,
    quiet: '你的话空出来', after: '说完放示范', stop: '放完一段停下', go: '放完一段接着放',
  },

  fine: {
    title: names.fine,
    /** 三块的小标题 */
    parts: { play: '怎么放', say: '跟读、接话', see: '字和声音' },
    times: '每句放', timesOf: (n: Way['times']) => `${n} 遍`,
    gap: '句后留空', gaps: { 0: '不留', 1: '短', 1.5: '中', 2: '长', wait: '等你点' } satisfies Record<Gap, string>,
    gapAbout: '「短」够跟一遍，「长」够想一想',
    mine: '轮到你时', mines: { play: '放录音', quiet: '空出来', after: '说完放示范' } satisfies Record<Way['mine'], string>,
    laps: '每段放', lapsOf: (n: Way['laps']) => `${n} 遍`,
    rest: '段后留空', rests: { 0: '不留', 1: '两秒', 2: '够看场合' } satisfies Record<Way['rest'], string>,
    next: '放完一段', nexts: { on: '接着放', off: '停下' },
    kana: common.kana,
    noise: '周围的说话声',
    timer: '定时停', timers: { off: '不定时', clip: '放完这段' }, minutes: (n: number) => `${n} 分钟`, short: (n: number) => `${n} 分`,
    /** 快捷键表，只在有键盘的设备上出 */
    keys: { title: '快捷键', items: [['空格', '放、停、说完了'], ['←  →', '上一句、下一句'], ['↓', '掀开这一句'], ['↵', '下一段'], ['1 – 4', '四种放法'], ['S', '字：换下一种'], ['L', '循环：换下一种'], ['[  ]', '慢一点、快一点'], ['/', '去找'], ['Esc', '返回']] },
    /** 定时开着的时候 */
    left: (min: number) => `${min} 分钟后停`, leftClip: '放完这段就停', leftLine: '放完这句就停',
  },

  list: {
    title: names.list,
    count: (n: number, sec: number) => `${n} 段，${common.about(sec)}`,
    lines: (n: number) => `${n} 句`,
    notes: (n: number) => `${n} 条`,
    pick: names.pick,
    picked: '收起',
    none: '这样挑，一段也没有',
    /** 改了挑的，点了才换；没从第一段开始的（前面的都听过了），照实写 */
    start: (n: number, at: number) => `听这 ${n} 段${at ? `，从第 ${at + 1} 段起` : ''}`,
    stopped: (n: number) => `停在第 ${n} 句`,
    everywhere: '全部',
    order: '顺序', orders: { mix: '轮着来', seq: '按顺序', rand: '打乱', met: '记过的在前' },
    drop: '去掉', dropOf: (name: string) => `去掉：${name}`,
    dropped: '去掉了一段', undo: common.putBack,
    heard: '听过', now: '正在放',
    /** 场合还没读到，先写它是第几段 */
    unread: (n: number) => `第 ${n} 段`,
    sec: common.length,
  },

  /** 别的页面底下的小播放条 */
  mini: { open: (what: string) => `回到播放页：${what}` },
};
