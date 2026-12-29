// 【系统：答题】
/** 出声。有录音放录音，没有的、读不到的让手机念，都不行就说放不出来。全 App 一个声音，走 src/audio */
import { useEffect, useRef, useState } from 'react';
import { BLOCKED, canSay, hush, rateNow, say, stopOthers, useCanSay, whyFailed } from '../audio';
import { common } from '../copy';
import { spoken, useEar } from '../steps/ear';
import type { Saying } from './types';

type Said = Pick<Saying, 'ja' | 'kana' | 'recording'>;
/** done 放完了；cut 被打断；blocked 浏览器没让自己放，等他点；failed 放不出来 */
export type Heard = 'done' | 'cut' | 'blocked' | 'failed';
export interface Sound {
  /** 放得了：有录音，或者手机念得出日语。null 是还在问手机 */
  can(p: Said): boolean | null;
  /** 没有录音，是手机在念 */
  phone(p: Said): boolean;
  on(key: string): boolean;
  play(key: string, p: Said, slow?: boolean): Promise<Heard>;
  stop(): void;
}
export function useSound(): Sound {
  const ear = useEar(), now = useCanSay(), [asked, setAsked] = useState(now), phone = now || (asked ? false : null);
  // 有的手机过一会儿才把声音列出来，等它一下
  useEffect(() => { let on = true; void canSay().then(() => { if (on) setAsked(true); }); return () => { on = false; }; }, []);
  // 离开就停。底下小播放条在放的对话不归这里管
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; hush(); stopOthers(); }; }, []);
  return {
    can: (p) => !!p.recording || phone, phone: (p) => !p.recording && !!phone, on: ear.on,
    play: async (key, p, slow) => {
      if (!p.recording && !phone) return 'failed';
      if (await ear.play(key, p, { slow, quiet: true })) return 'done';
      const why = p.recording ? whyFailed() : null;
      // 来电话、切出去断的，不算放不出来
      if (!why || why === common.sound.cut || !alive.current) return 'cut';
      if (why === BLOCKED) return 'blocked';
      return phone ? ((await say(spoken(p), key, 0.9 * rateNow())) ? 'done' : 'cut') : 'failed';
    },
    stop: ear.stop,
  };
}
