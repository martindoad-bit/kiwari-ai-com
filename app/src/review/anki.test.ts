import { expect, it } from 'vitest';
import type { Note } from '../types';
import { csvOf } from './anki';

const note = (id: string, x: Partial<Note> = {}): Note => ({ id, kind: 'word', ja: id.slice(2), zh: '', from: { clip: '5.3-01', line: 9, ja: '原句', zh: '', recording: 'a.mp3' }, at: 1, again: 0, ...x });
it('Anki 的文件：开头几行、BOM、逗号引号换行、「#」开头、尖括号', () => {
  const s = csvOf([note('w:薬', { read: 'くすり', zh: '药, "吃的"', why: '第一行\n第二行' }), note('o:1', { kind: 'say', ja: '#1 <b>', own: true, from: { clip: '', line: 0, ja: '', zh: '', recording: '' } })]), rows = s.split('\n');
  expect(s.startsWith('\ufeff#separator:Comma\n#html:true\n#tags column:8\n#deck:波波岛\n#日文,背面,读音,中文,说明,原句,地方,标签\n')).toBe(true);
  expect(rows[5]).toBe('薬,"くすり<br>药, ""吃的""<br>第一行<br>第二行<br>原句：原句",くすり,"药, ""吃的""",第一行<br>第二行,原句,诊所,诊所 词');
  expect(rows[6]).toBe('"#1 &lt;b&gt;",,,,,,自己加的,自己加的 说法'); expect(rows).toHaveLength(8);
});
