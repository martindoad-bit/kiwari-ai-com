import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LONGS, SCENES, UNITS, unitOf } from '../content';
import { headOf } from '../engine';
import type { Clip, Unit } from '../types';
import { artOf, FOCUS, LONG_ART, PEOPLE, SCENE_ART, UNIT_ART, unitArtOf, written } from './art';
import { faceOf, homeOf, picOf, plain, voiceOf } from './cast';
import { ANYONE, bare, BEASTS, CALM, FACES, GRAVE, NEARBY, ODD, PLAIN, THINGS, USUAL, WRITTEN } from './faces';
import { clipArt } from './index';
import { spotOf, thing } from './things';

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
  it('长对话一路都在一处才放', () => { for (const l of LONGS) { const a = clipArt(l); if (a && l.parts?.length) expect(new Set(l.parts.map(artOf)).size, l.id).toBe(1); else if (a) expect(a, l.id).toBe(`./art/${LONG_ART[l.id]}.webp`); } });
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
  it('接起来的长对话，每一句照它本来那段配（新写的 x.L51 起没有本来那段，在下面单查）', () => {
    for (const c of read<Clip[]>('long.json').filter((x) => !WRITTEN[x.id])) for (const l of c.lines) { const p = picOf(c, l), home = homeOf(c, l); expect(by.has(home), `${c.id} ${home}`).toBe(true); expect(pic(p), `${c.id} ${l.speaker} ${p}`).toBe(true); const o = by.get(home)!, same = o.lines.find((x) => x.speaker === l.speaker && !x.isMe); if (!l.isMe && same) expect(p, `${c.id} ${home} ${l.speaker}`).toBe(picOf(o, same)); }
  });
  it('没写是谁说的（复习里换过的说法），用这件事里最常见的那位', () => {
    const want: Record<string, string> = {};
    for (const u of units) { const n = new Map<string, number>(); for (const c of u.clips) for (const [, l] of people(c)) { const p = picOf(c, l).replace(/^f-/, ''); n.set(p, (n.get(p) ?? 0) + 1); } const top = [...n].sort((a, b) => b[1] - a[1])[0]; if (top) want[u.id] = top[0]; }
    if (process.env.SHOW) console.log(Object.entries(want).map(([k, v]) => `'${k}': '${v}'`).join(', '));
    expect(USUAL).toEqual(want);
    const blank = { id: '1.1-Q1', title: '', scene: '', lines: [] } as unknown as Clip; expect(picOf(blank, { speaker: '', isMe: false } as Clip['lines'][0])).toBe(`f-${want['1.1']}`);
  });
});

