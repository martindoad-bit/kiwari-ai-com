import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { headOf } from '../engine';
import type { Clip, Unit } from '../types';
import { artOf, FOCUS, PEOPLE, SCENE_ART, UNIT_ART, unitArtOf, written } from './art';
import { faceOf, homeOf, picOf, plain, voiceOf } from './cast';
import { ANYONE, BEASTS, CALM, FACES, GRAVE, NEARBY, ODD, PLAIN, THINGS, USUAL } from './faces';
import { clipArt } from './index';
import { thing } from './things';

const read = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../../site/content/${f}`, import.meta.url), 'utf8')) as T;
const units = readdirSync(new URL('../../site/content/', import.meta.url)).filter((f) => /^\d+\.\d+\.json$/.test(f)).map((f) => read<Unit>(f));
const clips = units.flatMap((u) => u.clips), by = new Map(clips.map((c) => [c.id, c]));
const pic = (n: string) => existsSync(new URL(`../../site/art/${n}.webp`, import.meta.url));
/** 有男女之分的脸。不在里面的是动物、玩偶、孩子：配哪种声音都行 */
const SEX: Record<string, 'f' | 'm'> = { qiang: 'm', colleague: 'm', driver: 'm', 'driver-calm': 'm', caretaker: 'm', director: 'm', friend: 'f', grandma: 'f', grocer: 'f', station: 'f', doctor: 'm', rabbit: 'f' };
const sexOf = (face: string): 'f' | 'm' | undefined => SEX[face] ?? (/-([fm])$/.exec(face)?.[1] as 'f' | 'm' | undefined);
const ANIMAL = 'otter tanuki bear cat calico puppy sparrow doctor rabbit huahua ting wen'.split(' ');
const people = (c: Clip) => [...new Map(c.lines.filter((l) => !l.isMe).map((l) => [l.speaker, l]))];

describe('画', () => {
  it('写到的段落都在，图都有，一段不写两张', () => {
    for (const id of [...written.one.keys(), ...[...written.whole.values()].flatMap((w) => [...w.but])]) expect(headOf(id), id).toBeTruthy();
    for (const u of written.whole.keys()) expect(UNITS[u], u).toBeTruthy();
    for (const a of new Set([...written.one.values(), ...[...written.whole.values()].map((w) => w.art), ...Object.values(SCENE_ART)])) expect(pic(a), a).toBe(true);
    for (const [id] of written.one) { const w = written.whole.get(unitOf(id)); expect(w && !w.but.has(id), id).toBeFalsy(); }
  });
  it('晚上的超市、公交车、电话里的不放', () => {
    for (const id of ['1.1-07', '4.4-10', '11.8-03', '13.6-07', '10.1-01', '4.3-01', '1.6-02', '6.3-09']) expect(clipArt({ id }), id).toBeNull();
    // 超市原来一律不放：那时候只有便利店的画，地点对不上。现在有超市收银的画（大白天）：常去的超市（1.1-37，没说是晚上）放它；晚上去的（1.1-07）还是不放
    expect(clipArt({ id: '1.1-37' })).toBe('./art/p-supermarket.webp');
    // 寄东西：在便利店寄的是便利店，在邮局寄的是邮局，那件事最上面是邮局，不是一栋住宅
    expect([clipArt({ id: '6.3-01' }), clipArt({ id: '6.3-02' }), unitArtOf('6.3'), unitArtOf('1.6'), unitArtOf('11.6'), unitArtOf('6.1')]).toEqual(['./art/p-store.webp', './art/p-post.webp', 'p-post', 'p-pharmacy', 'p-bank', 's-locals-delivery']);
    expect(clipArt({ id: '1.1-02' })).toBe('./art/p-store.webp');
    expect(clipArt({ id: '2.2-04' })).toBe('./art/p-diner.webp');
  });
  it('画里有人的，气泡旁边就是画里那个人', () => {
    for (const c of clips) {
      const who = PEOPLE[artOf(c.id) ?? '']; if (!who) { expect(artOf(c.id) ?? '', c.id).not.toMatch(/^s-/); continue; }
      expect(plain(c.id), c.id).toBe(false);
      const faces = new Set(c.lines.map((l) => faceOf(c, l)));
      if (artOf(c.id) === 's-locals-sick') { expect(faces.has('huahua'), c.id).toBe(true); expect(c.scene, c.id).toMatch(/发烧|烧到/); expect(c.scene, c.id).toContain('打电话'); } // 电话那头的人不在画里
      else expect([...faces].sort(), c.id).toEqual([...who].sort());
    }
  });
  it('每件事都有画。画里有人的，自己的对话里也用着：下载的时候才带得上；出事的没有人', () => {
    for (const u of units) {
      const a = unitArtOf(u.id)!; expect(pic(a), `${u.id} ${a}`).toBe(true);
      expect(a === SCENE_ART[UNITS[u.id].scene] || u.clips.some((c) => artOf(c.id) === a), `${u.id} ${a}`).toBe(true);
      if (PEOPLE[a]) expect(plain(u.id), u.id).toBe(false);
    }
    for (const u of Object.keys(UNIT_ART)) expect(UNITS[u], u).toBeTruthy(); for (const a of [...Object.keys(FOCUS), ...Object.keys(PEOPLE)]) expect(pic(a), a).toBe(true);
  });
  it('长对话一路都在一处才放', () => { for (const l of LONGS) { const a = clipArt(l); if (a) expect(new Set(l.parts!.map(artOf)).size, l.id).toBe(1); } });
});

describe('头像', () => {
  const rules = [...FACES, ...GRAVE, ...BEASTS], every = [...rules.flatMap((r) => r.face.split(' ')), ...[ANYONE, NEARBY].flatMap((x) => Object.values(x).flatMap((s) => s.split(' '))), 'you', 'huahua'];
  it('写到的脸、物件都有图，段落都在', () => {
    for (const f of new Set(every)) expect(pic(`f-${f}`), f).toBe(true); for (const x of THINGS) { expect(pic(x.pic), x.pic).toBe(true); expect(x.pic, x.pic).toMatch(/^i-/); }
    for (const x of [...rules, ...THINGS].flatMap((r) => r.at?.split(' ') ?? [])) expect(x.includes('-') ? by.has(x) : x.includes('.') ? UNITS[x] : SCENES.some((s) => String(s.no) === x), x).toBeTruthy();
    for (const x of ODD) expect(by.has(x), x).toBe(true);
    for (const x of PLAIN) expect(x.includes('-') ? by.has(x) : x.includes('.') ? UNITS[x] : SCENES.some((s) => String(s.no) === x), x).toBeTruthy();
  });
  it('人说话就有脸：每一段、每一个人，要么是一张脸，要么是机器、广播、电话那头的物件。拿房间照片切的一块不算脸', () => {
    // 只有这些能用物件。田中、铃木是陌生电话里打来的；「对方」只有电话里的
    const NOT = /^(收银机|机器语音|ATM语音|自动语音|叫号|火灾报警器|电视|(店内|防灾|馆内|车内|车站)?广播|车内广播（英语）|(119)?接线员|咨询员|管理中心|燃气公司|保险公司|打电话的人)$/;
    for (const c of clips) for (const [who, l] of people(c)) {
      const p = picOf(c, l), name = who.replace(/\s/g, ''); expect(p, `${c.id} ${who}`).toMatch(/^[fi]-[a-z-]+$/); expect(pic(p), `${c.id} ${who} ${p}`).toBe(true);
      if (p.startsWith('i-') && !NOT.test(name)) { expect(name, `${c.id} ${who} ${p}`).toMatch(/^(对方|田中|铃木|开锁师傅)$/); expect(c.scene, `${c.id} ${who}`).toMatch(/电话|手机响|拨|号码打来|上网/); }
    }
  });
  it('男声不配女的脸，女声不配男的脸', () => {
    for (const c of clips) for (const [who, l] of people(c)) { const f = faceOf(c, l), s = f && sexOf(f), v = voiceOf(c.id, who); if (s && !(ODD.has(c.id) && ANIMAL.includes(f)) && !(!v && plain(c.id))) expect(v, `${c.id} ${who} ${f}`).toBe(s); }
  });
  it('一段里两个人不是同一张；你和对方也不是', () => {
    for (const c of clips) { const xs = [...people(c).map(([, l]) => picOf(c, l)), ...c.lines.filter((l) => l.isMe).slice(0, 1).map((l) => picOf(c, l))]; expect(new Set(xs).size, `${c.id} ${xs}`).toBe(xs.length); }
  });
  it('出事、报警的：没有动物、玩偶，都是平静的脸；看病的照平常', () => {
    for (const c of clips.filter((x) => plain(x.id))) for (const l of c.lines) { const f = faceOf(c, l); if (f) expect(CALM.has(f), `${c.id} ${l.speaker} ${f}`).toBe(true); }
    for (const f of CALM) expect(ANIMAL, f).not.toContain(f);
    const at = (id: string, me: boolean) => { const c = by.get(id)!; return picOf(c, c.lines.find((l) => !!l.isMe === me)!); };
    expect([at('5.3-01', false), at('5.3-01', true), at('5.3-12', false), at('7.4-01', true), at('8.2-01', false), at('8.2-03', false), at('8.2-01', true)]).toEqual(['f-doctor', 'f-huahua', 'f-rabbit', 'f-huahua', 'f-police-f', 'f-police-m', 'f-you']);
  });
  it('火灾报警器是天花板上那只喇叭：路上的三角警示牌（i-warning）是交通事故的，不当气泡用', () => {
    const c = by.get('8.5-14')!; expect(picOf(c, c.lines.find((l) => l.speaker === '火灾报警器')!)).toBe('i-speaker');
    for (const x of THINGS) expect(x.pic, x.who).not.toBe('i-warning');
  });
  it('最上面摆小图的，气泡旁边不是同一张小图', () => {
    for (const c of clips) if (!clipArt(c)) for (const [who, l] of people(c)) expect(picOf(c, l), `${c.id} ${who}`).not.toBe(`i-${thing(unitOf(c.id)).icon}`);
  });
  it('长对话的每一句，照它本来那段配', () => {
    for (const c of read<Clip[]>('long.json')) for (const l of c.lines) { const p = picOf(c, l), home = homeOf(c, l); expect(by.has(home), `${c.id} ${home}`).toBe(true); expect(pic(p), `${c.id} ${l.speaker} ${p}`).toBe(true); const o = by.get(home)!, same = o.lines.find((x) => x.speaker === l.speaker && !x.isMe); if (!l.isMe && same) expect(p, `${c.id} ${home} ${l.speaker}`).toBe(picOf(o, same)); }
  });
  it('没写是谁说的（复习里换过的说法），用这件事里最常见的那位', () => {
    const want: Record<string, string> = {};
    for (const u of units) { const n = new Map<string, number>(); for (const c of u.clips) for (const [, l] of people(c)) { const p = picOf(c, l).replace(/^f-/, ''); n.set(p, (n.get(p) ?? 0) + 1); } const top = [...n].sort((a, b) => b[1] - a[1])[0]; if (top) want[u.id] = top[0]; }
    if (process.env.SHOW) console.log(Object.entries(want).map(([k, v]) => `'${k}': '${v}'`).join(', '));
    expect(USUAL).toEqual(want);
    const blank = { id: '1.1-Q1', title: '', scene: '', lines: [] } as unknown as Clip; expect(picOf(blank, { speaker: '', isMe: false } as Clip['lines'][0])).toBe(`f-${want['1.1']}`);
  });
});
