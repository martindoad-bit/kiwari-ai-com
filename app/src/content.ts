// 【系统：台词的名册】别的系统靠这里的编号找东西，编号不改。先读 docs/系统.md。
import { signs } from './copy/place';
import catalog from './data/catalog.json';
import places from './data/places.json';
import type { Clip, LongHead, Say, SceneHead, Unit, UnitHead, Word } from './types';
import { V } from './version';

const data = catalog as unknown as { scenes: SceneHead[]; units: Record<string, UnitHead>; longs?: LongHead[] };
/**
 * 一件事摆在他人站着的那个地方，只摆一处。内容里有几件分在别的大场景：银行的在窗口办手续里，点酒加菜在吃饭里。写进 data/places.json 的搬过去，原来那处不再摆。
 * 银行（16）、药店（17）、邮局（18）是内容里没有的地方，自己开门，跟在它原来那处后面
 */
const moved = new Map(Object.entries(places).flatMap(([no, us]) => us.filter((u) => data.units[u]).map((u) => [u, Number(no)] as const)));
const into = (no: number) => [...moved].filter(([, x]) => x === no).map(([u]) => u), had = (no: number) => data.scenes.some((s) => s.no === no);
/** 有哪些地方、各有哪几件事。搬来的排在前面 */
export const SCENES: SceneHead[] = data.scenes.flatMap((s) => [{ ...s, units: [...into(s.no), ...s.units.filter((u) => !moved.has(u))] },
  ...[...new Set(s.units.flatMap((u) => moved.get(u) ?? []))].filter((no) => !had(no)).map((no) => ({ ...s, no, name: signs[no], units: into(no) }))]).filter((s) => s.units.length);
/** 不带原型：地址里写的 constructor 这些，查出来是没有，不会当成一处 */
export const UNITS: Record<string, UnitHead> = Object.assign(Object.create(null) as Record<string, UnitHead>, data.units, Object.fromEntries([...moved].map(([u, scene]) => [u, { ...data.units[u], scene }])));
/** 长对话的目录。串着几件事，算头一件的那个地方 */
export const LONGS: LongHead[] = (data.longs ?? []).map((l) => ({ ...l, scene: moved.get(l.units.find((u) => data.units[u]?.scene === l.scene) ?? '') ?? l.scene }));
export const SHELVES = ['每天用', '住在日本', '上班', '基本功'] as const;
/** 目录里的先后顺序 */
export const UNIT_ORDER = SCENES.flatMap((s) => s.units);

/** 只认短编号：1.1-01 → 1.1。长对话（1.L1）原样还给你，它没有自己的小节文件：读一段用 getClip，算哪件事看 LONGS 的 units */
export const unitOf = (clipOrAskId: string) => clipOrAskId.split('-')[0];
/** 内容里分在哪个大场景：借错选项、搜索认字用它。界面上摆在哪，看 UNITS[…].scene */
export const sceneOf = (unitId: string) => data.scenes.find((s) => s.units.includes(unitId));
/** 一个地方在旧版本里是哪一处：它们只认得内容里原来的号 */
export const wasAt = (scene: number): number => (had(scene) ? scene : sceneOf(into(scene)[0])?.no ?? scene);
/** 哪几件从哪儿搬到了哪儿 */
export const MOVES: { from: number; to: number; units: string[] }[] = Object.keys(places).map(Number).flatMap((to) => { const us = into(to); return [...new Set(us.map((u) => sceneOf(u)!.no))].map((from) => ({ from, to, units: us.filter((u) => sceneOf(u)!.no === from) })); });
/** 只有一件事的地方（药店、邮局）：不用先进那一页，点了直接是那件事 */
export const soloIn = (scene: number): string | undefined => { const us = SCENES.find((s) => s.no === scene)?.units; return us?.length === 1 ? us[0] : undefined; };

