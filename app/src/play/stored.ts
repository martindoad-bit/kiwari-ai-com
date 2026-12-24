/**
 * 没网时，列表后面有哪一段放得出来：下载过的，或者平时听过、录音还留着的。
 * 直接看缓存仓库里有哪些网址。整段录音的文件名就是段落编号，不用先把内容读出来，一千多段也很快。
 */
import type { Clip } from '../types';
import { isMade } from './list';

/** 仓库里有的网址。一会儿就过期：可能正在存 */
let seen: { at: number; urls: Set<string> } | null = null;
async function urls(): Promise<Set<string>> {
  if (seen && Date.now() - seen.at < 10_000) return seen.urls;
  const out = new Set<string>();
  if (typeof caches !== 'undefined') for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) out.add(new URL(r.url).pathname);
  seen = { at: Date.now(), urls: out }; return out;
}
/** 从第 at 段往后（到头了接着从头找，at 前面那一段就是放不出来的，不算），第一段放得出来的是第几段；没有返回 null。track：一口气放整段的，还是一句一句放的 */
export async function nextStored(ids: string[], at: number, track: boolean, load: (id: string) => Promise<Clip | null>): Promise<number | null> {
  const have = await urls().catch(() => new Set<string>()), names = new Set<string>(), units = new Set<string>();
  for (const u of have) { const a = /\/audio\/full\/.*\/([^/]+)\.mp3$/.exec(u); if (a) names.add(a[1]); const c = /\/content\/([^/]+)\.json$/.exec(u); if (c) units.add(c[1]); }
  const file = (f: string) => have.has(new URL(`./audio/${f}`, document.baseURI).pathname);
  for (let k = 0; k < ids.length - 1; k++) {
    const i = (at + k) % ids.length, id = ids[i]; if (isMade(id)) continue;
    // 内容没留着的读不出来；有整段录音的怎么放都行（deck 里会从整段里一句一句地取），没有的看每一句
    if (!units.has(id.includes('.L') ? 'long' : id.split('-')[0]) || (track && !names.has(id))) continue;
    const c = await load(id).catch(() => null); if (!c) continue;
    if ((c.track && file(c.track.path)) || (!track && c.lines.every((l) => !l.recording || file(l.recording)))) return i;
  }
  return null;
}
