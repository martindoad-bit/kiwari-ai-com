import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { LONGS, SCENES, UNITS } from './content';
import { PICTURES, SAVED, sizeOf, soundsIn, splitLists } from './offline';

it('内容里所有的录音都算上：整段的、单句的、问法、示范；一样的只算一次', () => {
  expect([...soundsIn({ clips: [{ track: { path: 'full/1.mp3', starts: [0] }, lines: [{ recording: 'a.mp3' }, { recording: 'b.mp3' }] }], asks: [{ variants: [{ recording: 'a.mp3', reply: { recording: 'c.mp3' } }, { recording: '' }] }] })]).toEqual(['full/1.mp3', 'a.mp3', 'b.mp3', 'c.mp3']);
});
it('一共几段、多大：大场景连着长对话；一个都没挑就是全部', () => {
  const unit = sizeOf(['5.3']), scene = sizeOf(['5']), all = sizeOf([]);
  expect(unit.clips).toBeGreaterThanOrEqual(UNITS['5.3'].clips.length); expect(scene.clips).toBeGreaterThan(unit.clips);
  for (const s of SCENES) for (const p of [String(s.no), ...s.units]) expect(sizeOf([p]).kb, p).toBeGreaterThan(100);
  expect(all.kb).toBeGreaterThan(scene.kb * 5);
  // 几件事共用的录音只存一份，整个地方不会比一件一件加起来还大（长对话有整段录音，另算）
  expect(unit.kb).toBeLessThan(scene.kb);
});
it('仓库的名字，两边一样', () => { expect(fs.readFileSync('tools/sw.template.js', 'utf8')).toContain(`const SAVED = '${SAVED}'`); });
it('没网时要有的小图都带上了：代码里写死的、每件事的；都真有这个文件', () => {
  const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /(?<!\.test)\.(tsx?|css)$/.test(e.name) ? [`${d}/${e.name}`] : [])), src = files('src').map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const used = [...src.matchAll(/Pix name="([a-z0-9-]+)"|icon: '([a-z0-9-]+)'/g)].map((m) => `i-${m[1] ?? m[2]}.webp`), css = [...src.matchAll(/art\/((?:strip|s-|i-)[a-z0-9-]*\.webp)/g)].map((m) => m[1]).filter((f) => !f.startsWith('s-second-'));
  for (const f of [...used, ...css]) expect(PICTURES, f).toContain(f);
  if (fs.existsSync('site/art')) for (const f of PICTURES) expect(fs.existsSync(`site/art/${f}`), f).toBe(true);
});

