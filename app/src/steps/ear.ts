/** 放一句：有录音放录音，没有的手机念。放不出来说一声，被别的打断不算 */
import { useMemo } from 'react';
import { hush, playOne, rateNow, say, stopAll, useCanSay, usePlaying, useSaying, whyFailed } from '../audio';
import { slowly } from '../audio/timing';
import { common } from '../copy';
import type { Phrase } from '../types';
import { toast } from '../ui';

type Said = Pick<Phrase, 'ja' | 'kana' | 'recording'>;
/**
 * 手机照哪一种写法念。整句照原文：全写成假名，手机认不出哪个「は」「へ」是助词，会念成 ha、he，词也断不开。
 * 短短一个词才念假名，免得汉字念错（方＝かた／ほう，入れる＝いれる／はいれる）；原文里带着 は、へ、を、が 的，当一句话念。
 * 传进来的 kana 是给人看的整句读音，别直接拿去念。
 */
export const spoken = ({ ja, kana }: { ja: string; kana?: string }): string => (kana && ja.length <= 6 && !/[。、？！…?!\sはへをが]/.test(ja) ? kana : ja);
/** 这条录音存在手机里了没有。不走网 */
const inPhone = async (recording: string): Promise<boolean> => typeof caches !== 'undefined' && !!(await caches.match(new URL(`./audio/${recording}`, document.baseURI).href).catch(() => undefined));
/**
 * 放不出来，跟他说哪一句。why 是播放说的（whyFailed）。没网又没存着的，叫他「看看网络」「再点一次」都不对，说清没网。
 * 有的手机没网时也报「没让放」，看着像再点一次就行：手机里存着这条的，才真是再点就有。来电话断了的照说
 */
export async function tellWhy(why: string, recording: string): Promise<string> {
  if (navigator.onLine || why === common.sound.cut || (why === common.sound.blocked && await inPhone(recording))) return why;
  return common.sound.off;
}
export interface Ear {
  /** 放得了：有录音，或者手机念得出日语 */
  can(p: Said): boolean;
  on(key: string): boolean;
  /** 放完了 true；被打断、放不出来 false。plain：不管他拨的速度，照平常的放；slow：慢放一遍；quiet：放不出来不说话（自己放的那一下，浏览器不让放不算坏） */
  play(key: string, p: Said, o?: { plain?: boolean; slow?: boolean; quiet?: boolean }): Promise<boolean>;
  stop(): void;
}
export function useEar(): Ear {
  const playing = usePlaying(), saying = useSaying(), canSay = useCanSay();
  return useMemo(() => ({
    can: (p) => !!p.recording || canSay,
    on: (key) => playing === key || saying === key,
    play: async (key, p, { plain, slow, quiet } = {}) => {
      const now = plain ? 1 : rateNow(), rate = slow ? slowly(now) : now;
      if (!p.recording) return canSay ? say(spoken(p), key, 0.9 * rate) : false;
      hush(); const ok = await playOne(p.recording, { key, rate }), why = ok || quiet ? null : whyFailed();
      if (why) toast(await tellWhy(why, p.recording));
      return ok;
    },
    stop: () => { hush(); stopAll(); },
  }), [playing, saying, canSay]);
}
