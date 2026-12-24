/** 放一句：有录音放录音，没有的手机念。放不出来说一声，被别的打断不算 */
import { useMemo } from 'react';
import { hush, playOne, rateNow, say, stopAll, useCanSay, usePlaying, useSaying, whyFailed } from '../audio';
import { slowly } from '../audio/timing';
import type { Phrase } from '../types';
import { toast } from '../ui';

type Said = Pick<Phrase, 'ja' | 'kana' | 'recording'>;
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
      if (!p.recording) return canSay ? say(p.kana || p.ja, key, 0.9 * rate) : false;
      hush(); const ok = await playOne(p.recording, { key, rate }), why = ok || quiet ? null : whyFailed();
      if (why) toast(why);
      return ok;
    },
    stop: () => { hush(); stopAll(); },
  }), [playing, saying, canSay]);
}
