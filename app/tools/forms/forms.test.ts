import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { FormsData, Line, Word } from '../../src/forms/data';
// @ts-expect-error 工具是 mjs，没有类型
import { audioOf, build, load } from '../build-forms.mjs';

interface Need { ja: string; kana: string; file: string; who: string; word?: true }
interface Draft { words: { verb: Record<string, { type: number; ja: string; zh: string; more?: string[]; no?: string[] }>; adj: Record<string, { type: number; ja: string; zh: string }> }; forms: { id: string; rules: { id: string; to: string[]; eg: string[] }[] }[]; lines: Record<string, { use: { ja: string; also?: string[] }[]; lines: { ja: string; also?: string[] }[] }>; has: (f: string) => boolean }
const draft = load() as Draft, made = build(draft) as { data: FormsData; bad: string[]; need: Need[] }, { forms, words, lines } = made.data;
/** 改一份稿的副本再生成 */
const after = (f: (d: Draft) => void) => { const d = { ...draft, words: structuredClone(draft.words), forms: structuredClone(draft.forms), lines: structuredClone(draft.lines) }; f(d); return (build(d) as { bad: string[] }).bad.join('\n'); };
const all: Line[] = [...forms.flatMap((f) => f.use), ...lines], word = (id: string) => words.find((w) => w.id === id)!, verbs = words.filter((w) => w.of === 'verb'), adjs = words.filter((w) => w.of === 'adj');

it('稿没有错；content/forms.json 就是照现在的稿写的', () => {
  expect(made.bad).toEqual([]);
  expect(JSON.parse(readFileSync(new URL('../../site/content/forms.json', import.meta.url), 'utf8'))).toEqual(JSON.parse(JSON.stringify(made.data)));
});
it('编号不重。动词 100 到 130 个，形容词 40 到 50 个，每种词尾都有', () => {
  for (const ids of [words, forms, forms.flatMap((f) => f.rules), all].map((xs) => xs.map((x) => x.id))) expect(new Set(ids).size).toBe(ids.length);
  expect(verbs.length).toBeGreaterThanOrEqual(100); expect(verbs.length).toBeLessThanOrEqual(130); expect(adjs.length).toBeGreaterThanOrEqual(40); expect(adjs.length).toBeLessThanOrEqual(50);
  const n = (end: string) => verbs.filter((w) => w.type === 1 && w.kana.endsWith(end)).length;
  for (const e of 'うくすつむる') expect(n(e), e).toBeGreaterThanOrEqual(4); expect([n('ぐ'), n('ぶ')].every((x) => x >= 4)).toBe(true); expect(n('ぬ')).toBe(1);   // ぬ 只有 死ぬ
  for (const id of ['来る', 'する', '行く', 'ある', '帰る', '入る', '知る', '走る', '切る', '要る', '借りる', '払う', '住む', '引っ越す', '探す', '決める', 'いい', '大きい', 'きれい', '嫌い']) expect(word(id), id).toBeTruthy();
});
it('没有两个词中文一样；中文里没有日文，没有半角标点', () => {
  const zh = words.map((w) => w.zh); expect(zh.filter((x, i) => zh.indexOf(x) !== i)).toEqual([]);
  for (const x of [...words, ...all]) { expect(x.zh, x.id).not.toMatch(/[ぁ-ゖァ-ヶ]|[;,?!()]/); expect(x.zh, x.id).toBeTruthy(); }
});

