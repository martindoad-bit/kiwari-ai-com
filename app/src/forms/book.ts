// 【系统：变形】把变形库理成「哪条规则管哪些词、哪些句子」。先读 docs/系统.md。
import type { Form, FormsData, Line, Of, Rule, Word } from './data';
import { canTap, ORDER } from './tails';

/** 一条规则，管着的词（rule.eg 里的）和句子。动词按词尾轮着排（む ぶ む ぶ …），一个词尾里照 eg 的先后：好记的、常用的在前 */
export interface Row { form: Form; rule: Rule; words: Word[]; lines: Line[] }
export interface Book { /** 学的先后，出得了题的才有 */ forms: { form: Form; rows: Row[] }[]; /** 読む/te 归哪条 */ row: Map<string, Row> }

export const keyOf = (word: string, form: string) => `${word}/${form}`;
/** 読む/te 拆开。写坏了的给 null */
export const split = (key: string): { word: string; form: string } | null => { const i = key.lastIndexOf('/'); return i > 0 && i < key.length - 1 ? { word: key.slice(0, i), form: key.slice(i + 1) } : null; };

/** 一个词尾只有一个词的（死ぬ），往后站两轮，别老是它 */
function byTurns(ws: Word[]): Word[] {
  const last = (w: Word) => w.kana.slice(-1), ends = new Map<string, Word[]>(); for (const w of ws) ends.set(last(w), [...(ends.get(last(w)) ?? []), w]);
  return ws.map((w, i) => { const mates = ends.get(last(w))!; return { w, i, k: mates.length > 1 ? mates.indexOf(w) : 2 }; }).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.w);
}

const books = new WeakMap<FormsData, Book>();
/** 理一次就留着 */
export function bookOf(data: FormsData): Book {
  const had = books.get(data); if (had) return had;
  const words = new Map(data.words.map((w) => [w.id, w])), row = new Map<string, Row>(), known = new Map(data.forms.map((f) => [f.id, f]));
  const forms = (['verb', 'adj'] as Of[]).flatMap((of) => ORDER[of].flatMap((id) => {
    const form = known.get(id); if (!form) return [];
    const rows = form.rules.map((rule): Row => { const ws = rule.eg.flatMap((w) => words.get(w) ?? []).filter((w) => w.of === of && canTap(w, id)); return { form, rule, words: of === 'verb' ? byTurns(ws) : ws, lines: [] }; });
    for (const r of rows) for (const w of r.words) row.set(keyOf(w.id, id), r);
    for (const l of data.lines) if (l.form === id) row.get(keyOf(l.word, id))?.lines.push(l);
    // 一个词都出不了的规则，不算数：不然这种形永远熟不了
    const some = rows.filter((r) => r.words.length); return some.length ? [{ form, rows: some }] : [];
  }));
  const book = { forms, row }; books.set(data, book); return book;
}
export const rowsOf = (data: FormsData, form: string): Row[] => bookOf(data).forms.find((f) => f.form.id === form)?.rows ?? [];
