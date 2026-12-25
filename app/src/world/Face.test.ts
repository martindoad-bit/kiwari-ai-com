/** 头像的底色（Face.css）按名字分组。出事时用的「名字-calm」是同一个人，底色跟本名走：Face 自己认，不用回回来改 Face.css */
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { Clip, Line, Unit } from '../types';
import { picOf } from './cast';
import { Face, toneOf } from './Face';

const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../../site/content/${f}`, import.meta.url), 'utf8')) as T;
const clips = [...readdirSync(new URL('../../site/content/', import.meta.url)).filter((f) => /^\d+\.\d+\.json$/.test(f)).flatMap((f) => read<Unit>(f).clips), ...read<Clip[]>('long.json')];

/** Face.css 里定了底色的规则，照写的先后 */
const css = readFileSync(new URL('./Face.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].flatMap(([, sel, body]) => { const bg = /background:\s*(#[0-9a-f]{3,8})/i.exec(body)?.[1]; return bg ? [{ sels: sel.trim().split(/,(?![^(]*\))/), bg }] : []; });
const all = (part: string, on: Set<string>) => [...part.matchAll(/\.([\w-]+)/g)].every(([, c]) => on.has(c));
/** 一个选择器管不管得着带这几个 class 的那一格。只认 Face.css 用到的两种写法：.fc.a 和 .fc:is(.a,.b) */
const fits = (sel: string, on: Set<string>) => { const m = /^([.\w-]+)(?::is\(([^)]*)\))?$/.exec(sel.trim()); return !!m && all(m[1], on) && (m[2] === undefined || m[2].split(',').some((x) => all(x, on))); };
/** 浏览器会给的底色：这些规则轻重一样，写在后面的算数 */
const bgOf = (cls: string): string | undefined => { const on = new Set(cls.split(' ')); return rules.filter((r) => r.sels.some((s) => fits(s, on))).at(-1)?.bg; };
/** Face.css 里提到的名字（带着 f-、i- 的前缀） */
const named = new Set([...css.matchAll(/\.is-([\w-]+)/g)].map((m) => m[1]));

/** 真画出来的那一格：class 和图（React 会在前面先放一条预读图的 link，不看它） */
const draw = (clip: Clip, line: Line) => { const html = renderToStaticMarkup(createElement(Face, { clip, line })); return { cls: /<span class="([^"]*)"/.exec(html)?.[1] ?? '', src: /<img src="([^"]*)"/.exec(html)?.[1] }; };
/** 内容里用到的每一张，各画一回 */
const shown = new Map<string, { cls: string; src?: string }>();
for (const c of clips) for (const l of c.lines) { const pic = picOf(c, l); if (!shown.has(pic)) shown.set(pic, draw(c, l)); }

it('底色跟哪个名字走：名字-calm 跟本名，别的是它自己', () => {
  expect(['f-station-m-calm', 'f-driver-calm', 'f-driver', 'f-you', 'f-calico', 'i-phone-call'].map(toneOf)).toEqual(['f-station-m', 'f-driver', 'f-driver', 'f-you', 'f-calico', 'i-phone-call']);
});

it('内容里的每一张：图是它自己那张；出事时用的 名字-calm，底色跟本名那张一样', () => {
  const base = bgOf('fc');
  expect(base, 'Face.css 里 .fc 的底色读不到').toBeTruthy();
  for (const [pic, { cls, src }] of shown) {
    expect(src, pic).toBe(`./art/${pic}.webp`);
    expect(cls.split(' '), pic).toContain(`is-${toneOf(pic)}`);
    // 先验这把尺子：Face.css 里写了名字的人像，量出来不是默认的底色；没写的是默认的
    if (pic.startsWith('f-')) expect(bgOf(cls) !== base, `${pic} ${bgOf(cls)}`).toBe(named.has(toneOf(pic)));
  }
  const calm = [...shown.keys()].filter((p) => p.endsWith('-calm'));
  expect(calm.length, '内容里一张 名字-calm 都没有了：这条测试要重写').toBeGreaterThan(0);
  for (const pic of calm) expect(bgOf(shown.get(pic)!.cls), pic).toBe(bgOf(`fc is-${pic.slice(0, -5)}`));
});

it('Face.css 里不写 名字-calm：写了也对不上，Face 给的 class 是本名', () => {
  expect([...named].filter((n) => n.endsWith('-calm'))).toEqual([]);
});
