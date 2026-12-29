// 【系统：单词】点了对话里的一个词，它在不在 2000 里。先读 docs/系统.md。
import type { Vocab, Word } from './data';
import { hira } from './look';
import { senses } from './near';

/** 对话里点到的词，照词典给：id 是原形，read、zh 是词典里的（可以不写） */
export interface Tapped { id: string; read?: string; zh?: string }
const maps = new WeakMap<Vocab, Map<string, Word[]>>();
/** お茶、茶 是一回事 */
const bare = (kana: string) => kana.replace(/^[おご](?=..)/, '');
const byKana = (all: Vocab) => { let m = maps.get(all); if (!m) { m = new Map(); for (const w of Object.values(all.words)) { const k = bare(w.kana); m.set(k, [...(m.get(k) ?? []), w]); } maps.set(all, m); } return m; };

/**
 * 编号一样、读音也对得上，就是它。写法不一样的（いく／行く、付ける／つける、朝ごはん／朝ご飯、お店／店），
 * 读音一样，中文还得有一个意思一样，才认：同音的多，认错了就会把没学过的说成「已掌握」。
 */
export function find(all: Vocab, t: Tapped): Word | undefined {
  const reads = t.read?.split(/[・／/]/).map(hira), hit = Object.hasOwn(all.words, t.id) ? all.words[t.id] : undefined;
  if (hit && (!reads || reads.includes(hit.kana))) return hit;
  if (!reads || !t.zh) return undefined;
  const mine = senses(t.zh); return reads.flatMap((k) => byKana(all).get(bare(k)) ?? []).find((w) => senses(w.zh).some((s) => mine.includes(s)));
}