describe('以前按老地方下载过的：有几件事换了地方以后', () => {
  const ROOT = 'http://x/', url = (f: string) => ROOT + f, json = (f: string) => JSON.parse(fs.readFileSync(`site/content/${f}.json`, 'utf8'));
  /** 浏览器的缓存仓库，够用就行 */
  const box = () => { const m = new Map<string, unknown>(); return { m, c: { match: async (u: string) => (m.has(u) ? { json: async () => m.get(u) } : undefined), put: async (u: string, r: Response) => { m.set(u, await r.json()); }, delete: async (u: string) => m.delete(u) } as unknown as Cache }; };
  const list = (m: Map<string, unknown>, p: string) => m.get(url(`saved/${p}.json`)) as { v: string; done: boolean; clips: number; all: number; ids?: string[]; files: string[] };
  /** 照分出来以前的样子存一份：役所九件事，加上串到它们的长对话 */
  const fill = (us: string[], from: string, ids = true, { m, c } = box()) => {
    const longs = (json('long') as { id: string }[]).filter((l) => LONGS.find((x) => x.id === l.id)!.units.some((u) => us.includes(u))), files = new Set<string>();
    for (const u of us) { m.set(url(`content/${u}.json?v=1`), json(u)); files.add(url(`content/${u}.json?v=1`)); for (const f of soundsIn(json(u))) files.add(url(`audio/${f}`)); }
    m.set(url('content/long.json?v=1'), json('long')); files.add(url('content/long.json?v=1')); for (const f of soundsIn(longs)) files.add(url(`audio/${f}`));
    const all = [...us.flatMap((u) => UNITS[u].clips.map((x) => x.id)), ...longs.map((l) => l.id)];
    m.set(url(`saved/${from}.json`), { v: '1', done: true, clips: all.length, all: all.length, files: [...files], ...(ids ? { ids: all } : {}) }); return { m, c, files };
  };
  beforeAll(() => { vi.stubGlobal('document', { baseURI: ROOT }); }); afterAll(() => vi.unstubAllGlobals());
  const OLD11 = ['11.1', '11.2', '11.3', '11.4', '11.5', '11.6', '11.7', '11.8', '11.9'];
  it('两份清单都是下好了的，一个文件都没丢；银行独有的只在银行那份里', async () => {
    for (const ids of [true, false]) {
      const { m, c, files } = fill(OLD11, '11', ids); await splitLists(c); const a = list(m, '11'), b = list(m, '16');
      expect([a.done, b.done]).toEqual([true, true]); expect(new Set([...a.files, ...b.files])).toEqual(files);
      expect(b.ids).toEqual(expect.arrayContaining([...UNITS['11.6'].clips, ...UNITS['11.8'].clips].map((x) => x.id))); expect(b.clips).toBe(b.all); if (ids) expect(a.ids!.some((x) => /^11\.[68]-/.test(x))).toBe(false);
      expect(b.files).toContain(url('content/11.6.json?v=1')); expect(a.files).not.toContain(url('content/11.6.json?v=1')); expect(a.files).toContain(url('content/11.1.json?v=1'));
      // 役所那份删掉，银行要用的都还在自己那份里
      for (const f of soundsIn([json('11.6'), json('11.8')])) expect(b.files).toContain(url(`audio/${f}`));
      const was = JSON.stringify([a, b]); await splitLists(c); expect(JSON.stringify([list(m, '11'), list(m, '16')])).toBe(was);
    }
  });
  it('存了一半的，存好的那几段照旧算；没下过的不会多出一份', async () => {
    const { m, c } = fill(OLD11, '11'), l = list(m, '11'); m.set(url('saved/11.json'), { ...l, done: false, ids: ['11.1-01', '11.6-01', '11.6-02'], clips: 3 }); await splitLists(c);
    expect([list(m, '11').ids, list(m, '16').ids, list(m, '16').done]).toEqual([['11.1-01'], ['11.6-01', '11.6-02'], false]); expect(list(m, '17')).toBeUndefined();
  });
  const OLD2 = ['2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '2.7', '2.8'], OLD9 = ['9.1', '9.2', '9.3', '9.4'];
  it('点喝的搬去居酒屋：两处都下过的，两处都还是下好了的', async () => {
    for (const ids of [true, false]) { const b = box(); fill(OLD2, '2', ids, b); fill(OLD9, '9', ids, b); await splitLists(b.c); const x = list(b.m, '2'), y = list(b.m, '9');
      expect([x.done, y.done, y.v]).toEqual([true, true, '1']); expect(y.ids).toContain('2.6-01'); expect(y.files).toContain(url('content/2.6.json?v=1')); expect(x.files).not.toContain(url('content/2.6.json?v=1')); for (const f of soundsIn(json('2.6'))) expect(y.files).toContain(url(`audio/${f}`)); }
  });
  it('只下过居酒屋的：点喝的还没有，算「有更新」，不说它在；只下过定食屋的：居酒屋有了这一件，还没下全', async () => {
    for (const ids of [true, false]) { const { m, c } = fill(OLD9, '9', ids); await splitLists(c); const y = list(m, '9'), was = JSON.stringify(y); expect([y.done, y.v]).toEqual([true, '']); expect(y.ids!.some((x) => x.startsWith('2.6-') || x === '2.L3')).toBe(false); expect(y.ids).toContain('9.1-01'); await splitLists(c); expect(JSON.stringify(list(m, '9'))).toBe(was); }
    const { m, c } = fill(OLD2, '2'); await splitLists(c); expect([list(m, '2').done, list(m, '9').done]).toEqual([true, false]); expect(list(m, '9').ids).toContain('2.6-01'); expect(list(m, '9').ids).not.toContain('9.1-01');
  });
  it('单独存过「买药」的，就是药店', async () => { const { m, c } = fill(['1.6'], '1.6'); await splitLists(c); expect(list(m, '1.6')).toBeUndefined(); expect(list(m, '17').done).toBe(true); });
});
