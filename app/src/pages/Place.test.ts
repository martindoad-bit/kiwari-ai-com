/** 地方页：寺子屋最上面是变形的两条，中间分三组，从哪件开始那一条跟随机播放在最下面；变形的开关关了，照样完整；别的地方还是一整片 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SCENES, soloIn } from '../content';
import { common, forms, place as words } from '../copy';
import type { FormBox } from '../store';
import { stepClips } from '../play/list';
import { emptyLearn } from '../store/shape';
import { thing } from '../world/things';
import PlacePage from './Place';
import { tilesOf } from './place-kit';

/** 测试里拨的：变形练到哪了、开关 */
const set = vi.hoisted(() => ({ forms: null as unknown, learn: null as unknown, flags: {} as Record<string, boolean> }));
vi.mock('../flags', async (real) => { const m = await real<typeof import('../flags')>(); return { ...m, FLAGS: new Proxy(m.FLAGS, { get: (t, k) => set.flags[k as string] ?? t[k as keyof typeof t] }) }; });
vi.mock('../store', async (real) => ({ ...(await real<typeof import('../store')>()), useLearn: () => set.learn, useForms: () => set.forms }));
vi.mock('../world/saved', async (real) => ({ ...(await real<typeof import('../world/saved')>()), useOnline: () => true }));
vi.mock('../offline', async (real) => ({ ...(await real<typeof import('../offline')>()), useSavedClips: () => new Set<string>() }));
// 下载那一行不归这一页
vi.mock('./Download', () => ({ Download: () => null }));

const box = (...ids: string[]): FormBox => ({ tries: Object.fromEntries(ids.map((id, i) => [id, [{ day: 20000 + i, at: (20000 + i) * 86_400, ok: true, k: 'tail' as const }]])), seen: {} });
beforeEach(() => { set.forms = box(); set.learn = emptyLearn(); set.flags = {}; });
const html = (scene: number) => renderToStaticMarkup(createElement(PlacePage, { scene })).replace(/<wbr\/?>|<link [^>]*>/g, '');
const units = (x: string) => [...x.matchAll(/href="#\/unit\/([\d.]+)"/g)].map((m) => m[1]), heads = (x: string) => [...x.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((m) => m[1]);
/** 变形的一条：名字下面那一行字。没有这一条是 undefined */
const line = (x: string, of: 'verb' | 'adj') => new RegExp(`<a [^>]*href="#/forms/${of}"[^>]*>(.*?)</a>`).exec(x)?.[1].match(/<small>(.*?)<\/small>/)?.[1].replace(/<[^>]+>/g, '');

describe('寺子屋', () => {
  /** 照先后出现 */
  const order = (x: string, ...ks: string[]) => { const at = ks.map((k) => x.indexOf(k)); expect(at.every((n) => n > 0), ks.join()).toBe(true); expect([...at].sort((a, b) => a - b)).toEqual(at); };
  it('变形的两条在最上面，动词在前；中间数字、听力、提问，每件事都在，正好一格；绿键还是一个', () => {
    const x = html(0), { forms: top, number, ear, ask } = words.groups; expect(heads(x)).toEqual([top, number, ear, ask]);
    order(x, `>${top}</h2>`, 'href="#/forms/verb"', 'href="#/forms/adj"', `>${number}</h2>`, 'href="#/unit/');
    for (const of of ['verb', 'adj'] as const) expect(x).toContain(forms.title[of]);
    expect(units(x)).toHaveLength(12); expect(units(x).sort()).toEqual([...tilesOf(0)].sort()); for (const u of tilesOf(0)) expect(x).toContain(thing(u).name);
    expect(x.match(/btn primary/g)).toHaveLength(1);
  });
  it('从哪件开始那一条在三组下面、随机播放上面，不夹在变形和数字中间，写「先听这个」；都掌握了没有它，随机播放还在', () => {
    const x = html(0), last = x.lastIndexOf('href="#/unit/'); order(x, 'href="#/forms/adj"', `>${words.groups.ask}</h2>`, `<small>${words.low.hear}</small>`, common.names.mix); expect(x).not.toContain(words.begin); expect(x.indexOf('data-main')).toBeGreaterThan(last); expect(x.match(/data-main/g)).toHaveLength(1);
    set.learn = { ...emptyLearn(), done: Object.fromEntries(tilesOf(0).map((u) => [u, 1])) }; const y = html(0); expect(y).not.toContain('data-main'); expect(y).toContain(common.names.mix);
  });
  it('轮到只有题的，写「先练这个」，键是练一练；停在半路的不写小标题，跟别处一样', () => {
    const [say, ask] = ['0.1', '0.2'].map((u) => stepClips(u, 2)), heard = Object.fromEntries([say[0], ask[0]].map((id) => [id, { heard: 1, at: 1 }]));
    set.learn = { ...emptyLearn(), clips: heard }; const x = html(0); expect(x).toContain(`<small>${words.low.drill}</small>`); expect(x).not.toContain(words.low.hear); expect(x).toContain(`<span class="btn primary">${words.start}</span>`);
    set.learn = { ...emptyLearn(), clips: heard, stays: { 0.1: { clip: say[1], line: 2, at: 5 } } }; const y = html(0); expect(y).toContain(`<span class="btn primary">${common.names.resume}</span>`); for (const t of [words.low.hear, words.low.drill, words.begin]) expect(y).not.toContain(t);
  });
  it('名字下面一行：没练过的写练什么；练过的写学到哪种形，动词、形容词各写各的', () => {
    const both = (...ids: string[]) => { set.forms = box(...ids); const x = html(0); return [line(x, 'verb'), line(x, 'adj')]; }, none = [forms.line('verb', null), forms.line('adj', null)];
    expect(both()).toEqual(none); expect(both('読む/type', '読む/masu', '読む/te')).toEqual([forms.line('verb', 'te'), none[1]]);
    // 最近练的是形容词：动词那一条不能跟着变
    expect(both('読む/type', '読む/masu', '高い/a-nai', '高い/a-ta')).toEqual([forms.line('verb', 'masu'), forms.line('adj', 'a-ta')]); expect(both('高い/a-nai')).toEqual([none[0], forms.line('adj', 'a-nai')]);
  });
  it('开关关了：两条和「变形」都不出，那一条回到画下面、写回「先学这个」，别的一样不少', () => {
    const on = html(0); set.flags = { forms: false }; const x = html(0);
    expect(x).not.toContain('#/forms'); expect(heads(x)).toEqual(heads(on).slice(1)); expect(units(x)).toEqual(units(on)); expect(x.match(/data-main/g)).toHaveLength(1); order(x, '</header>', 'data-main', `<small>${words.begin}</small>`, `>${words.groups.number}</h2>`, common.names.mix);
  });
});
it('别的地方：还是一整片，照原来的先后，没有小标题，也没有变形', () => {
  for (const { no } of SCENES) { if (!no || soloIn(no)) continue; const x = html(no); expect(units(x), String(no)).toEqual(tilesOf(no)); expect(heads(x)).toEqual([]); expect(x).not.toContain('#/forms'); expect(x).not.toContain('pc-groups'); expect(x.indexOf('data-main')).toBeLessThan(x.indexOf('class="tiles')); expect(x).toContain(`<small>${words.begin}</small>`); expect(x.match(/class="tiles/g)).toHaveLength(1); }
});