/** 另写一份变法，不看规则表：五段照「あいうえお」五行走，音便单列；跟规则算出来的对 */
const ROW: Record<string, string> = { う: 'わいうえお', く: 'かきくけこ', ぐ: 'がぎぐげご', す: 'さしすせそ', つ: 'たちつてと', ぬ: 'なにぬねの', ぶ: 'ばびぶべぼ', む: 'まみむめも', る: 'らりるれろ' };
function other(w: Word): Record<string, string> {
  const k = w.kana;
  if (w.of === 'adj') {
    if (w.type === 2) return { 'a-nai': k + 'じゃない', 'a-ta': k + 'だった', 'a-te': k + 'で', 'a-ku': k + 'に', 'a-na': k + 'な' };
    const s = k === 'いい' ? 'よ' : k.slice(0, -1); return { 'a-nai': s + 'くない', 'a-ta': s + 'かった', 'a-te': s + 'くて', 'a-ku': s + 'く', 'a-na': k };
  }
  const s = k.slice(0, -1);
  if (w.type === 2) return { masu: s + 'ます', te: s + 'て', ta: s + 'た', nai: s + 'ない', dic: k, can: s + 'られる', yo: s + 'よう', ba: s + 'れば', do: s + 'ろ', pass: s + 'られる', make: s + 'させる' };
  if (k === 'くる') return { masu: 'きます', te: 'きて', ta: 'きた', nai: 'こない', dic: 'くる', can: 'こられる', yo: 'こよう', ba: 'くれば', do: 'こい', pass: 'こられる', make: 'こさせる' };
  if (w.type === 3) { const n = k.slice(0, -2); return { masu: n + 'します', te: n + 'して', ta: n + 'した', nai: n + 'しない', dic: k, can: n + 'できる', yo: n + 'しよう', ba: n + 'すれば', do: n + 'しろ', pass: n + 'される', make: n + 'させる' }; }
  const end = k.at(-1)!, [a, i, , e, o] = ROW[end], soft = k === 'いく' ? 'っ' : 'うつる'.includes(end) ? 'っ' : 'ぬぶむ'.includes(end) ? 'ん' : end === 'す' ? 'し' : 'い', thick = 'ぐぬぶむ'.includes(end);
  return { masu: s + i + 'ます', te: s + soft + (thick ? 'で' : 'て'), ta: s + soft + (thick ? 'だ' : 'た'), nai: k === 'ある' ? 'ない' : s + a + 'ない', dic: k, can: s + e + 'る', yo: s + o + 'う', ba: s + e + 'ば', do: s + e, pass: s + a + 'れる', make: s + a + 'せる' };
}
it('变好的样子，跟另写的一份变法一模一样；有几个难的直接写死对一遍', () => {
  for (const w of words) { const o = other(w); for (const [f, s] of Object.entries(w.shapes)) expect(s!.kana, `${w.id}/${f}`).toBe(o[f]); }
  const look = (id: string) => Object.fromEntries(Object.entries(word(id).shapes).map(([f, s]) => [f, `${s!.ja}　${s!.kana}　${s!.tail}`]));
  expect(look('来る')).toMatchObject({ masu: '来ます　きます　ます', te: '来て　きて　て', nai: '来ない　こない　ない', can: '来られる　こられる　られる', yo: '来よう　こよう　よう', do: '来い　こい　い', make: '来させる　こさせる　させる' });
  expect(look('行く')).toMatchObject({ te: '行って　いって　って', ta: '行った　いった　った', nai: '行かない　いかない　かない' });
  expect(look('勉強する')).toMatchObject({ te: '勉強して　べんきょうして　して', can: '勉強できる　べんきょうできる　できる' });
  expect(look('ある')).toMatchObject({ nai: 'ない　ない　ない', masu: 'あります　あります　ります' }); expect(look('いい')).toMatchObject({ 'a-nai': 'よくない　よくない　よくない', 'a-na': 'いい　いい　い' });
  expect(look('嫌い')).toMatchObject({ 'a-nai': '嫌いじゃない　きらいじゃない　じゃない', 'a-na': '嫌いな　きらいな　な' }); expect(look('帰る')).toMatchObject({ masu: '帰ります　かえります　ります', te: '帰って　かえって　って' });
});
it('每个词每种形正好落在一条规则里，照规则算出来跟给的一样；tail 接得上', () => {
  for (const f of forms.filter((x) => x.id !== 'type')) for (const w of words.filter((x) => x.shapes[f.id])) {
    const s = w.shapes[f.id]!, from = (f.from === 'masu' ? w.shapes.masu! : w).kana, at = `${w.id}/${f.id}`;
    const fits = f.rules.filter((r) => r.ends.some((e, i) => from.endsWith(e) && from.slice(0, from.length - e.length) + (r.to.length > 1 ? r.to[i] : r.to[0]) === s.kana));
    expect(fits.length, at).toBe(1); expect(f.rules.filter((r) => r.eg.includes(w.id)), at).toEqual(fits);
    expect(s.tail && s.ja.endsWith(s.tail) && s.kana.endsWith(s.tail), at).toBeTruthy();
    if (w.id !== 'いい' && w.id !== 'ある' && !w.ja.endsWith('する')) expect(w.ja.startsWith(s.ja.slice(0, s.ja.length - s.tail.length)), at).toBe(true);
  }
  for (const w of verbs) { const r = forms.find((f) => f.id === 'type')!.rules.filter((x) => x.eg.includes(w.id)); expect(r.length, w.id).toBe(1); expect(r[0].to, w.id).toEqual([['一类', '二类', '三类'][w.type - 1]]); }
  for (const f of forms) for (const r of f.rules) {
    expect(r.eg.length, r.id).toBeGreaterThan(0); for (const id of r.eg) expect(f.id === 'type' || word(id).shapes[f.id], `${r.id} ${id}`).toBeTruthy();
    if (f.id !== 'type') for (const e of r.ends) expect(r.eg.some((id) => (f.from === 'masu' ? word(id).shapes.masu! : word(id)).kana.endsWith(e)), `${r.id} ${e} 没有词`).toBe(true);
  }
});
it('没人这么说的形不给', () => {
  const none = (ids: string[], fs: string[]) => { for (const id of ids) for (const f of fs) expect(word(id).shapes[f], `${id}/${f}`).toBeUndefined(); };
  none(['ある', 'わかる', 'できる', '降る', '困る', '要る', 'かかる', '足りる', '空く', '開く（あく）', '閉まる', '始まる', 'つく', '届く', '違う', '疲れる', '遅れる', '落ちる', '混む', '転ぶ', 'くれる'], ['can', 'yo', 'do']);
  none(['ある', 'わかる', 'できる', '要る', 'かかる', '足りる', '違う'], ['pass', 'make']); none(['要る'], ['te', 'ta']); none(['死ぬ'], ['can', 'yo', 'ba', 'do', 'make']); none(['多い', '少ない'], ['a-na']);
});

