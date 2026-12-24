/** 说话多快：慢、原速、快。全 App 一个设置，拨了就记住。规矩见 docs/产品设计.md 第 5 节，几倍写在 timing.ts */
import { getLearn, setPrefs } from '../store';
import type { Clip, Pace } from '../types';
import { rateOf, SPEED } from './timing';

/** 按一下换到哪一档：原速 → 慢 → 快 → 原速。来按的人多半是嫌快 */
export const PACES: Pace[] = ['normal', 'slow', 'fast'];
/** 照现在的速度，这一句该放几倍。对话里的带上 clip 和是不是你说的；一种问法、一个示范，什么都不用带。playOne、say 不写 rate 就是它 */
export const rateNow = (clip?: Pick<Clip, 'pace'> | null, isMe = false): number => rateOf(clip, isMe, getLearn().prefs.pace);
/** speed 是旧版读的，跟着一起改 */
export const setPace = (pace: Pace) => setPrefs({ pace, speed: SPEED[pace] });
export const turnPace = () => setPace(PACES[(PACES.indexOf(getLearn().prefs.pace) + 1) % PACES.length]);
