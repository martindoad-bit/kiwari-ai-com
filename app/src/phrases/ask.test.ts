/** 200 句真的内容，每一种问法都出一遍：四个里只有一个对、挖的空填得回去、拼得回原句；哪天问哪样 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Grade, Mem, MemBox } from '../store';
import { again, ask, learn } from './ask';
import type { Line, Phrases } from './data';
import type { All } from './plan';
import { BLANK, type Q } from './q';
import { LOOSE } from './tables';
import { bare } from './text';

const all = JSON.parse(readFileSync('../content/phrases.json', 'utf8')) as Phrases, lines = Object.values(all.lines), ids = (side: Line['side']) => lines.filter((l) => l.side === side).map((l) => l.id);
/** 一天一回，答成这几档 */
const mem = (gs: Grade[]): Mem => ({ s: 3, d: 5, due: 9, last: gs.length, from: 1, n: gs.length, tries: gs.map((g, i) => ({ day: i + 1, g, k: '' })) });
const box = (id: string, gs: Grade[]): MemBox => ({ items: gs.length ? { [id]: mem(gs) } : {}, set: { words: 10, lines: 5 } });
const good = (n: number): Grade[] => Array.from({ length: n }, () => 3);
const at = (id: string, gs: Grade[], a: All = all, quiet = false) => ask(id, a, box(id, gs), 'x', { quiet })!;
/** 一道题站不站得住 */
function sound(q: Q): string[] {
  const bad: string[] = [], say = (ok: boolean, why: string) => { if (!ok) bad.push(`${q.id} ${q.k} ${why}`); };
  say(!!q.ask, '没有问的话');
  if (q.form === 'pick') {
    const xs = q.opts!.map((o) => bare(o.zh && !o.ja ? o.zh : o.ja!)); say(q.opts!.filter((o) => o.right).length === 1, '对的不是一个'); say(new Set(xs).size === xs.length, '有两个一样'); say(xs.length === (q.k === 'back' ? 3 : 4), `${xs.length} 个选项`);
  } else { const l = all.lines[q.id]; say(l.blocks.every((b) => q.blocks!.includes(b)) && l.blocks.join('') === l.ja, '拼不回原句'); say(new Set(q.blocks).size === new Set(l.blocks).size + q.blocks!.length - l.blocks.length, '混进去的跟原来的一样'); }
  if (q.k === 'gap') { const right = q.opts!.find((o) => o.right)!.ja!; say(q.text!.ja.split(BLANK).length === 2 && q.text!.ja.replace(BLANK, right) === q.hear!.ja, '填不回去'); say(!q.zh, '露了中文'); if (q.text!.ruby) say(q.text!.ruby.split(BLANK).length === 2, '标音里没挖'); }
  if (q.k === 'pick' || q.k === 'build' || q.k === 'say') say(!q.hear && !!q.zh, '他要说的，先放了声音'); else say(!!q.hear, '没有声音');
  return bad;
}

describe('200 句，每种问法', () => {
  it('学的当天、复习一到九回、答错换的，都站得住', () => {
    const bad = lines.flatMap((l) => [...learn([l.id], all, 'a'), ...Array.from({ length: 9 }, (_, n) => at(l.id, good(n + 1)))].flatMap((q) => [...sound(q), ...sound(again(q, all, 'b')!)])); expect(bad).toEqual([]);
  });
  it('看中文选日文：错的三个是同一边的，问的配问的；一组里够的，都从这一组拿', () => {
    for (const id of ids('me')) {
      const g = all.groups.find((x) => x.lines.includes(id))!, near = g.lines.filter((x) => all.lines[x].side === 'me' && x !== id).map((x) => all.lines[x].ja), got = learn([id], all, 'a')[0].opts!.filter((o) => !o.right).map((o) => o.ja!);
      expect(got.every((ja) => lines.some((l) => l.ja === ja && l.side === 'me')), id).toBe(true); expect(got.filter((ja) => near.includes(ja)).length, id).toBe(Math.min(3, near.length - (id === 's:11-01' || id === 's:11-10' ? 1 : 0) >= 3 ? 3 : near.length));
    }
  });
  it('也说得通的不摆出来、不混进去；这几句的稿子还在', () => {
    const zh = (id: string) => learn([id], all, 'a')[0].opts!.map((o) => o.ja); expect(zh('s:11-10')).not.toContain(all.lines['s:11-01'].ja); expect(zh('s:11-01')).not.toContain(all.lines['s:11-10'].ja);
    for (const [id, xs] of Object.entries(LOOSE)) { const l = all.lines[id]; expect(xs.every((x) => l.gap.opts.slice(1).includes(x)), id).toBe(true); for (const s of ['a', 'b', 'c', 'd']) expect(ask(id, all, box(id, good(1)), s)!.blocks!.filter((b) => !l.blocks.includes(b)).some((b) => xs.some((x) => b === l.blocks.find((y) => y.includes(l.gap.ja))!.replace(l.gap.ja, x))), id).toBe(false); }
  });
  it('他要说的一百句，稿子跟念的那天一样。不一样了：把改过的句子混进去的块、同一组的别的句子再念一遍，看中文是不是也说得通，改 tables.ts 的 LOOSE、SAME，再换这个印', () => {
    expect(createHash('sha256').update(all.groups.map((g) => g.lines.filter((id) => all.lines[id].side === 'me').map((id) => { const l = all.lines[id]; return [id, l.ja, l.zh, l.blocks.join('|'), l.gap.opts.join('|')].join(); }).join()).join()).digest('hex').slice(0, 8)).toBe('b84fb8a7');
  });
  it('对的不老在一个位置', () => { const n = [0, 0, 0, 0]; for (const id of ids('them')) n[learn([id], all, 'a')[0].opts!.findIndex((o) => o.right)]++; expect(Math.min(...n)).toBeGreaterThan(12); });
});