/** 内容文件的版本。数写在 ./version（归检查和发布，只升不降），这里不改它，照样从这儿往外给：取内容的网址、「存到手机」都用它 */
export { V };
const cache = new Map<string, Promise<Unit>>();
/** 读一个小节的完整内容。失败时不缓存，可以重试。 */
export function getUnit(id: string): Promise<Unit> {
  let p = cache.get(id);
  if (!p) {
    p = fetch(`./content/${id}.json?v=${V}`).then((r) => {
      if (!r.ok) throw new Error(`content ${id} ${r.status}`);
      return r.json() as Promise<Unit>;
    });
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

/** 读一次就留着，失败了可以重试 */
function once<T>(name: string): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => {
    p ??= fetch(`./content/${name}.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(`${name} ${r.status}`); return r.json() as Promise<T>; });
    p.catch(() => { p = null; });
    return p;
  };
}
const getLongs = once<Clip[]>('long');
/** 一段对话，长的短的都行。没有这一段返回 null */
export async function getClip(id: string): Promise<Clip | null> {
  if (/\.L\d+$/.test(id)) return (await getLongs()).find((c) => c.id === id) ?? null;
  const u = unitOf(id); if (!UNITS[u]) return null;
  return (await getUnit(u)).clips.find((c) => c.id === id) ?? null;
}
/** 词典：词 → 读音、意思、用法 */
export const getWords = once<Record<string, Word>>('words');
/** 说法表：说法号 → 写法、意思、用法 */
export const getSays = once<Record<string, Say>>('grammar');
/** 每件事：问的是什么、有几种问法、在哪几句里问过（「1.1-01/0」） */
export interface AskHead { id: string; unit: string; intent: string; n: number; lv: number; in: string[] }
export const getAsks = once<AskHead[]>('asks');
/** 词、说法出现在哪些句子里：键「w:書く」「g:teoku」→ ["5.3-01/2", …] */
export const getRefs = once<Record<string, string[]>>('index');
let clipKeys: Promise<Map<string, Set<string>>> | null = null;
/** 出现得比这还多的不算「又碰到」：「すみません」「けど」段段都有，提醒了等于没提醒 */
const COMMON = 20;
/** 反过来：一段对话里有哪些词和说法。短的接起来的长对话，合着算；整段新写的（parts 是空的）词表里有它自己，不动 */
export function getHas(): Promise<(clip: string) => ReadonlySet<string>> {
  clipKeys ??= getRefs().then((refs) => { const m = new Map<string, Set<string>>(); for (const [k, xs] of Object.entries(refs)) if (new Set(xs.map((x) => x.split('/')[0])).size <= COMMON) for (const x of xs) { const c = x.split('/')[0]; let s = m.get(c); if (!s) m.set(c, s = new Set()); s.add(k); } for (const l of LONGS) if (l.parts?.length) m.set(l.id, new Set(l.parts.flatMap((p) => [...m.get(p) ?? []]))); return m; });
  clipKeys.catch(() => { clipKeys = null; });
  const none = new Set<string>();
  return clipKeys.then((m) => (c) => m.get(c) ?? none);
}

/**
 * [在哪里, 第几句（从 0 起）, 日文, 中文, 标了读音、带换行点的日文（没有汉字的就是假名）]。
 * 在哪里：「1.1-01」对话；「1.1-Q1」常用说法里的问法，「1.1-Q1/r」可以这样答，「1.1-say」你要说的；「1.1-T1」自测的听力句。
 * 后面几种可能没有（旧的 search.json 只有对话）。
 */
export type SearchRow = [string, number, string, string, string];
let rows: Promise<SearchRow[]> | null = null;
export function getSearchRows(): Promise<SearchRow[]> {
  rows ??= fetch(`./content/search.json?v=${V}`).then((r) => {
    if (!r.ok) throw new Error('search');
    return r.json() as Promise<SearchRow[]>;
  });
  rows.catch(() => { rows = null; });
  return rows;
}
