/** 大按钮现在是什么、要不要说一声。纯函数，测试在 now.test.ts */
import { play } from '../copy';
import type { DeckView } from './deck';
import { isMade } from './list';

/** 大按钮点下去会怎样 */
export type Main = 'load' | 'pause' | 'play' | 'said' | 'again' | 'retry';
export interface Now {
  main: Main;
  /** 留空跟读的倒数，几秒。0 不画 */
  ring: number;
  /** 只有放不出来的时候才说一句 */
  note: string;
}
/** 停在一段的结尾（留着那几秒、又点开一句在放的，都算）：底下换成再来一遍、换你说、下一段 */
export const atEnd = (v: Pick<DeckView, 'ended' | 'solo' | 'clip'>) => !!v.clip && !isMade(v.clip.id) && (v.ended || !!v.solo?.end);
/** more：放完了，后面还有没有 */
export function nowOf(v: Pick<DeckView, 'clip' | 'bad' | 'phase' | 'waiting' | 'hush' | 'playing' | 'loading' | 'ended' | 'error' | 'offline' | 'weak' | 'before'>, more: boolean): Now {
  const t = play.now, is = (main: Main, note = '', ring = 0): Now => ({ main, note, ring });
  if (v.offline) return is('pause', v.weak ? t.slow : t.offline);
  if (!v.clip) return is(v.bad === 'failed' ? 'retry' : v.playing ? 'load' : 'play');
  if (v.waiting) return is(v.phase === 'turn' ? 'said' : 'play');
  if (v.playing) return is(v.loading ? 'load' : 'pause', '', v.phase === 'echo' ? v.hush : 0);
  if (v.error) return is('retry', t.failed);
  return is(v.ended && (!more || v.before) ? 'again' : 'play');
}
