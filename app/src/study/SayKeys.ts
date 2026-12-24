/** 「讲一遍」和记进手帐用的几条规则。纯函数 */
import type { Clip } from '../types';
import type { Spot } from '../ui/Tap';

/** 应声、寒暄、指代、到处都有的动词：写出来也帮不上忙 */
const LIGHT = new Set(('はい|はーい|いえ|いえいえ|いいえ|ええ|うん|あの|ああ|じゃ|じゃあ|では|でも|けど|なので|だから|それで|それでは|あと|また|まだ|もう|すぐ|ちょっと|少し|少々|結構|とても|すごく|本当|もちろん|ぜひ|いい|よい|よろしい|大丈夫|ない|ある|いる|する|なる|できる|いたす|くださる|もらう|もらえる|いただく|いただける|あげる|くれる|やる|言う|思う|願う|わかる|分かる|ござる|申す|おる|まいる|参る|来る|行く|見る|出る|入る|持つ|出す|取る|入れる|お願い|何|誰|どう|どちら|どこ|いつ|どの|どれ|どんな|いくつ|いくら|いかが|これ|それ|あれ|この|その|あの|ここ|そこ|あそこ|こちら|そちら|あちら|そう|こう|私|僕|俺|皆さん|みんな|お客様|さん|方|人|ほう|とき|時|こと|もの|ところ|うち|前|後|次|先|中|上|下|今|今日|明日|昨日|本日|分|日|円|件|ワン|王|ワンさん|ブリッジテック').split('|'));
/** 整句的寒暄 */
const POLITE = /(ます|です|ました|でした|ください|ません|ございます|ませ|ありがとう|すみません|もしもし|こんにちは|こんばんは|おはよう|さようなら|お疲れ|失礼|お願い)$/;
/** 只剩语气的说法：看着它想不起是哪件事 */
const BARE = /^(ですか|ですね|ですよね|ですけど|んですけど|てって|とか|は|を|に|が|で|と|も|の|から|けど)?$/;
/** 有汉字、片假名、字母的，多半是说事情的词 */
const SOLID = /[\u4e00-\u9fff々ァ-ヶA-Za-z]/;

export interface Key { line: number; spot: Spot; /** 写在按钮上的：词是原形，说法是编辑写的 */ ja: string }
/** 一个词在多少句里出现过。越少见的越能让人想起这段在说什么 */
export type Often = (id: string) => number;
const some = () => 1;
/**
 * 不看原文讲一遍时留在屏幕上的几个词：先要编辑挑好的（最多一半），再从台词里挑实词。
 * 自己那几句里的、这段里反复说的、别处少见的在前；长对话每换一个地方至少给一个。照对话的先后排。
 */
export function keysOf(clip: Pick<Clip, 'lines' | 'picks' | 'parts'>, often: Often = some, max = 8): Key[] {
  const strip = (s: string) => s.replace(/[〜、。…？]/g, ''), out: Key[] = [], has = (ja: string) => out.some((k) => strip(k.ja).includes(strip(ja)) || strip(ja).includes(strip(k.ja))), add = (k: Key) => { if (out.length < max && !has(k.ja)) out.push(k); };
  for (const p of (clip.picks ?? []).filter((x) => clip.lines[x.line] && !POLITE.test(x.base) && !BARE.test(strip(x.base)) && !LIGHT.has(strip(x.base))).slice(0, max / 2)) add({ line: p.line, ja: p.base, spot: { s: p.s, e: p.s + p.ja.length, ja: p.ja, ...(p.w ? { w: p.w } : {}), ...(p.g ? { g: p.g } : {}) } });

  const seen = new Map<string, { k: Key; n: number; me: boolean }>();
  clip.lines.forEach((l, line) => l.w?.forEach(([s, e, w]) => {
    if (LIGHT.has(w) || POLITE.test(w) || w.length < 2 && !SOLID.test(w)) return;
    const x = seen.get(w); if (x) { x.n++; x.me ||= l.isMe; } else seen.set(w, { k: { line, ja: w, spot: { s, e, ja: l.ja.slice(s, e), w } }, n: 1, me: l.isMe });
  }));
  const worth = ({ k, n, me }: { k: Key; n: number; me: boolean }) => (SOLID.test(k.ja) ? 3 : 0) + (me ? 2 : 0) + Math.min(2, n - 1) - Math.log2(Math.max(1, often(k.spot.w!))) / 2;
  const xs = [...seen.values()].sort((a, b) => worth(b) - worth(a) || a.k.line - b.k.line).map((x) => x.k);
  const froms = clip.parts?.map((p) => p.from) ?? [0], part = (line: number) => froms.filter((f) => f <= line).length;
  for (const [i] of froms.entries()) if (!out.some((k) => part(k.line) === i + 1)) { const k = xs.find((x) => part(x.line) === i + 1 && !has(x.ja)); if (k) add(k); }
  for (const k of xs) add(k);
  return out.sort((a, b) => a.line - b.line || a.spot.s - b.spot.s);
}

/** AI 给的说法跟哪一句最像：记到手帐里时，带着那一句。看汉字、片假名对得上多少，「ました」这种哪句都有的几乎不算 */
export function nearLine(clip: Pick<Clip, 'lines'>, ja: string): number {
  const pairs = (s: string) => { const t = s.replace(/[\s、。？！?!…〜ー]/g, ''); return new Set([...t].slice(0, -1).map((c, i) => c + t[i + 1])); }, a = pairs(ja);
  let best = Math.max(0, clip.lines.findIndex((l) => l.isMe)), most = 0.9;
  clip.lines.forEach((l, i) => { const n = [...pairs(l.ja)].reduce((sum, x) => sum + (a.has(x) ? (SOLID.test(x) ? 1 : 0.1) : 0), l.isMe ? 0.2 : 0); if (n > most) { most = n; best = i; } });
  return best;
}

/** 放到这一句时在哪：长对话换了地方就是那句过场，不然是开头的场合 */
export const sceneAt = (clip: Pick<Clip, 'scene' | 'seg' | 'parts'>, line: number): { scene: string; seg?: string } => {
  const gap = clip.parts?.filter((p) => p.gap && p.from <= line).at(-1)?.gap;
  return gap ? { scene: gap } : { scene: clip.scene, ...(clip.seg ? { seg: clip.seg } : {}) };
};
