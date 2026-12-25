import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Clip, Unit } from '../types';
import { faceOf, homeOf, plain, voiceOf } from './cast';
import { ANYONE, BEASTS, CALM, FACES, GRAVE, NEARBY, USUAL } from './faces';

const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../../site/content/${f}`, import.meta.url), 'utf8')) as T;
const units = readdirSync(new URL('../../site/content/', import.meta.url)).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => read<Unit>(f));
const clips = units.flatMap((u) => u.clips), longs = read<Clip[]>('long.json');
const art = new URL('../../site/art/', import.meta.url);
/** 美术包 v3 交的正式的九位（tools/make-faces.py 的 REAL）：平常用，嘴角带一点笑 */
const V3 = 'reception-f chief-m clerk-m clerk-f counter-m counter-f client-m client-f station-m'.split(' ');
const faces = (rs: { face: string }[]) => rs.flatMap((r) => r.face.split(' ')), list = (x: Record<string, string>) => Object.values(x).flatMap((s) => s.split(' '));
/** 每一句：在哪段、谁、哪张脸。长对话照它本来那段算 */
const said = [...clips, ...longs].flatMap((c) => c.lines.filter((l) => !l.isMe).map((l) => ({ at: homeOf(c, l), who: l.speaker, face: faceOf(c, l) })));

describe('正式的九位，和出事的段落', () => {
  it('美术交代的「紧急场景不要自动替换」：出事的段落里没有那九张，出事的规则里也没写', () => {
    for (const f of V3) { expect(CALM.has(f), f).toBe(false); expect([...faces(GRAVE), ...list(NEARBY)], f).not.toContain(f); }
    for (const x of said) if (plain(x.at) && x.face) expect(V3, `${x.at} ${x.who} ${x.face}`).not.toContain(x.face);
    // 平常的段落照用，九张都用得上
    expect(new Set(said.filter((x) => !plain(x.at)).map((x) => x.face)).size).toBeGreaterThan(40); for (const f of V3) expect(said.some((x) => x.face === f && !plain(x.at)), f).toBe(true);
  });
  it('名字-calm 是出事时用的那一张：只在出事的段落里；平常的规则、没写是谁的那张里没有', () => {
    const calm = [...CALM].filter((f) => f.endsWith('-calm')); expect(calm.length).toBeGreaterThanOrEqual(8);
    for (const f of [...faces(FACES), ...faces(BEASTS), ...list(ANYONE)]) expect(f, f).not.toMatch(/-calm$/);
    for (const x of said) if (x.face?.endsWith('-calm')) { expect(plain(x.at), `${x.at} ${x.who} ${x.face}`).toBe(true); expect(CALM.has(x.face), x.face).toBe(true); }
    for (const [u, f] of Object.entries(USUAL)) if (f.endsWith('-calm')) expect(plain(u), u).toBe(true);
    // 出事的规则里写到的，都是 CALM 里的
    for (const f of [...faces(GRAVE), ...list(NEARBY)]) expect(CALM.has(f), f).toBe(true);
  });
  it('名字-calm 跟平常那张是同一个人：平常那张在，男声女声照样对得上', () => {
    for (const f of [...CALM].filter((x) => x.endsWith('-calm'))) expect(faces(FACES), f).toContain(f.slice(0, -5));
    for (const x of said) { const sex = /-([fm])-calm$/.exec(x.face ?? '')?.[1], v = voiceOf(x.at, x.who); if (sex && v) expect(v, `${x.at} ${x.who} ${x.face}`).toBe(sex); }
  });
  it('每张脸都是 96 见方、透明底的 webp', () => {
    const fs = readdirSync(art).filter((f) => /^f-.*\.webp$/.test(f)); expect(fs.length).toBeGreaterThanOrEqual(60);
    for (const f of fs) { const b = readFileSync(new URL(f, art)); expect([b.toString('latin1', 0, 4), b.toString('latin1', 8, 16), b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1, (b[20] & 0x10) > 0], f).toEqual(['RIFF', 'WEBPVP8X', 96, 96, true]); }
    for (const f of [...V3, ...CALM]) expect(fs, f).toContain(`f-${f}.webp`);
  });
});