/** 新写的长对话（tools/long-new.json）。没有录音的还不进目录，所以直接拿稿子拼成页面上收到的样子：名字换成中文，隔开的几截编号是空的（tools/long-new.mjs 就是这么交的） */
describe('新写的长对话', () => {
  interface Draft { id: string; unit: string; scene_no: number; scene: string; lines: { speaker: string; isMe: boolean; ja: string; gap?: string }[] }
  const tool = (f: string) => new URL(`../../tools/${f}`, import.meta.url), json = <T,>(f: string) => JSON.parse(readFileSync(tool(f), 'utf8')) as T;
  const drafts = json<Draft[]>('long-new.json'), zh = json<Record<string, string>>('speakers.json');
  const made = drafts.map((d) => { const gaps = d.lines.flatMap((l, i) => (l.gap ? [{ id: '', from: i, gap: l.gap }] : [])); return { ...d, title: '', lines: d.lines.map((l) => ({ ...l, speaker: zh[l.speaker] ?? l.speaker })), ...(gaps.length ? { parts: [{ id: '', from: 0 }, ...gaps] } : {}) } as unknown as Clip; });
  const cast = (id: string) => Object.entries(WRITTEN[id] ?? {}).map(([who, x]) => { const [voice, face] = x.split(' '); return { who, voice, face }; });
  it('每一段、每一个说话的人都在表里，一个不多一个不少；图都有', () => {
    expect(Object.keys(WRITTEN).sort()).toEqual(drafts.map((d) => d.id).sort());
    for (const c of made) { expect(cast(c.id).map((x) => x.who).sort(), c.id).toEqual(people(c).map(([who]) => bare(who)).sort()); for (const x of cast(c.id)) { expect(x.voice, `${c.id} ${x.who}`).toMatch(/^[fm]$/); expect(pic(x.face.startsWith('i-') ? x.face : `f-${x.face}`), `${c.id} ${x.face}`).toBe(true); } }
  });
  it('从头到尾一张脸，中间隔开了也是；一段里不撞脸，也不跟你一样', () => {
    for (const c of made) {
      const by = new Map<string, Set<string>>(); for (const l of c.lines) { const k = l.isMe ? '你' : l.speaker; by.set(k, (by.get(k) ?? new Set()).add(picOf(c, l))); expect(homeOf(c, l), c.id).toBe(c.id); }
      for (const [who, ps] of by) expect(ps.size, `${c.id} ${who}`).toBe(1); expect(new Set([...by.values()].flatMap((x) => [...x])).size, c.id).toBe(by.size);
      for (const x of cast(c.id)) { const l = c.lines.find((y) => !y.isMe && bare(y.speaker) === x.who)!; expect(picOf(c, l), `${c.id} ${x.who}`).toBe(x.face.startsWith('i-') ? x.face : `f-${x.face}`); expect(voiceOf(c.id, l.speaker)).toBe(x.voice); }
    }
    expect(made.filter((c) => c.parts).length, '中间隔开的一段都没有了：这条测试白查了').toBeGreaterThan(5);
  });
  it('男声不配女的脸，女声不配男的脸；用物件的只有电话那头的接线员，跟最上面的小图不是同一张', () => {
    for (const c of made) for (const x of cast(c.id)) {
      const s = x.face.startsWith('i-') ? undefined : sexOf(x.face); if (s) expect(x.voice, `${c.id} ${x.who} ${x.face}`).toBe(s);
      if (x.face.startsWith('i-')) { expect(x.who, c.id).toMatch(/接线员$/); expect(x.face, c.id).not.toBe(`i-${spotOf(c.id, drafts.find((d) => d.id === c.id)!.unit)}`); }
    }
  });
  it('出事的：没有玩偶、动物，都是平静的脸，你也换成普通人；平常的不用出事那几张', () => {
    const grave = made.filter((c) => plain(c.id)); expect(grave.map((c) => c.id)).toEqual(['8.L51', '8.L52']);
    for (const c of made) for (const l of c.lines) { const f = faceOf(c, l), at = `${c.id} ${l.speaker} ${f}`; if (l.isMe) expect(f, at).toBe(plain(c.id) ? 'you' : 'huahua'); else if (f && plain(c.id)) expect(CALM.has(f), at).toBe(true); else if (f) expect(f, at).not.toMatch(/-calm$/); }
  });
  it('没写是谁说的（复习里），用那段里主要说话的那位', () => {
    const blank = { id: '8.L51', title: '', scene: '', lines: [] } as unknown as Clip; expect(picOf(blank, { speaker: '', isMe: false } as Clip['lines'][0])).toBe('i-phone');
    const from = { id: '手帐', title: '', scene: '', lines: [] } as unknown as Clip; expect(picOf(from, { speaker: '老奶奶', isMe: false, origin: { clip: '8.L51', line: 7 } } as unknown as Clip['lines'][0])).toBe('f-caretaker-f');
  });
  it('场景图：段落在、图在、画里没有人；出事的不放', () => {
    for (const [id, a] of Object.entries(LONG_ART)) { const d = drafts.find((x) => x.id === id); expect(d, id).toBeTruthy(); expect(pic(a), a).toBe(true); expect(a, id).toMatch(/^p-/); expect(PEOPLE[a], id).toBeUndefined(); expect(plain(id), id).toBe(false); expect(artOf(id)).toBe(a); }
    for (const id of ['8.L51', '8.L52', '10.L51', '2.L52', '3.L52', '4.L53', '6.L51', '6.L53', '7.L51']) expect(artOf(id), id).toBeUndefined();
    // 大白天的画不给说了晚上、傍晚、下班后的
    const day = 'p-exam-room p-front-door p-window p-rent p-meeting p-switchboard p-hair'.split(' ');
    for (const [id, a] of Object.entries(LONG_ART)) if (day.includes(a)) expect(drafts.find((d) => d.id === id)!.scene, id).not.toMatch(/晚上|傍晚|下班后/);
  });
  // 录音那边谁用哪个声音写在 tools/speak-cast.json，声音是男是女写在 speak.py。两份都合进来以后才查得了；还没定声音的段落不查
  it('男女声跟录音的一样', ({ skip }) => {
    if (!existsSync(tool('speak-cast.json')) || !existsSync(tool('speak.py'))) skip();
    const sex = new Map([...readFileSync(tool('speak.py'), 'utf8').matchAll(/^ {4}'([^']+)': \(\d+, \d+, '([fm])'/gm)].map((m) => [m[1], m[2]])), said = json<{ long: Record<string, Record<string, { voice: string }>> }>('speak-cast.json').long;
    expect(sex.size, 'speak.py 里 VOICES 的写法变了，这里读不出男女').toBeGreaterThan(4);
    for (const d of drafts) for (const [who, { voice }] of Object.entries(said[d.id] ?? {})) expect(WRITTEN[d.id][bare(zh[who] ?? who)]?.[0], `${d.id} ${who}：录音用的是「${voice}」，改 faces.ts 的 WRITTEN`).toBe(sex.get(voice));
  });
});
