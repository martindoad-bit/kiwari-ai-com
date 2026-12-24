import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { headOf } from '../engine';
import type { Clip, Unit } from '../types';
import { artOf, SCENE_ART, written } from './art';
import { faceOf, homeOf, plain, voiceOf } from './cast';
import { FACES, iconOf, ODD, PLAIN } from './faces';
import { clipArt } from './index';

const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../../site/content/${f}`, import.meta.url), 'utf8')) as T;
const units = readdirSync(new URL('../../site/content/', import.meta.url)).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => read<Unit>(f));
const clips = units.flatMap((u) => u.clips), by = new Map(clips.map((c) => [c.id, c]));
const pic = (n: string) => existsSync(new URL(`../../site/art/${n}.webp`, import.meta.url));
/** 有男女之分的脸 */
const SEX: Record<string, 'f' | 'm'> = { qiang: 'm', colleague: 'm', driver: 'm', caretaker: 'm', friend: 'f', grandma: 'f', grocer: 'f', station: 'f', calico: 'f' };

describe('画', () => {
  it('写到的段落都在，图都有，一段不写两张', () => {
    for (const id of [...written.one.keys(), ...[...written.whole.values()].flatMap((w) => [...w.but])]) expect(headOf(id), id).toBeTruthy();
    for (const u of written.whole.keys()) expect(UNITS[u], u).toBeTruthy();
    for (const a of new Set([...written.one.values(), ...[...written.whole.values()].map((w) => w.art), ...Object.values(SCENE_ART)])) expect(pic(a), a).toBe(true);
    for (const [id] of written.one) { const w = written.whole.get(unitOf(id)); expect(w && !w.but.has(id), id).toBeFalsy(); }
  });
  it('超市、公交车、电话里的不放', () => {
    for (const id of ['1.1-07', '1.1-37', '4.4-10', '11.8-03', '13.6-07', '10.1-01', '4.3-01', '5.6-01']) expect(clipArt({ id }), id).toBeNull();
    expect(clipArt({ id: '1.1-01' })).toBe('./art/p-store.webp');
    expect(clipArt({ id: '2.2-01' })).toBe('./art/p-diner.webp');
  });
  it('长对话一路都在一处才放', () => { for (const l of LONGS) { const a = clipArt(l); if (a) expect(new Set(l.parts!.map(artOf)).size, l.id).toBe(1); } });
});

describe('头像', () => {
  it('规则里的脸都有图；特例都在', () => {
    for (const r of FACES) { if (r.face) expect(pic(`f-${r.face}`), r.face).toBe(true); for (const x of r.at?.split(' ') ?? []) expect(x.includes('-') ? by.has(x) : x.includes('.') ? UNITS[x] : SCENES.some((s) => String(s.no) === x), x).toBeTruthy(); }
    for (const x of ODD) expect(by.has(x), x).toBe(true);
    for (const x of PLAIN) expect(x.includes('-') ? by.has(x) : x.includes('.') ? UNITS[x] : SCENES.some((s) => String(s.no) === x), x).toBeTruthy();
  });
  it('声音和样子不打架', () => {
    for (const c of clips) for (const l of c.lines) { if (l.isMe) continue; const f = faceOf(c, l), v = voiceOf(c.id, l.speaker); if (f && SEX[f]) expect(v, `${c.id} ${l.speaker} ${f}`).toBe(SEX[f]); }
  });
  it('一段里不会两个人一张脸；看病、出事的一张都不放', () => {
    for (const c of clips) {
      const m = new Map<string, string>();
      for (const l of c.lines) { const f = faceOf(c, l); if (!f) continue; expect(plain(c.id), c.id).toBe(false); const who = l.isMe ? '你' : l.speaker; expect(m.get(f) ?? who, `${c.id} ${f}`).toBe(who); m.set(f, who); }
    }
    expect(faceOf(by.get('5.3-01')!, by.get('5.3-01')!.lines[0])).toBeUndefined();
  });
  it('长对话的每一句，照它本来那段配', () => {
    for (const c of read<Clip[]>('long.json')) for (const l of c.lines) { const f = faceOf(c, l), home = homeOf(c, l); expect(by.has(home), `${c.id} ${home}`).toBe(true); if (f && SEX[f] && !l.isMe) expect(voiceOf(home, l.speaker), `${c.id} ${l.speaker}`).toBe(SEX[f]); }
  });
  it('数一数', () => {
    const face = new Map<string, number>(), none = new Map<string, number>(); let n = 0, art = 0;
    for (const c of clips) { if (artOf(c.id)) art++; for (const s of new Set(c.lines.filter((l) => !l.isMe).map((l) => l.speaker))) { n++; const f = faceOf(c, c.lines.find((l) => l.speaker === s && !l.isMe)!); if (f) face.set(f, (face.get(f) ?? 0) + 1); else if (!iconOf(s)) none.set(s, (none.get(s) ?? 0) + 1); } }
    const had = [...face.values()].reduce((a, b) => a + b, 0);
    if (process.env.SHOW) console.log(`${had}/${n} 有脸`, Object.fromEntries(face), '\n首字：', Object.fromEntries(none), `\n有画 ${art}/${clips.length}`);
    expect(had).toBeGreaterThan(n * .3);
  });
});
