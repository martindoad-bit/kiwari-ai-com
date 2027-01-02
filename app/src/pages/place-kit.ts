/** 地方、一件事两页的几条规则。纯函数，测试在 place-kit.test.ts */
import { SCENES, UNITS, unitOf } from '../content';
import type { place } from '../copy';
import { headOf } from '../engine';
import { gradeOf, type Step } from '../grade';
import { stepOf } from '../play/level';
import { allOf, firstOf, stayOf, stepClips, stepIn, stepsFor } from '../play/list';
import { unitState } from '../review';
import type { ClipHead, Learn, Phrase, UnitHead } from '../types';

/** 一个地方的那几格 */
export const tilesOf = (scene: number): string[] => SCENES.find((s) => s.no === scene)?.units ?? [];
/** 一排几格：四件的排成两排两格，三件的一排放大，别的一排三格 */
export const shapeOf = (n: number): '' | 'two' | 'few' => (n === 4 || n === 2 ? 'two' : n < 4 ? 'few' : '');

/* ---------- 寺子屋（/scene/0）分组 ---------- */
type Group = keyof typeof place.groups;
/** 变形那一组的两条，在最上面（裁决 147）：不是「一件事」，点了去变形自己的页。开关 FLAGS.forms 关了，整组不出 */
export const FORMS = [{ of: 'verb', icon: 'wen-note' }, { of: 'adj', icon: 'wen-point' }] as const;
export const formsPath = (of: (typeof FORMS)[number]['of']) => `/forms/${of}`;
/** 下面三组，照页面上的先后。哪件在哪一组，全 App 只写在这里；组名在 copy/place.ts 的 groups。0.x 添了一件，要在这里放进一组（有测试） */
const TEMPLE: { id: Group; units: string[] }[] = [
  { id: 'number', units: ['0.3', '0.4', '0.5', '0.6'] },
  { id: 'ear', units: ['0.7', '0.10', '0.11', '0.12', '0.8', '0.9'] },
  { id: 'ask', units: ['0.1', '0.2'] },
];
/** 这个地方那几格怎么分组。只有寺子屋分，别的地方是 null，一整片 */
export const groupsOf = (scene: number) => (scene === 0 ? TEMPLE : null);

/** 有没有「你要怎么说」。店员一直在问的（结账、买单），那一页列的是每一问怎么答，也有。没人问话、你也不用开口的（广播、机器、题）没有 */
const NO_SAY = new Set('1.3 1.9 4.4 4.5 4.6 8.5 0.3 0.4 0.5 0.6 0.7 0.8 0.9 0.10 0.11 0.12'.split(' '));
export const hasSay = (unit: string): boolean => !!UNITS[unit] && !NO_SAY.has(unit);
/** 「放不出来」那句话跟在哪一句下面：放不了的头一句，一眼就看见；一页只说一次。都放得了，没有 */
export const muteAt = (xs: { id: string; p: Phrase }[], can: (p: Phrase) => boolean): string | undefined => xs.find((x) => !can(x.p))?.id;
/** 只有题，没有对话：价格、片假名 */
export const onlyQuiz = (h: UnitHead): boolean => !h.clips.length;
/** 广播和机器，没有人问话 */
export const nobody = (h: UnitHead): boolean => h.type === '只听';

/** 对话照难度分开，由易到难，没有的那一档不列。每一档里的先后，跟放的时候是同一张单子 */
export const pilesOf = (unit: string): { step: Step; xs: ClipHead[] }[] => stepsFor(unit).map((step) => ({ step, xs: stepClips(unit, step).flatMap((id) => headOf(id) ?? []) }));

/** 比他拨的高这么多档，点进去就是吓一跳 */
const FAR = 2;
/**
 * 点进去会放几档，要是比他拨的高两档以上；没高这么多的是 null，不用提醒。k 是一件事（'5.1'），或者一个地方随便听听（'s5'）。
 * 放的比拨的难，只会是因为它最容易的一段都比拨的难（list.ts：先往容易的退），所以这个数就是它最低的那一档
 */
