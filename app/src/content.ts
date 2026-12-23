import catalog from './data/catalog.json';
import type { SceneHead, Unit, UnitHead } from './types';

const data = catalog as unknown as { scenes: SceneHead[]; units: Record<string, UnitHead> };
export const SCENES = data.scenes;
export const UNITS = data.units;
export const SHELVES = ['每天用', '住在日本', '上班', '基本功'] as const;
/** 目录里的先后顺序 */
export const UNIT_ORDER = SCENES.flatMap((s) => s.units);

export const unitOf = (clipOrAskId: string) => clipOrAskId.split('-')[0];
export const sceneOf = (unitId: string) => SCENES.find((s) => s.no === UNITS[unitId]?.scene);

/** 内容文件的版本，内容或格式变了就加一，免得用到旧缓存 */
const V = '14.4';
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