it('句子填进去就是 full，读音也对得上；also 里的真是这个词有的形', () => {
  for (const l of all) {
    const w = word(l.word), s = w?.shapes[l.form]; expect(s, l.id).toBeTruthy(); expect(l.ja.split('＿＿').length, l.id).toBe(2);
    expect(l.ja.replace('＿＿', s!.ja), l.id).toBe(l.full.ja); expect(l.kana.replace('＿＿', s!.kana), l.id).toBe(l.full.kana); expect(l.full.kana, l.id).toMatch(/^[ぁ-ゖー、。？！「」]+$/);
    const ruby = l.full.ruby.replaceAll('\u200b', ''); expect(ruby.replace(/\{([^|]+)\|[^}]+\}/g, '$1'), l.id).toBe(l.full.ja); expect(ruby.replace(/\{[^|]+\|([^}]+)\}/g, '$1').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)), l.id).toBe(l.full.kana);
    for (const f of l.also ?? []) expect(f !== l.form && w.shapes[f], `${l.id} ${f}`).toBeTruthy();
    for (const [f, x] of Object.entries(w.shapes)) if (f !== l.form && x!.ja === s!.ja && x!.kana === s!.kana) expect(l.also, `${l.id} ${f} 样子一模一样`).toContain(f);
    expect(Object.keys(w.shapes).filter((f) => f !== l.form && !l.also?.includes(f)).length, `${l.id} 还凑得出三个错的`).toBeGreaterThanOrEqual(w.of === 'adj' ? 2 : 3);
    expect(l.full.ja.replace(/[、。？！「」]/g, '').length, l.full.ja).toBeLessThanOrEqual(20);
  }
  expect(new Set(all.map((l) => l.full.ja)).size).toBe(all.length);
});
it('基本五种每种 12 句以上，别的 6 句以上；每种三句用法；讲解一屏看得完', () => {
  for (const f of forms) {
    if (f.id === 'type') { expect(f.use).toEqual([]); continue; }
    expect(lines.filter((l) => l.form === f.id).length, f.id).toBeGreaterThanOrEqual(['masu', 'te', 'ta', 'nai', 'dic'].includes(f.id) ? 12 : 6); expect(f.use.length, f.id).toBe(3); expect(f.use.every((l) => l.form === f.id)).toBe(true);
  }
  for (const f of forms) { expect(f.zh.length, f.id).toBeLessThanOrEqual(24); expect((f.note ?? '').length, f.id).toBeLessThanOrEqual(80); for (const r of f.rules) expect((r.note ?? '').length, r.id).toBeLessThanOrEqual(42); }
});

