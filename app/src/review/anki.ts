/** 导出到 Anki：收藏的词、说法、句子，存成 Anki 直接能导入的一个文件。设置页叫 saveAnki() */
import { review } from '../copy';
import { plain } from '../pages/ca-sound';
import { saveAs } from '../pages/save-as';
import { getLearn } from '../store';
import type { Note } from '../types';
import { readingOf } from '../ui/text';
import { placeAt, signOf } from '../world/names';
import { zhOnly } from './cards';

const words = review.anki;
/** 这一条本身就是 AI 写的。从对话里收藏的、只是后来存过文桑回答的，不算：日文和中文都是原来的 */
export const byAi = (n: Pick<Note, 'ai' | 'own' | 'from'>) => !!n.ai && (!!n.own || !n.from.recording);
/** 在哪个地方收藏的。自己加的看归到了哪儿 */
export const signFor = (n: Pick<Note, 'own' | 'place' | 'from'>): string => (n.own ? n.place === undefined ? '' : signOf(n.place) : placeAt(n.from.clip)) || review.mine;
/** 读音。写法里已经有了的（全是假名、「5分（ごふん）」）不用再写一遍 */
export const readOf = (n: Pick<Note, 'ja' | 'read' | 'ruby'>): string | undefined => { const r = n.read ?? (n.ruby && readingOf(n.ruby)); return r && !plain(n.ja).includes(plain(r)) ? r : undefined; };

/** 一格。里面有逗号、引号、换行，或者是「#」开头（Anki 当成注释，整行不要），就用引号包起来，里面的引号写两个 */
const cell = (s: string) => (/[",\n\r]|^#|^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
/** 写成网页的写法，换行才留得住 */
const html = (s: string) => s.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replace(/\r?\n/g, '<br>');
/** Anki 的标签中间不能有空格 */
const tag = (s: string) => html(s).replace(/\s+/g, '_');
/** 能导出的几条。只写了中文、日文还没补的不要：日文那一格里放着的是中文。一条都没有的，设置页的那一行不用出 */
export const forAnki = (book: Note[]): Note[] => book.filter((n) => !zhOnly(n.id));
/**
 * Anki 能读的 CSV。开头「#键:值」几行是 Anki 2.1.54 起的写法（docs.ankiweb.net/manual/importing/text-files）：「#」后面没有冒号的那行它不看，是写给人看的列名。
 * 第二列把反面要的都合在一起：Anki 自带的卡片只有正面、反面两格，照先后把前两列放进去，直接就能用；想分开放的，后面几列也有。
 * 不写「#columns:」：写了它就改按名字对，自带卡片的反面会是空的（用 anki 26.11 导过，确实这样）。
 * 开头的 BOM 是给 Excel 看的，没有的话日文是乱码。Anki 会跳过它
 */
export function csvOf(notes: Note[]): string {
  const c = words.columns, cols = [c.ja, c.back, c.read, c.zh, c.why, c.from, c.where, c.tags];
  const rows = forAnki(notes).map((n) => {
    const sign = signFor(n), read = readOf(n) ?? '', from = n.kind === 'line' ? '' : n.from.ja && `${n.from.ja}${n.from.zh ? `\n${n.from.zh}` : ''}`;
    const why = [n.why, n.mine, n.ai && review.byAi].filter(Boolean).join('\n'), back = [read, n.zh, why, from && words.from(from)].filter(Boolean).join('\n');
    return [n.ja, back, read, n.zh, why, from, n.where ?? sign].map(html).concat([sign, words.kinds[n.kind]].map(tag).join(' '));
  });
  const head = ['#separator:Comma', '#html:true', `#tags column:${cols.length}`, `#deck:${words.deck}`, `#${cols.map(cell).join(',')}`];
  return `\ufeff${[...head, ...rows.map((r) => r.map(cell).join(','))].join('\n')}\n`;
}
/** 存成文件，新收藏的在前。要在点击里直接叫。一条能导出的都没有的时候返回 false，什么都不存 */
export function saveAnki(): boolean {
  const { book } = getLearn(), d = new Date(), two = (n: number) => String(n).padStart(2, '0'); if (!forAnki(book).length) return false;
  saveAs(new Blob([csvOf(book)], { type: 'text/csv;charset=utf-8' }), words.file(d.getFullYear(), two(d.getMonth() + 1), two(d.getDate()))); return true;
}
