import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tiny } from '../engine';
import type { Clip, Line, Unit } from '../types';
import { bare } from './options';
import { CLOSE, CLOSE_SAY, sayPickOf, turnPickOf, type TurnPick } from './turn-pick';

const dir = new URL('../../site/content/', import.meta.url);
const units = readdirSync(dir).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Unit), at = (id: string) => units.find((u) => u.id === id)!;
/** 全部「你」的句子，光应声的除外 */
const all = units.flatMap((u) => u.clips.flatMap((c) => c.lines.flatMap((l, i) => (l.isMe && !tiny(l.ja) ? [{ u, c, l, i, id: `${c.id}/${i}`, r: turnPickOf(c, i, u, c.id) }] : [])))), got = all.filter((x): x is typeof x & { r: TurnPick } => !!x.r);
const wrong = (r: TurnPick) => r.opts.filter((o) => !o.right);
/** 拿一句单独成一段 */
const one = (u: string, ja: string, zh: string, more: Partial<Line> = {}) => { const c: Clip = { ...at(u).clips[0], id: `${u}-99`, lines: [{ speaker: '王', isMe: true, ja, zh, kana: ja, recording: '', ...more }] }; return turnPickOf(c, 0, at(u), 'a'); };

describe('真的每一句', () => {
  it('三句不重样，一句对，对的就是原句；日文、中文、读音都带着', () => {
    for (const { l, r, id } of got) {
      expect(r.opts, id).toHaveLength(3); expect(new Set(r.opts.map((o) => bare(o.text))).size, id).toBe(3); expect(new Set(r.opts.map((o) => bare(o.zh!))).size, id).toBe(3);
      expect(r.opts.filter((o) => o.right).map((o) => [o.text, o.zh, o.ruby]), id).toEqual([[l.ja, l.zh, l.ruby]]);
      for (const o of r.opts) expect(o.ja && !!o.zh && (!/\p{Script=Han}/u.test(o.text) || !!o.ruby), `${id} ${o.text}`).toBe(true);
    }
  });
  it('错的两句：同一件事里你会说的；不是一两个音的，不是「お願いします」这种什么都能答的；长短差不多', () => {
    const mine = new Map(units.map((u) => [u.id, new Set([...u.clips.flatMap((c) => c.lines.filter((l) => l.isMe)), ...u.say, ...u.asks.flatMap((a) => [...a.replies, ...a.variants.flatMap((v) => v.reply ?? [])])].map((p) => bare(p.ja)))]));
    for (const { u, l, r, id } of got) for (const o of wrong(r)) {
      expect(mine.get(u.id)!.has(bare(o.text)), `${id} ${o.text}`).toBe(true); expect(tiny(o.text) || /^(はい|あ|いえ|じゃあ|すみません)?(お願いします|大丈夫です|そうです|わかりました|それでお願いします|これです)$/.test(bare(o.text)), `${id} ${o.text}`).toBe(false);
      const n = [...bare(l.ja)].length; expect(Math.abs([...bare(o.text)].length - n), `${id} ${o.text}`).toBeLessThanOrEqual(Math.max(4, n * 0.4));
    }
  });
  it('题面在回绝，错的就不许也在回绝；题面在请他再说一遍，也一样', () => {
    for (const { l, r, id } of got) for (const o of wrong(r)) { if (/不用|不要|不需要/.test(l.zh)) expect(o.text, id).not.toMatch(/大丈夫です(?!か)|いらない|いりません|結構です/); if (/再说一|没听清/.test(l.zh)) expect(o.text, id).not.toMatch(/もう(一度|一回)(?!取|撮)|聞き取/); }
  });
  it('念出来挨着的那几对，不摆在一起', () => { for (const { l, r, id } of got) for (const o of wrong(r)) expect(CLOSE.some(([x, y]) => (x.test(l.ja) && y.test(o.text)) || (y.test(l.ja) && x.test(o.text))), `${id} ${o.text}`).toBe(false); });
  it('出得了的：九成七以上；每个地方都有九成', () => {
    const rate = (xs: typeof all) => xs.filter((x) => x.r).length / xs.length; expect(rate(all)).toBeGreaterThan(0.97);
    for (const s of new Set(all.map((x) => x.u.id.split('.')[0]))) expect(rate(all.filter((x) => x.u.id.split('.')[0] === s)), s).toBeGreaterThan(0.89);
  });
  it('错的是哪两句不跟着 seed 变，位置跟着变；对的三个位置都有', () => {
    for (const { u, c, i, r, id } of got.slice(0, 200)) { const x = turnPickOf(c, i, u, 'b')!; expect(x.opts.map((o) => o.text).sort(), id).toEqual(r.opts.map((o) => o.text).sort()); expect(turnPickOf(c, i, u, 'b')).toEqual(x); }
    for (const i of [0, 1, 2]) expect(got.filter((x) => x.r.opts[i].right).length / got.length).toBeGreaterThan(0.25);
  });
});

describe('不出的', () => {
  it('对方的话、光应一声的、只是「呃……」的、没有这一句的', () => {
    const c = at('1.1').clips[0]; expect(turnPickOf(c, c.lines.findIndex((l) => !l.isMe), at('1.1'), 'a')).toBeNull(); expect(turnPickOf(c, 99, at('1.1'), 'a')).toBeNull();
    expect(one('1.1', 'はい。', '好。')).toBeNull(); expect(one('1.2', 'えっと……', '呃……')).toBeNull();
  });
  it('中文说得比日文细的：「麻烦热一下」只说了お願いします', () => { expect(one('1.2', 'お願いします。', '麻烦热一下。')).toBeNull(); expect(one('1.2', 'お願いします。', '要，麻烦了。')).not.toBeNull(); });
  it('凑不齐三句的', () => expect(one('1.3', 'カードで払います。', '我刷卡。')).toBeNull());
});

