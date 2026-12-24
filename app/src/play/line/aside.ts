/** 从一段对话里点去听「各种问法」。原来听到哪由 deck.before 记着，播放页顶上有「回到……」 */
import { playMade } from '../open';

/** made：去听的那一张，「ask/1.1-Q1」 */
export const aside = (made: string) => playMade(made, 'ask');
