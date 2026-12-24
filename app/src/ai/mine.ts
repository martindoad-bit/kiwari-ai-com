/** App 自己的句子里，意思相近、又是「你」这一方说的几句。先给这些：有录音，也查对过 */
import { getClip, getSearchRows, UNITS, unitOf, type SearchRow } from '../content';
import { nearIndex, varied, type Near } from './near';

let index: Promise<Near> | null = null;
/** 「1.1-say」你要说的，「1.1-Q1/r」可以这样答，「1.1-01」对话。别人问的、题里的不要 */
const maybe = ([id]: SearchRow) => /-say$|\/r$|-\d\d$/.test(id);
const getIndex = () => { index ??= getSearchRows().then((rows) => nearIndex(rows.filter(maybe))); index.catch(() => { index = null; }); return index; };
/** 最多几句。scene：在这个地方问的，这里的句子靠前。对话里的要读了内容才知道是不是「你」说的，读不到的跳过 */
export async function mineLike(zh: string, scene?: number, n = 3): Promise<SearchRow[]> {
  const near = await getIndex(), here = (r: SearchRow) => (scene !== undefined && UNITS[unitOf(r[0])]?.scene === scene ? 0.15 : 0);
  const hits = near.find(zh, 20).map((h) => ({ ...h, score: h.score + here(h.row) })).sort((a, b) => b.score - a.score).slice(0, 14);
  const ok = await Promise.all(hits.map(async ({ row }) => (/-\d\d$/.test(row[0]) ? (await getClip(row[0]).catch(() => null))?.lines[row[1]]?.isMe === true : true)));
  return varied(hits.filter((_, k) => ok[k]).map((h) => h.row), n);
}