it('讲解里列出来的词，跟词表对得上：看着像二类的八个，ます前面是 i 的二类', () => {
  const odd = forms.find((f) => f.id === 'type')!.rules.find((r) => r.id === 'type.odd')!; expect(odd.eg.length).toBe(8); expect(odd.note).toMatch(/八个/);
  const dic = forms.find((f) => f.id === 'dic')!; for (const w of verbs.filter((x) => x.type === 2 && /[いきちびみり]ます$/.test(x.shapes.masu!.kana))) expect(dic.note, w.id).toContain(w.shapes.masu!.ja);
});
it('写法一样读音不一样的，录音各是各的；缺的列得出来', () => {
  expect(word('降る').shapes.masu!.recording).not.toBe(word('降りる').shapes.masu!.recording); expect(word('入る').shapes.can!.recording).toBe(audioOf('入れる（はいれる）')); expect(word('開く（あく）').recording).toBe(audioOf('開く（あく）'));
  const said = new Map<string, string>(); for (const x of [...words, ...words.flatMap((w) => Object.values(w.shapes) as { kana: string; recording: string }[]), ...all.map((l) => l.full)]) { expect(x.recording).toMatch(/^items\/[0-9a-f]{2}\/[0-9a-f]{16}\.mp3$|^full\/|^long\//); const k = x.kana.replace(/。$/, ''); expect(said.get(x.recording) ?? k).toBe(k); said.set(x.recording, k); }
  const need = (build({ ...draft, has: () => false }) as { need: Need[] }).need; expect(new Set(need.map((x) => x.file)).size).toBe(need.length); expect(need.find((x) => x.who === '読む/te')).toMatchObject({ ja: '読んで', kana: 'よんで', word: true }); expect(need.find((x) => x.who === 'te-a')?.word).toBeUndefined();
});
it('每条录音都有文件', () => { expect(made.need.filter((x) => !existsSync(new URL(`../../site/audio/${x.file}`, import.meta.url))).length, '缺的看 node tools/build-forms.mjs --need').toBe(0); });
it('稿写错了，查得出来', () => {
  expect(after((d) => { d.words.verb['読む'].type = 2; })).toMatch(/読む/);
  expect(after((d) => { d.words.verb['帰る'].type = 2; })).toMatch(/type\.odd　帰る 不归这一条/);
  expect(after((d) => { d.words.verb['読む'].ja = '{読|よん}む'; d.words.verb['読む'].more = ['cann']; })).toMatch(/読む　没有这种形：cann/);
  expect(after((d) => { d.forms.find((f) => f.id === 'te')!.rules.find((r) => r.id === 'te.mu')!.to = ['んて']; })).toBe('');   // 规则本身写错，稿里查不出：靠上面另写的那份变法
  expect(after((d) => { d.lines.te.lines[0].also = ['make']; })).toMatch(/te-01　also 里的 make，見せる 没有/);
  expect(after((d) => { d.lines.te.lines[0].ja = 'メニューを ＿＿下さい。'; })).toMatch(/te-01　有字没标读音/);
});