describe('两个都对的不摆', () => {
  /** 这一句的错的，不许有 */
  const never = (u: string, ja: string, zh: string, ...no: RegExp[]) => { const r = one(u, ja, zh); expect(r, zh).not.toBeNull(); for (const o of wrong(r!)) for (const x of no) expect(o.text, zh).not.toMatch(x); };
  it('不用：いらないです、結構です、我带了，都是', () => never('1.1', '大丈夫です。', '不用。', /いらない|結構|持ってます|なしで/));
  it('要：带着「要」的都是', () => never('1.1', 'お願いします。', '要。', /お願いします|ください/));
  it('刷卡、Suica、交通卡，都是卡', () => { never('1.1', 'カードで。', '刷卡。', /Suica|交通系/); never('5.5', 'カードで払えますか？', '能刷卡吗？', /カードで/); });
  it('只对一半的：一句里有一截对得上', () => { never('1.1', 'あ、ないです。一枚お願いします。', '啊，没带。要一个。', /一枚/); never('7.4', 'まだ新宿です。電車が動かなくて。', '还在新宿，电车不动。', /電車が止まって/); });
  it('失礼します：告辞、坐下、再见，都是', () => never('7.7', 'ありがとうございました。失礼します。', '谢谢，那我先告辞了。', /失礼します/));
  it('谢他费心的，不拿别的谢来错', () => never('6.9', 'わざわざすみません。ありがとうございます。', '还让您特意送来。谢谢您。', /お気遣い/));
});

describe('念出来的表', () => { it('写的都还在（对话改了，回来再念一遍）', () => { const mine = units.flatMap((u) => [...u.clips.flatMap((c) => c.lines.filter((l) => l.isMe)), ...u.say, ...u.asks.flatMap((a) => a.replies)].map((p) => p.ja)); expect(CLOSE.flat().filter((x) => !mine.some((ja) => x.test(ja)))).toEqual([]); }); });

describe('sayPickOf：不靠对话，只凭一句话和它的中文', () => {
  /** 「你可以说」、各问的答法、各种问法自带的答法；停用的也跑，只要不抛错 */
  const said = units.flatMap((u) => [...u.say.map((p, i) => ({ u, p, id: `${u.id}-say/${i}`, off: false })), ...u.asks.flatMap((a) => [...a.replies.map((p, i) => ({ u, p, id: `${a.id}/r/${i}`, off: !!p.off })), ...a.variants.flatMap((v, i) => (v.reply ? [{ u, p: v.reply, id: `${a.id}/r/${100 + i}`, off: !!v.off }] : []))])]).map((x) => ({ ...x, r: sayPickOf(x.p, x.u, x.id) }));
  const out = said.filter((x): x is typeof x & { r: TurnPick } => !!x.r);
  it('跑遍：三句不重样，一句对，对的就是这一句；日文、中文、读音都带着', () => {
    for (const { p, r, id } of out) {
      expect(new Set(r.opts.map((o) => bare(o.text))).size, id).toBe(3); expect(new Set(r.opts.map((o) => bare(o.zh!))).size, id).toBe(3);
      expect(r.opts.filter((o) => o.right).map((o) => [o.text, o.zh, o.ruby]), id).toEqual([[p.ja, p.zh, p.ruby]]);
      for (const o of r.opts) expect(o.ja && !!o.zh && (!/\p{Script=Han}/u.test(o.text) || !!o.ruby), `${id} ${o.text}`).toBe(true);
    }
  });
  it('出得了的：光应一声的除外，九成八以上', () => { const xs = said.filter((x) => !x.off && !tiny(x.p.ja)); expect(xs.length).toBeGreaterThan(3000); expect(xs.filter((x) => x.r).length / xs.length).toBeGreaterThan(0.98); });
  it('念出来挨着的，两张表里的都不摆在一起', () => { for (const { p, r, id } of out) for (const o of wrong(r)) expect([...CLOSE, ...CLOSE_SAY].some(([x, y]) => (x.test(p.ja) && y.test(o.text)) || (y.test(p.ja) && x.test(o.text))), `${id} ${o.text}`).toBe(false); });
  it('跟 turnPickOf 走的是同一条路：同一句话放进对话里，不碰后来那张表的，三句一样', () => {
    const near = (a: string) => CLOSE_SAY.flat().some((x) => x.test(a)), on = (p: { off?: boolean } | null) => !!p && !p.off;
    for (const { u, p, r, id } of said) {
      if (near(p.ja)) continue;
      const is = (x: { ja: string }) => bare(x.ja) === bare(p.ja), asks = u.asks.filter((a) => a.replies.some((x) => on(x) && is(x)) || a.variants.some((v) => on(v) && v.reply && is(v.reply))).map((a) => a.id);
      const l: Line = { ...p, speaker: '王', isMe: true, recording: '', r: [...asks, ...u.clips.flatMap((c) => c.lines.flatMap((x) => (x.isMe && is(x) ? [x.r ?? []].flat() : [])))] };
      expect(turnPickOf({ ...u.clips[0], lines: [l] }, 0, u, id), id).toEqual(r);
    }
  });
  it('光应一声的、中文说得比日文细的，不出', () => { const p = (ja: string, zh: string) => sayPickOf({ ja, zh, kana: ja }, at('1.2'), 'a'); expect(p('はい。', '好。')).toBeNull(); expect(p('お願いします。', '麻烦热一下。')).toBeNull(); });
  it('后来那张表写的都还在（内容改了，回来再念一遍）', () => { const mine = [...said.map((x) => x.p.ja), ...all.map((x) => x.l.ja)]; expect(CLOSE_SAY.flat().filter((x) => !mine.some((ja) => x.test(ja)))).toEqual([]); });
});
