/**
 * 系统的边界（docs/系统.md）。这里查三件事，都由 tools/systems.json 说了算：
 * 每个文件都有归属；下层拿上层、同层互相拿的引用只许变少；学习记录外面直接改它的地方只许变少。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import map from '../tools/systems.json';

const SKIP = /node_modules|__pycache__|\.pyc$|\.DS_Store/;
function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => { const p = `${dir}/${f}`; return SKIP.test(p) ? [] : statSync(p).isDirectory() ? walk(p) : [p]; });
}
const rules = map.systems.map((s) => ({ ...s, re: new RegExp(s.paths) }));
const sysOf = (p: string) => rules.find((r) => r.re.test(p));
const files = ['src', 'tools', 'levels', 'docs'].flatMap(walk);
/** 程序：不算测试 */
const code = files.filter((f) => /^src\/.*\.tsx?$/.test(f) && !/\.test\.|fixture/.test(f)), known = new Set(code);
const target = (from: string, to: string) => { const b = normalize(join(dirname(from), to)).replace(/\\/g, '/'); return [b, `${b}.ts`, `${b}.tsx`, `${b}/index.ts`, `${b}/index.tsx`].find((x) => known.has(x)); };

/** 伸错方向的引用：a 拿了 b 的东西，可 a 在 b 下面，或者跟 b 同一层（素材之间不算） */
export function wrongWay(): string[] {
  const out: string[] = [];
  for (const p of code) {
    const a = sysOf(p)!;
    for (const m of readFileSync(p, 'utf8').matchAll(/(?:import|export)\s+(type\s+)?([^;'"]*?)\s*from\s*['"](\.[^'"]+)['"]|import\s*\(\s*['"](\.[^'"]+)['"]\s*\)|import\s+['"](\.[^'"]+)['"]/g)) {
      if (m[1]) continue;
      const q = target(p, m[3] ?? m[4] ?? m[5]), b = q && sysOf(q);
      if (b && a.name !== b.name && a.layer && b.layer && a.layer <= b.layer && !(a.layer === 1 && b.layer === 1)) out.push(`${a.name} → ${b.name}　${p} 拿了 ${q}`);
    }
  }
  return out;
}
/** 学习记录外面，直接改它的地方 */
export function writes(): string[] {
  return code.filter((p) => sysOf(p)!.name !== '学习记录').flatMap((p) => [...readFileSync(p, 'utf8').matchAll(/(?<![\w.])(?:update|setPrefs|replaceAll)\(|\b(?:update|setPrefs|replaceAll)\s+as\s/g)].map(() => p));
}
const tally = (xs: string[], key: (x: string) => string) => Object.entries(xs.reduce<Record<string, number>>((m, x) => ({ ...m, [key(x)]: (m[key(x)] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n}　${k}`).join('\n');

it('每个文件都归一个系统：新文件夹、新文件，先在 tools/systems.json 里写清归谁', () => {
  expect(files.filter((f) => !sysOf(f))).toEqual([]);
  expect(new Set(map.systems.map((s) => s.name)).size).toBe(map.systems.length);
});
it('下层不拿上层，同层不互相拿：这种引用只许变少。多了，是这次新伸的手，改回去；少了，把 tools/systems.json 的 debt.wrongWay 改成新的数', () => {
  const xs = wrongWay();
  expect(xs.length, tally(xs, (x) => x.split('　')[0])).toBe(map.debt.wrongWay);
});
it('学习记录只走门：外面直接改它的地方只许变少。多了，改成走 store 给的函数；少了，把 debt.writes 改成新的数', () => {
  const xs = writes();
  expect(xs.length, tally(xs, (x) => x)).toBe(map.debt.writes);
});
it('每个文件夹门口都有提醒（AGENTS.md），仓库里没有 CLAUDE.md：几家 AI 读的是同一份', () => {
  expect(map.notes.filter((d) => !existsSync(`${d}/AGENTS.md`))).toEqual([]);
  expect(existsSync('AGENTS.md')).toBe(true);
  expect([...files, ...readdirSync('.')].filter((f) => /(^|\/)CLAUDE(\.local)?\.md$/i.test(f))).toEqual([]);
});

it('改了纪律就要升一版：docs/系统.md「八条」末尾的版本加一、换暗号，再把 tools/systems.json 的 rules 里加上新版的印', () => {
  const doc = readFileSync('docs/系统.md', 'utf8'), no = /^纪律版本：第 (\d+) 版 · \S+$/m.exec(doc)?.[1];
  const part = (h: string) => { const i = doc.indexOf(`\n## ${h}\n`); expect(i, `少了「${h}」一节`).toBeGreaterThan(-1); return doc.slice(i, doc.indexOf('\n## ', i + 4)); };
  const mark = createHash('sha256').update(['先报到', '八条', '谁干什么', '干活：五步'].map(part).join('')).digest('hex').slice(0, 8);
  expect({ [no!]: mark }).toEqual({ [no!]: (map.rules as Record<string, string>)[no!] });
  expect(Math.max(...Object.keys(map.rules).map(Number))).toBe(Number(no));
});
it('暗号只写在 docs/系统.md：别处写了，没读过的也报得出来', () => {
  const word = /^纪律版本：(第 \d+ 版 · (\S+))$/m.exec(readFileSync('docs/系统.md', 'utf8'))!;
  const notes = [...files, 'AGENTS.md', 'README.md', '../AGENTS.md', '../README.md', '../art/AGENTS.md', '../audio/AGENTS.md', '../content/AGENTS.md'].filter((f) => /\.(md|json|mjs)$/.test(f) && f !== 'docs/系统.md' && existsSync(f));
  expect(notes.filter((f) => readFileSync(f, 'utf8').includes(word[1]))).toEqual([]);
  expect(notes.filter((f) => f.endsWith('AGENTS.md') && !readFileSync(f, 'utf8').includes('报到'))).toEqual([]);
});
it('每个系统门口都写着好是什么样：只写「不许」，东西只会越改越差（第 8 条）', () => {
  const notes = [...map.notes.map((d) => `${d}/AGENTS.md`), '../art/AGENTS.md', '../audio/AGENTS.md'].filter((f) => existsSync(f));
  expect(notes.filter((f) => !/\n## 好是什么样\n+\S/.test(readFileSync(f, 'utf8')))).toEqual([]);
});
it('src/copy 里的字都有人用：页面拆掉了东西，字要跟着删，或者说清它现在指谁', () => {
  const bare = (p: string) => readFileSync(p, 'utf8').replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, ''), dead: string[] = [];
  const words = code.filter((p) => p.startsWith('src/copy/')), rest = code.filter((p) => !p.startsWith('src/copy/')).map(bare), own = words.map(bare).join('\n');
  for (const p of words) for (const m of bare(p).matchAll(/^export const (\w+)[^=]*= \{\n([^]*?)^\}/gm)) {
    const users = rest.filter((t) => new RegExp(`\\b${m[1]}\\b`).test(t)).join('\n');
    for (const k of m[2].matchAll(/^ {2}([a-zA-Z]\w*)[:,]/gm)) if (!new RegExp(`\\.${k[1]}\\b|[{,]\\s*${k[1]}\\s*[,:}]`).test(users) && !new RegExp(`\\b${m[1]}\\.${k[1]}\\b`).test(own)) dead.push(`${m[1]}.${k[1]}`);
  }
  expect(dead).toEqual([]);
});

it('docs/反馈.md 里的标题都是真的系统，状态只有那几种', () => {
  const text = readFileSync('docs/反馈.md', 'utf8'), names = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim()), known = new Set(['全部系统', ...JSON.parse(readFileSync('tools/systems.json', 'utf8')).systems.map((x: { name: string }) => x.name)]);
  expect(names.filter((n) => !known.has(n))).toEqual([]);
  const states = text.split('\n').filter((l) => /^\| 20/.test(l)).map((l) => l.split('|').at(-2)!.trim());
  expect(states.filter((x) => !/^(改了( V[\d.]+)?|认可|不同意|要谈|等他)$/.test(x))).toEqual([]);
});