describe('哪天问哪样', () => {
  const [them, lone] = [lines.find((l) => l.back)!.id, lines.find((l) => l.side === 'them' && !l.back)!.id], me = ids('me')[0], ks = (id: string, n: number) => Array.from({ length: n }, (_, i) => at(id, good(i + 1)).k);
  it('学的当天问两样，最容易的在前；五句一轮，回头再问第二样', () => {
    expect(learn([them, me], all, 'a').map((q) => q.k)).toEqual(['mean', 'pick', 'gap', 'build']); const ten = learn(ids('them').slice(0, 10), all, 'a'); expect(ten).toHaveLength(20);
    expect(ten.map((q) => q.k).join()).toBe([...good(5).map(() => 'mean'), ...good(5).map(() => 'gap'), ...good(5).map(() => 'mean'), ...good(5).map(() => 'gap')].join());
  });
  it('一直答对：提示一回比一回少，最后轮着来', () => { expect(ks(them, 6)).toEqual(['gap', 'back', 'mean', 'gap', 'back', 'mean']); expect(ks(lone, 4)).toEqual(['gap', 'mean', 'gap', 'mean']); expect(ks(me, 7)).toEqual(['build', 'say', 'say', 'build', 'say', 'say', 'build']); });
  it('学的当天补空标读音、拼句不多不少；复习的时候不标了、混进别的块', () => {
    const [a, b] = [learn([them], all, 'a')[1], at(them, [3])]; expect(a.opts!.some((o) => o.ruby)).toBe(true); expect(b.opts!.some((o) => o.ruby)).toBe(false); expect(b.opts!.map((o) => o.full)).toEqual(b.opts!.map((o) => { const x = a.opts!.find((y) => y.ja === o.ja)!; return x.ruby && { ja: x.ja, ruby: x.ruby }; }));
    expect(learn([me], all, 'a')[1].blocks).toEqual(all.lines[me].blocks); expect(at(me, [3]).blocks).toHaveLength(all.lines[me].blocks.length + 2);
  });
  it('模糊的原地再来，错了往下掉，到了顶又错的从第三级来', () => { expect(at(them, [1]).k).toBe('mean'); expect(at(them, [2]).opts!.some((o) => o.ruby)).toBe(true); expect(at(me, [3, 3]).k).toBe('say'); expect(at(me, [3, 3, 2]).k).toBe('say'); expect(at(me, [3, 3, 1]).k).toBe('build'); expect(at(me, [3, 1, 1]).k).toBe('pick'); });
  it('学的那天头一样对了、后一样错了模糊了：下回还从后一样来，提示不减', () => {
    const day1 = (id: string, a: Grade, b: Grade) => ask(id, all, { items: { [id]: { ...mem([a]), tries: [{ day: 1, g: a, k: '' }, { day: 1, g: b, k: '' }] } }, set: { words: 10, lines: 5 } }, 'x')!;
    for (const g of [1, 2] as const) { expect(day1(them, 3, g).k).toBe('gap'); expect(day1(them, 3, g).opts!.some((o) => o.ruby)).toBe(true); expect(day1(me, 3, g).blocks).toEqual(all.lines[me].blocks); } expect(day1(them, 2, 1).k).toBe('mean'); expect(day1(me, 2, 1).k).toBe('pick');
  });
  it('不方便出声的，说出来换成拼句', () => { expect(at(me, [3, 3], all, true)).toMatchObject({ k: 'build', form: 'build' }); expect(at(me, [3, 3]).blocks!.length).toBeGreaterThan(2); });
  it('答错了换个问法，往容易的换；没有这一句是 null', () => { expect(['back', 'gap', 'mean'].map((k) => again({ id: them, k }, all, 'x')!.k)).toEqual(['gap', 'mean', 'gap']); expect(['say', 'build', 'pick'].map((k) => again({ id: me, k }, all, 'x')!.k)).toEqual(['build', 'pick', 'build']); expect(ask('l:9.9-99/0', all, box('', []), 'x')).toBeNull(); expect(again({ id: them, k: '' }, all, 'x')).toBeNull(); });
  it('自己收来的：意思、补空轮着来；空猜得出来的，会不会只看听意思；只有一样的只问那样', () => {
    const l = { id: 'l:1.1-01/0', ja: '月曜日に来ます。', zh: '星期一来。', kana: 'げつようびにきます。', not: ['在三楼。', '要两份。', '请稍等。'] }, gap = { ja: '月曜日', opts: ['月曜日', '火曜日', '木曜日', '土曜日'], ruby: ['{月曜日|げつようび}', '{火曜日|かようび}', '{木曜日|もくようび}', '{土曜日|どようび}'] };
    const own = (h: object): All => ({ ...all, own: { lines: { [l.id]: { ...l, ...h } }, due: [l.id], cant: [], away: [] } }), run = (h: object) => [0, 1, 2, 3, 4, 5].map((n) => at(l.id, good(n), own(h)).k).join();
    expect(run({ gap: { ...gap, sure: true } })).toBe('mean,gap,gap,mean,gap,mean'); expect(run({ gap })).toBe('mean,gap,mean,mean,mean,mean'); expect(run({})).toBe('mean,mean,mean,mean,mean,mean'); expect(run({ not: [], gap })).toBe('gap,gap,gap,gap,gap,gap');
    expect(again(at(l.id, [], own({ gap })), own({ gap }), 'y')!.k).toBe('gap'); expect(again(at(l.id, [], own({})), own({}), 'y')!.k).toBe('mean');
  });
});
