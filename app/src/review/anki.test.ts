import { expect, it } from 'vitest';
import { review } from '../copy';
import type { Note } from '../types';
import { signOf } from '../world/names';
import { csvOf } from './anki';

/** 界面上的字从文案里拿：文案改字，这里不跟着红。标签中间不能有空格 */
const { mine, anki: { columns: c, deck, from, kinds } } = review, tag = (s: string) => s.replace(/\s+/g, '_'), clinic = signOf(5);

const note = (id: string, x: Partial<Note> = {}): Note => ({ id, kind: 'word', ja: id.slice(2), zh: '', from: { clip: '5.3-01', line: 9, ja: '原句', zh: '', recording: 'a.mp3' }, at: 1, again: 0, ...x });
it('Anki 的文件：开头几行、BOM、逗号引号换行、「#」开头、尖括号', () => {
  const s = csvOf([note('w:薬', { read: 'くすり', zh: '药, "吃的"', why: '第一行\n第二行' }), note('o:1', { kind: 'say', ja: '#1 <b>', own: true, from: { clip: '', line: 0, ja: '', zh: '', recording: '' } })]), rows = s.split('\n');
  expect(s.startsWith(`\ufeff#separator:Comma\n#html:true\n#tags column:8\n#deck:${deck}\n#${[c.ja, c.back, c.read, c.zh, c.why, c.from, c.where, c.tags].join(',')}\n`)).toBe(true);
  expect(rows[5]).toBe(`薬,"くすり<br>药, ""吃的""<br>第一行<br>第二行<br>${from('原句')}",くすり,"药, ""吃的""",第一行<br>第二行,原句,${clinic},${tag(clinic)} ${tag(kinds.word)}`);
  expect(rows[6]).toBe(`"#1 &lt;b&gt;",,,,,,${mine},${tag(mine)} ${tag(kinds.say)}`); expect(rows).toHaveLength(8);
});
