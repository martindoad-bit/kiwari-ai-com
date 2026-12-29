/** 记录里的一句（「1.1-01/3」）→ 它的字和录音 */
import { getClip, getUnit, UNITS, unitOf } from '../content';
import { headOf } from '../engine';
import type { Clip, Line, Phrase } from '../types';
import { spotOf } from './cards';

/** 一句能放的 */
export type Voice = Pick<Line, 'ja' | 'zh' | 'kana' | 'ruby' | 'recording' | 'w' | 'g'>;
/** 卡上面放哪张画要看的几样。只剩画的 pics.ts 在用，那个文件删了，这个跟着删 */
export interface Shown { same: boolean; clip: Clip | null; ask?: string; unit: string | null }

const voice = (p: Phrase | Line | Voice): Voice => ({ ja: p.ja, zh: p.zh, kana: p.kana, ...(p.ruby ? { ruby: p.ruby } : {}), recording: p.recording ?? '', ...('w' in p && p.w ? { w: p.w } : {}), ...('g' in p && p.g ? { g: p.g } : {}) });

/** 这一句的字和录音：「1.1-01/3」「1.1-Q1/2」「1.1-Q1/r/100」「1.7-say/3」「1.1-T3/0」。复习本、「会了的」照记录里的那句写。me 是他说的 */
export async function voiceAt(at: string): Promise<{ p: Voice; me: boolean } | null> {
  const { clip, line } = spotOf(`m:${at}`); if (headOf(clip)) { const l = (await getClip(clip))?.lines[line]; return l ? { p: voice(l), me: l.isMe } : null; }
  const id = unitOf(clip); if (!UNITS[id]) return null; const u = await getUnit(id), ask = u.asks.find((a) => clip === a.id || clip === `${a.id}/r`), mine = /(-say|\/r)$/.test(clip), t = u.tests.find((y) => y.id === clip), b = u.bank.find((y) => y.id === clip);
  const p: Phrase | Voice | null | undefined = t?.listen ?? (b ? { ja: b.audio, zh: b.zh, kana: b.kana ?? b.read, ruby: b.ruby, recording: b.recording } : clip.endsWith('-say') ? u.say[line] : mine ? (line >= 100 ? ask?.variants[line - 100]?.reply : ask?.replies[line]) : ask?.variants[line]);
  return p ? { p: voice(p), me: mine } : null;
}