export function farOf(k: string, step: Step): Step | null { const at = stepIn(k, step); return at !== null && at - step >= FAR ? at : null; }

/** 没网的时候，这件事有没有放得出来的：下载过，或者听过（听过的录音浏览器自己留着） */
export const playable = (unit: string, have: ReadonlySet<string>, learn: Pick<Learn, 'clips'>): boolean => allOf(unit).some((id) => have.has(id) || learn.clips[id]?.heard);

/** 做题的地址：of 是哪一种，* 是混着来 */
export const quizPath = (unit: string, of = '*') => `/unit/${unit}/bank?of=${encodeURIComponent(of)}`;

/** 听过：这件事里听完过一段。格子角上那个小勾看的就是它 */
export const heardIn = (learn: Pick<Learn, 'clips'>, unit: string): boolean => allOf(unit).some((id) => learn.clips[id]?.heard);
/** 碰过：听过；只有题的，答过一道。它没有「听过」，不打勾，可也不能老当成没开始 */
const begun = (learn: Learn, unit: string): boolean => heardIn(learn, unit) || (onlyQuiz(UNITS[unit]) && Object.keys(learn.bank).some((k) => unitOf(k) === unit));

/** 先学哪件。way 键上写什么；clip 点了会放哪一段，step 那一段几档，far 比他拨的高两档以上（挂牌）：只有题的，这三样都没有 */
export interface Begin { unit: string; way: 'resume' | 'start' | 'drill'; clip?: string; step?: Step; far?: true }
/**
 * 先学哪件（docs/裁决.md 112、134）。地方页画下面那一条、首页的大卡都从这里挑，别处不另外算。
 * units：从哪几件里挑，全 App 随便哪几件都行，先后就是推的先后；have：没网的时候，存着的几段，有网不写。拨在几档自己从 learn 里拿。
 * 停在半路的，最近的那件 → 没听过的里头，够得着的头一件（最低一档不超过他拨的加一；只有题的不分档，算够得着）→ 没听过的头一件 → 没掌握的头一件。都掌握了、没网一件都放不出，null。
 * 停没停、从哪段起，看的是拨着的那一档（没有的，看退到的那一档），跟点下去真放的（play/open 的 playUnit）是同一段。没网只挑点下去真放得出的：存着的，或者听过的
 */
export function beginOf(learn: Learn, units: readonly string[], have: ReadonlySet<string> | null = null): Begin | null {
  const done = (u: string) => unitState(learn, u).done, step = stepOf(learn.prefs), left = units.filter((u) => !done(u)); if (!left.length) return null;
  const can = (clip: string) => !have || have.has(clip) || !!learn.clips[clip]?.heard, quiz = (u: string) => onlyQuiz(UNITS[u]);
  const play = (unit: string, way: 'resume' | 'start', clip: string): Begin => ({ unit, way, clip, step: gradeOf(clip), ...(farOf(unit, step) ? { far: true } : {}) });
  // 停在半路的，掌握了的也算
  const stays = new Map(units.flatMap((u) => { const s = quiz(u) ? undefined : stayOf(learn, u, step); return s ? [[u, s] as const] : []; }));
  const [late] = [...stays].filter(([, s]) => can(s.clip)).sort((a, b) => b[1].at - a[1].at); if (late) return play(late[0], 'resume', late[1].clip);
  // 一件一件看，看到头一件放得出来的就停：全 App 的件数一起算不慢。停着、可是放不出来的（没网），不从别的段起
  const first = (us: string[]): Begin | null => { for (const u of us) { if (quiz(u)) { if (have) continue; return { unit: u, way: 'drill' }; } const clip = stays.has(u) ? undefined : firstOf(learn, stepClips(u, step)); if (clip && can(clip)) return play(u, 'start', clip); } return null; };
  const fresh = left.filter((u) => !begun(learn, u)); return first(fresh.filter((u) => !farOf(u, step))) ?? first(fresh) ?? first(left);
}
