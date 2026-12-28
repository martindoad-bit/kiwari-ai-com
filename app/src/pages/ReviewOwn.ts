/** 自己加的一条存成什么样：外面没听懂的、想说没说出来的、不认识的词，各走各的路。纯函数，测试在 ReviewOwn.test.ts */
import { addNote, dropNote, editNote, inBook } from '../engine';
import { ownNote, type NewNote } from '../notes';
import { mute, noteKey } from '../review';
import { zhOnly } from '../review/cards';
import { guess, type Hit } from '../review/look';
import type { Learn, Note } from '../types';

/** 没听懂：先听 ／ 没说出来：看中文说 ／ 不认识：词和说法。跟本子里的小签（copy 的 review.tags）是同一套 */
export type Way = 'ear' | 'say' | 'word';
/** 编号是 o: 开头的，复习里拿来听；别的，让他说。这是 review/group.ts 的 howOf 和 show.ts 的 own 认的，这里只照着起名 */
const HEARD = 'o:', heard = (id: string) => id.startsWith(HEARD);
export const wayOf = (n: Pick<Note, 'id' | 'kind'>): Way => (n.kind !== 'line' ? 'word' : heard(n.id) ? 'ear' : 'say');
/** 他没说是哪种，先替他选：词典里有的、短的，当词；别的，当外面没听懂的一句。选错了他自己拨 */
export const guessWay = (ja: string, hit?: Pick<Hit, 'kind'>): Way => ((hit?.kind ?? guess(ja)) === 'line' ? 'ear' : 'word');

export interface Typed { ja: string; zh: string; way: Way; /** 查到的 */ hit?: Hit; /** 对话里一模一样的一句，带着录音 */ from?: Note['from']; /** 中文是文桑写的，他没改过 */ ai?: boolean }
/** 新加的一条 */
export function ownFrom({ ja, zh, way, hit, from, ai }: Typed, now: number): NewNote {
  const base = hit?.kind ?? guess(ja), kind = way !== 'word' ? 'line' : base === 'line' ? 'word' : base, n = ownNote(`${way === 'say' ? 's:' : HEARD}${now}`, { kind, ja, zh, ...(hit?.read ? { read: hit.read } : {}), ...(hit?.why ? { why: hit.why } : {}), ...(from?.ruby ? { ruby: from.ruby } : {}), ...(ai ? { ai: true } : {}) });
  // 录音用对话里的，中文是他写的那句：复习里、本子里写的是同一句
  return from ? { ...n, from: { ...from, zh: zh || from.zh } } : n;
}
/**
 * 只有中文的：想说这一句，还不知道日文，先存着。编号是 z: 开头的。存的格式一个字没改，借现成的两样：
 * 日文那一格不能空着（空着的，下次打开就被当成坏的扔了），先放着中文，看见 isBare 的都别当日文摆出来、念出来；卡片一放进来就是「不再复习」的，所以不来考。
 * 补上日文，就换成新的一条，从明天排（editOwn）
 */
const BARE = 'z:';
export const isBare = (n: Pick<Note, 'id'>) => zhOnly(n.id);
/** 存一条只有中文的。old：改了中文的、取消了又放回来的，还是原来那条 */
export function addBare(l: Learn, zh: string, now: number, old?: Note): Learn {
  const id = old?.id ?? `${BARE}${now}`, had = inBook(l, id) ? l : mute(addNote(l, ownNote(id, { kind: 'line', ja: zh, zh }), now), noteKey(id), now); return old ? editNote(had, id, { ja: zh, zh, at: old.at }) : had;
}
/** 这句中文有日文了（自己写上的，收藏了文桑说的一种）：只有中文的那条就不留了。id：正打开着的那条，中文改过了也算 */
export function tidy(l: Learn, zh: string, now: number, id?: string): Learn {
  return zh && l.book.some((n) => !isBare(n) && n.zh === zh) ? l.book.filter((n) => isBare(n) && (n.zh === zh || n.id === id)).reduce((m, n) => dropNote(m, n.id, now), l) : l;
}
/** 改一条。日文没动，查到过的读音、录音、说明都留着。听的改成说的（听懂了，想练着说）、说的改成听的：换一个编号，从明天重新排，备注跟着走。补上日文的，也是新的一条。返回现在是哪一条 */
export function editOwn(l: Learn, old: Note, t: Typed, now: number): { learn: Learn; id: string } {
  if (isBare(old)) { const n = ownFrom(t, now); return { learn: addNote(dropNote(l, old.id, now), n, now), id: n.id }; }
  const { id: fresh, own: _, ...made } = ownFrom(t, now), same = old.ja === t.ja, was = wayOf(old), kind = t.way === was && same ? old.kind : made.kind;
  const n = { kind, ja: t.ja, zh: t.zh, read: made.read, why: made.why, ruby: made.ruby, from: made.from, ...(same ? { read: old.read, why: old.why, ruby: old.ruby, from: { ...old.from, zh: old.from.recording ? t.zh || old.from.zh : old.from.zh } } : {}), ai: t.ai || (same && old.zh === t.zh && old.ai) || undefined };
  if (t.way === was || t.way === 'word' || heard(old.id) === (t.way === 'ear')) return { learn: editNote(l, old.id, n), id: old.id };
  return { learn: addNote(dropNote(l, old.id, now), { ...old, ...n, id: fresh }, now), id: fresh };
}
