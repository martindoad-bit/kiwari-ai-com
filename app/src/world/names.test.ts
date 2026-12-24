import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LONGS, SCENES, UNIT_ORDER, UNITS } from '../content';
import { common } from '../copy';
import { titleOf } from '../title';
import { whereOf as playing } from '../play/title';
import { signFor } from '../review/anki';
import { headingOf, mixOf, nameAt, nameOf, placeAt, signOf, siteOf, whereOf } from './names';

it('一件事叫什么：地方加事名，一样的只写一遍', () => {
  expect(['2.6', '1.1', '6.1', '6.3', '11.6', '11.8', '1.6'].map(nameOf)).toEqual(['居酒屋 · 点喝的和加菜', '便利店 · 结账', '家里 · 收快递', '邮局', '银行 · 开户', '银行 · 改地址', '药店 · 买药']);
  expect(['1.1', '6.3', '11.6', '1.6'].map(headingOf)).toEqual(['结账', '邮局', '开户', '药店 · 买药']);
  expect(mixOf(6)).toBe(`家里 · ${common.names.mix}`); expect([nameAt(6), nameAt(6, null), nameAt(18, '6.3')]).toEqual(['家里', '家里', '邮局']);
  for (const u of UNIT_ORDER) { expect(nameOf(u), u).toMatch(/^[^·]+( · [^·]+)?$/); expect(nameOf(u).startsWith(siteOf(u)), u).toBe(true); }
  expect(new Set(UNIT_ORDER.map(nameOf)).size).toBe(UNIT_ORDER.length);
});
it('对不上的编号是空的，长对话只写地方', () => {
  for (const x of ['99.9', '']) expect(nameOf(x), x).toBe(''); for (const x of ['99.9-01', '99.L1']) { expect(whereOf(x), x).toBe(''); expect(placeAt(x), x).toBe(''); }
  for (const l of LONGS) expect(whereOf(l.id), l.id).toBe(signOf(l.scene));
});
it('不管从哪儿看，一件事只有一个叫法：播放页、小播放条、首页卡片、复习、下载、搜索、标签页、导出', () => {
  for (const u of ['1.1', '2.6', '6.3', '11.6', '11.8', '1.6']) {
    const h = UNITS[u], c = h.clips[0].id, name = nameOf(u);
    // 点这件事进来的，和整个地方轮着放听到的
    expect(playing({ src: { by: 'unit', unit: u, level: 'easy' }, ids: [c], at: 0 }), u).toBe(name); expect(playing({ src: { by: 'mix', scene: h.scene, level: 'easy' }, ids: [c], at: 0 }), u).toBe(name);
    expect([whereOf(c), nameAt(h.scene, u)], u).toEqual([name, name]); expect(titleOf(`/unit/${u}`)).toBe(`${name} · 波波岛`); expect(titleOf(`/play/${c}`)).toBe(`${name} · 波波岛`);
    expect(signFor({ from: { clip: c, ja: '', zh: '' } } as Parameters<typeof signFor>[0]), u).toBe(signOf(h.scene));
  }
  expect(new Set(SCENES.map((s) => signOf(s.no))).size).toBe(SCENES.length); expect(SCENES.every((s) => signOf(s.no))).toBe(true);
});
it('别处不自己拼地名：招牌只有 names.ts 读，「地方 · 事」只有它拼', () => {
  const root = new URL('../', import.meta.url), bad: string[] = [];
  for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(f) || /\.test\.tsx?$/.test(f) || f.startsWith('copy/') || f === 'world/names.ts') continue;
    readFileSync(new URL(f, root), 'utf8').split('\n').forEach((l, i) => {
      const code = l.replace(/\/\*.*?\*\/|\/\/ .*$/g, '');
      if (f !== 'content.ts' && /import \{[^}]*\bsigns\b[^}]*\} from '[^']*copy(\/place)?'/.test(code) || /\b(place|words)\.signs\b|\btitle\.at\(/.test(code)
        || (/' · '|\}? · (\$?\{|')/.test(code) && /\b(signOf|siteOf|placeAt|thing|unitName|UNITS)\b/.test(code))) bad.push(`${f}:${i + 1}`);
    });
  }
  expect(bad).toEqual([]);
});
