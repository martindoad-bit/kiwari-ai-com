// 【系统：练习时间】什么算练：改了先出方案（裁决 130）。先读 docs/系统.md。
/**
 * 练了多久。存在 store/time.ts，这里管什么算练、怎么加起来。真练了的都算上，没练的一秒不算；同一刻只算一样。
 *
 * 页面：做题、开口的页挂一句 useSpend('quiz') ／ useSpend('say')，别的不用管。做完那一页（对了几个）开着也没事，不碰就停。
 *
 * 播放（audio/engine.ts）：录音每往前走一点报一次，前台一帧一次、锁屏一秒一次都行。
 *   heard(秒)　对话（job.stays）。后台、锁屏也算听。
 *   stir(秒)　 别的声音：单句、问法、示范。做题的页开着，算做题；没有这种页（问法、搜索里点一句），算听。
 *   秒是真的过去的秒数：录音走了几秒 ÷ 倍速；放完那一下（ended）把最后一点也补上。跳着走的、停顿的无声不报；放他自己录的，只叫 stir()。
 *   跟读、换你说：播放页这时候挂 useSpend('say')，留空给他说的那几秒叫 stir()，整个来回就都算开口。
 *   手机念的没有进度：开始叫一次 stir()，念完把念了几秒报上来（对话里的用 heard，别的用 stir）。
 * 录音听写：麦克风开着，隔不到一秒叫一次 stir()；说话变文字的，每次有字出来叫一次。
 * 不会重，不用自己判断：做题的页正在算，后台的对话还响着，这一截只算做题；切走了、停手三十秒以上了，才算听。
 * 不要自己叫 addTime：绕过去就会数两遍。
 */
import { useEffect } from 'react';
import { enter } from './spend';

export { heard, stir } from './spend';
export { summary, type Spent, type Summary } from './sum';

/** 这一页算做题，还是算开口。中途能换；null 这会儿不算（还在选题目、只是列表） */
export function useSpend(what: 'quiz' | 'say' | null): void { useEffect(() => (what ? enter(what) : undefined), [what]); }
