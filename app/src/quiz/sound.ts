// 【系统：答题】
/** 出声：答题里头，和单词、句子、复习几页共用。有录音放录音，没有的、读不到的让手机念，都不行就说放不出来。全 App 一个声音，走 src/audio */
import { useEffect, useRef, useState } from 'react';
import { toast } from '../ui';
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
  /** 放一句。他自己点的：没放出来（blocked、failed）弹一句说为什么。auto：页面自己放的，不弹 */
  play(key: string, p: Said, o?: { slow?: boolean; auto?: boolean }): Promise<Heard>;
  /** 一句接一句，都算自己放的，中间停一口气；被打断了、点了别的，就不往下放 */
  run(xs: [key: string, p: Said][]): Promise<void>;
  stop(): void;
}
/** 两句中间停一口气（毫秒） */
const GAP = 450;
export function useSound(): Sound {
  const ear = useEar(), now = useCanSay(), [asked, setAsked] = useState(now), phone = now || (asked ? false : null);
  // 有的手机过一会儿才把声音列出来，等它一下
  useEffect(() => { let on = true; void canSay().then(() => { if (on) setAsked(true); }); return () => { on = false; }; }, []);
  // 离开就停。底下小播放条在放的对话不归这里管
  const alive = useRef(true), turn = useRef(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; turn.current++; hush(); stopOthers(); }; }, []);
  const one = async (key: string, p: Said, slow?: boolean): Promise<Heard> => {
    if (!p.recording && !phone) return 'failed';
    if (await ear.play(key, p, { slow, quiet: true })) return 'done';
    const why = p.recording ? whyFailed() : null;
    // 来电话、切出去断的，不算放不出来
    if (!why || why === common.sound.cut || !alive.current) return 'cut';
    if (why === BLOCKED) return 'blocked';
    return phone ? ((await say(spoken(p), key, 0.9 * rateNow())) ? 'done' : 'cut') : 'failed';
  };
  return {
    can: (p) => !!p.recording || phone, phone: (p) => !p.recording && !!phone, on: ear.on,
    play: async (key, p, { slow, auto } = {}) => {
      turn.current++; const x = await one(key, p, slow);
      if (!auto && alive.current && (x === 'blocked' || x === 'failed')) toast(p.recording ? common.sound[x] : common.sound.none);
      return x;
    },
    run: async (xs) => {
      const me = ++turn.current;
      for (const [i, [key, p]] of xs.entries()) { if (i) await new Promise((ok) => { setTimeout(ok, GAP); }); if (turn.current !== me || !alive.current || await one(key, p) !== 'done') return; }
    },
    stop: () => { turn.current++; ear.stop(); },
  };
}
