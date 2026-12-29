/** 从别的页面开始放，去播放页。都要在点击里直接叫，不然 iPhone 不让出声 */
import { SCENES, UNITS } from '../content';
import { headOf, visit } from '../engine';
import { gradeOf, type Step } from '../grade';
import { go } from '../router';
import { getLearn, setPrefs, update } from '../store';
import { deck, nowId } from './deck';
import { stepOf } from './level';
import { firstOf, homeOf, queueOf, resumeAt, stayKey, stayOf, stepClips, type Source } from './list';
import { PLAIN } from './steps';

/**
 * 从一处的某一段放起。点名要哪一段的，从头；没点名的，从这一档停的地方接着，没停过就从头一段没听过的。正放着的就是它，不打断。
 * k 是哪件事、哪个地方（'1.1'、's1'）；mine 没点名时在哪几段里找
 */
function start(src: Exclude<Source, { by: 'made' }>, k: string, mine: string[], o: { clip?: string; line?: number; peek?: boolean }) {
  const ids = queueOf(src), at = stayOf(getLearn(), k, src.level), id = o.clip && ids.includes(o.clip) ? o.clip : at?.clip ?? firstOf(getLearn(), mine); if (!id) return;
  const v = deck.view, i = ids.indexOf(id), here = nowId(v) === id && !v.before && !v.ended && !v.bad && stayKey(v.src, v.ids, v.at) === stayKey(src, ids, i);
  // 还是那一处：回到听，从停的地方接着。停在「轮到你」的，一改就自己接着放了，不用再点
  if (here && o.line === undefined) { setPrefs({ way: PLAIN }); if (!deck.view.playing) deck.toggle(); } else deck.open(src, ids, i, { line: o.line ?? (!o.clip && at?.clip === id ? at.line : undefined), peek: o.peek && at?.clip !== id });
  go('/play');
}
/**
 * 放这件事，拨着的那一档（level.ts 的 stepOf）；没有那一档的，放退到的（list.ts）。没写 clip 就从那一档停的地方接着；没放过的，从那一档的头一段。放完接同一个地方的下一件，还是那一档。
 * clip：他从单子上点的那一段。开关只听他自己拨的：点了另一档的一段，放完这一段，接着放拨着的那一档。step：接着听的不在拨着的那一档里（list.ts 的 isStray），也不动开关
 */
export function playUnit(unit: string, o: { clip?: string; line?: number; step?: Step } = {}) {
  const h = UNITS[unit]; if (!h) return;
  const level = o.clip ? gradeOf(o.clip) : o.step ?? stepOf(getLearn().prefs); update((l) => visit(l, { scene: h.scene, unit }));
  start({ by: 'unit', unit, level }, unit, stepClips(unit, level), o);
}
/** 随便听听：一个地方里，一件事一段轮着来，也是拨着的那一档 */
export function playMix(scene: number, level: Step = stepOf(getLearn().prefs)) {
  if (!SCENES.some((s) => s.no === scene)) return;
  const src = { by: 'mix', scene, level } as const; update((l) => visit(l, { scene, unit: null }));
  start(src, `s${scene}`, queueOf(src), {});
}
/** 首页那张卡片：接着听、再听一遍、练一练，是哪一样、放哪一档都看 list.ts 的 resumeAt。一处都没有，什么都不做 */
export function resumeLast() {
  const x = resumeAt(getLearn(), deck.view.dial); if (!x) return;
  const { k, way, step } = x; if (way === 'drill') { go(`/drill/${k}`); return; }
  if (deck.view.before) deck.goBack({ play: false });
  if (k[0] === 's') playMix(Number(k.slice(1)), step); else playUnit(k, way === 'again' ? { clip: stepClips(k, step)[0] } : { step });
}
/**
 * 点开一段：搜索、听过的、复习里「去那段对话」。line 直接到第几句。只看这一段：不改那件事停在哪，也不动开关，这些地方看不见它是几档的；放完接着放拨着的那一档。
 * 已经在播放页上的（词卡里的例句），听完、点返回，都回到刚才那里
 */
export function playClip(id: string, line?: number) {
  const unit = homeOf(id), src = { by: 'unit', unit, level: gradeOf(id) } as const; if (!headOf(id)) return;
  if (location.hash.startsWith('#/play')) { deck.open(src, [id], 0, { line, aside: true }); return; }
  start(src, unit, [], { clip: id, line, peek: true });
}
/** 复习的「连着放」：一句放两遍，第一遍没字，第二遍出字。keys 是复习里的键（n:…、q:…、m:…），对话不放进来 */
export function playHands(keys: string[]) {
  const xs = keys.filter((k) => k[0] !== 'c'); if (!xs.length) return;
  deck.open({ by: 'made' }, [`hands/${xs.map(encodeURIComponent).join(',')}`], 0, { line: 0 }); go('/play');
}
