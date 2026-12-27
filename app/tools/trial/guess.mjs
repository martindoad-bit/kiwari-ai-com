// 【系统：试用】猜一遍：把要猜的几屏走到、截下来，屏幕上能点的键和字编上号，写成一份空表（猜.md）。怎么猜看 docs/试用.md「猜一遍」。
import fs from 'node:fs';
import path from 'node:path';
import { DAY, Person } from './kit.mjs';

/** 这几件事从哪儿走：便利店（1）、结账（1.1）。都照地址找，不照字找 */
const PLACE = 'a[href$="/scene/1"]', UNIT = 'a[href$="/unit/1.1"]';
/** 播放页底下的绿键；最后一种放法「换你说」；首页大卡 */
const NEXT = '.pl-dock .pl-main', MORE = '.pl-dock .btn.primary', ROLE = '.pl-dock [role=radio]:last-of-type', GO = '[data-main]';
/** 最多听这么多段：五句小结没出来就算了 */
const CLIPS = 12;

/**
 * 复习卡四种样子。真去攒，要攒好几天，还不一定碰得上，所以在学习记录里放好昨天没过的几条，再打开复习一张张走；屏幕是产品自己画的。
 * 词不会排在头两张，也不会超过三成，所以四条一起放。key、card、note 照学习记录的写法（src/types.ts 的 Card、Note）
 */
const KEPT = [
  { key: 'q:1.1-Q1', card: { from: 'lost', src: '1.1-01/0' }, tried: { kind: 'hear', at: '1.1-01/0' } },
  { key: 'm:5.1-01/8', card: { from: 'lost' }, tried: { kind: 'hear' } },
  { key: 'm:2.2-02/1', card: { from: 'drill' }, tried: { kind: 'say' } },
  { key: 'n:w:信号', card: { from: 'keep' }, note: { id: 'w:信号', kind: 'word', ja: '信号', read: 'しんごう', zh: '红绿灯', from: { clip: '4.1-02', line: 1, ja: '郵便局？えっと……あの信号を左に曲がって。', zh: '邮局？嗯……在那个红绿灯左转。', recording: '' } } },
];
/** 在页面读学习记录以前放进去，只放一回。给旧版看的那两份拿掉，不然会合回来 */
const KEEP = `(() => {
  try { if (!location.protocol.startsWith('http') || sessionStorage.getItem('猜')) return; sessionStorage.setItem('猜', '1'); } catch { return; }
  const l = JSON.parse(localStorage.getItem('kiwari.17') ?? '{}'), was = Date.now() - 86400000, d = new Date(was - 4 * 3600000), day = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); l.cards = {}; l.book = [];
  for (const { key, card, tried, note } of ${JSON.stringify(KEPT)}) { l.cards[key] = { at: was, step: 0, due: day + 1, tried: tried ? [{ day, ok: false, how: 'self', pace: 'normal', ...tried }] : [], ...card }; if (note) l.book.push({ at: was, again: 0, ...note }); }
  localStorage.setItem('kiwari.17', JSON.stringify(l)); localStorage.removeItem('kiwari.16'); localStorage.removeItem('kiwari.15');
})()`;
/** 现在是第几张、哪一种。都照结构认：三句里选的有选项；自己说的有个圈；词的那张，句子里亮着一截；底下一排两个键、又都不是的，是自己说听没听懂 */
const cardNow = () => {
  const all = [...document.querySelectorAll('.rg-path i')], at = all.findIndex((x) => x.matches('.here')), has = (sel) => !!document.querySelector(sel);
  return { at, open: has('#rg-foot [data-main]'), kind: has('.rg .wk-opt') ? 'pick' : has('.rg-turn') ? 'say' : has('.rg-hl') ? 'word' : has('#rg-foot .pair') && !has('.wk-me') ? 'ear' : '' };
};
const CARD = { pick: '复习卡：听了，选意思', ear: '复习卡：听了，自己说懂没懂', say: '复习卡：看中文，自己说', word: '复习卡：一个词' };

const ASK = { 键: '这个键点了会怎样', 题: '这道题在问什么', 选项: '这行字什么意思', 字: '这行字什么意思' };
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), cell = (s) => s.replaceAll('|', '／'), two = (n) => String(n).padStart(2, '0');

export async function guess({ browser, url, server, out }) {
  const secret = path.join(out, '猜的人别看'), me = new Person({ browser, url, server, name: '猜一遍', out: secret, secs: 0, sharp: 2 }), screens = [], miss = [], draw = await browser.newPage({ deviceScaleFactor: 2 });

  /** 屏幕停稳了再拍：拍之前、拍之后看到的一样才算。拍不稳的，用最后一回的，写进 miss */
  const still = async () => {
    for (let i = 0; ; i++) { const a = await me.eyes('list'), png = await me.page.screenshot(), b = await me.eyes('list'), key = (xs) => JSON.stringify(xs?.map((x) => [x.t, x.say, Math.round(x.box.y)])); if (key(a) === key(b)) return { items: a, png }; if (i > 5) return { items: b, png, moving: true }; await me.wait(0.3); }
  };
  /** 收一屏。long：这一页比屏幕长，往下翻着接着收，翻出来的只列新的 */
  const take = async (name, { long = false } = {}) => {
    const had = new Set();
    for (let part = 1; part < 8; part++) {
      const { items, png, moving } = await still(), fresh = items.filter((x) => { const k = `${x.kind}/${x.t}${x.say}`, seen = had.has(k); had.add(k); return part === 1 || !seen; });
      if (!fresh.length) break; const no = screens.length + 1, title = part > 1 ? `${name}（往下翻 ${part - 1}）` : name; if (moving) miss.push(`第 ${no} 屏（${title}）拍的时候还在动，号可能对不准`);
      fresh.forEach((x, i) => { x.no = i + 1; }); fs.writeFileSync(path.join(out, `${two(no)}.png`), await paint(png, fresh)); screens.push({ no, title, items: fresh, down: part > 1 }); me.think(`收了第 ${no} 屏：${title}，${fresh.length} 样`); console.log(`第 ${no} 屏　${title}　${fresh.length} 样`);
      if (!long || !await me.eyes('down')) break; await me.wait(0.8);
    }
  };
  /** 一张图两半：左边是原样，右边标了号 */
  const paint = async (png, items) => {
    const src = `data:image/png;base64,${png.toString('base64')}`, tags = items.map(({ no, kind, box: b }) => { const key = kind === '键' || kind === '选项'; return `<i class="${key ? 'k' : ''}" style="left:${Math.max(0, b.x)}px;top:${Math.max(0, b.y)}px;width:${Math.min(b.w, 390 - Math.max(0, b.x))}px;height:${Math.min(b.h, 844 - Math.max(0, b.y))}px"></i><b class="${key ? 'k' : ''}" style="left:${Math.max(1, b.x - (key ? 7 : 11))}px;top:${Math.min(828, Math.max(1, b.y - (key ? 7 : 10)))}px">${no}</b>`; }).join('');
    await draw.setViewportSize({ width: 812, height: 844 });
    await draw.setContent(`<style>body{margin:0;display:flex;gap:32px;background:#777}div{position:relative;width:390px;height:844px;overflow:hidden}img{width:390px;display:block}i,b{position:absolute;box-sizing:border-box}i{outline:1px dashed #06c8}i.k{outline:1.5px solid #d22c}b{font:700 11px/16px sans-serif;min-width:16px;padding:0 3px;border-radius:8px;text-align:center;color:#fff;background:#06c}b.k{background:#d22}</style><div><img src="${src}"></div><div><img src="${src}">${tags}</div>`);
    return draw.screenshot();
  };
  /** 等播放页走到这几步里的一步，最多等 secs 秒。到了回那一步，没到回空的 */
  const reach = async (steps, secs) => { for (const end = Date.now() + secs * 1000; Date.now() < end; await me.wait(0.25)) { const s = await me.eyes('stage'); if (steps.includes(s)) return s; } return ''; };
  const press = (sel, say) => me.tap({ sel, say });
  /** 一步一步来：哪一步断了，记下来，别的照走 */
  const step = async (name, f) => { try { const why = await f(); if (why) miss.push(`${name}：${why}`); } catch (e) { miss.push(`${name}：脚本断了，${e.message.split('\n')[0]}`); } };
  const at = async (hash, o = {}) => { await me.leave(); await me.open({ word: '换一页', at: hash, ...o }); await me.wait(1); };

  await me.start(); await me.open();
  await step('首页，第一次打开', () => take('首页，第一次打开', { long: true }));
  await step('地方页', async () => (await press(PLACE, '便利店') ? (await me.wait(1.5), take('地方页', { long: true })) : '没找到便利店'));

  // 听：头一题答对，下一题答错，再答到五句
  await step('一段放完问一句', async () => {
    await at(''); if (!await press(GO, '首页的大卡')) return '首页没有大卡'; const got = new Set();
    for (let n = 0; n < CLIPS; n++) {
      if (await reach(['ask'], 90) !== 'ask') { if (!await press(NEXT, '往下走')) return '等了九十秒没有题'; continue; }
      if (!got.has('ask')) { got.add('ask'); await me.wait(0.6); await take('放完一段，问的那道题'); }
      await me.answer(got.has('right') && !got.has('wrong') ? '错' : '懂'); const s = await reach(['right', 'wrong'], 6);
      if (s && !got.has(s)) { got.add(s); await me.wait(0.6); await take(s === 'right' ? '那道题，答对了' : '那道题，答错了'); }
      await me.wait(0.6); await press(MORE, '往下走'); if (await reach(['recap'], 1.5)) { await me.wait(0.6); await take('答满五句的小结', { long: true }); got.add('recap'); break; }
    }
    const lack = { right: '答对了', wrong: '答错了', recap: '五句小结' }, no = Object.keys(lack).filter((k) => !got.has(k)); return no.length ? `没碰上：${no.map((k) => lack[k]).join('、')}` : '';
  });
  await step('一件事', async () => { await at('#/scene/1'); if (!await press(UNIT, '结账')) return '没找到结账'; await me.wait(1.5); await take('一件事', { long: true }); return ''; });

  // 换你说：今天选对，明天再来就盖住了
  const role = async () => { await at('#/play/1.1-01'); if (!await press(ROLE, '换你说')) return '没找到「换你说」'; return await press(NEXT, '播放') ? '' : '没找到播放'; };
  let knows = false;
  await step('换你说，三句里选', async () => {
    const no = await role(); if (no) return no; if (await reach(['ask'], 40) !== 'ask') return '没等到三句'; await me.wait(0.8); await take('换你说，三句里选一句');
    await me.answer('懂'); knows = await reach(['right', 'wrong'], 6) === 'right'; await me.wait(1); return '';
  });

  await step('第二天的首页', async () => { await me.leave('睡觉'); await me.open({ later: DAY, word: '第二天' }); await me.wait(1.5); await take('首页，学过以后，第二天'); });
  await step('换你说，盖住', async () => { if (!knows) return '头一天没选对，第二天盖不住'; const no = await role(); if (no) return no; if (await reach(['cover'], 40) !== 'cover') return '没等到盖住的那一句'; await me.wait(0.8); await take('换你说，以前选对过，盖住了'); return ''; });
  await step('复习卡', async () => {
    await at('#/review/go', { first: KEEP }); const got = new Set();
    for (const end = Date.now() + 120000; Date.now() < end && got.size < 4;) {
      const c = await me.page.evaluate(cardNow); if (c.at < 0) break;
      if (!c.open && CARD[c.kind] && !got.has(c.kind)) { got.add(c.kind); await me.wait(0.8); await take(CARD[c.kind]); continue; }
      // 过到下一张：有选项的选一个，别的按底下靠右的键
      if (await me.quiz()) await me.answer('懂'); else await press('#rg-foot .btn:last-child', '底下的键');
      await me.wait(1.2);
    }
    const no = Object.keys(CARD).filter((k) => !got.has(k)); return no.length ? `没碰上：${no.map((k) => CARD[k].slice(4)).join('、')}` : '';
  });
  await me.finish(); await draw.close();

  fs.writeFileSync(path.join(out, '猜.md'), sheet(screens)); fs.writeFileSync(path.join(secret, '对照.md'), key(screens, miss));
  fs.writeFileSync(path.join(secret, '时间线.md'), me.log.map((x) => x.row).join('\n'));
  const n = rowsIn(screens).filter((r) => !r.skip).length;
  console.log(`\n${screens.length} 屏，${n} 样要猜。给猜的人：${path.join(out, '猜.md')}\n对答案的：${path.join(secret, '对照.md')}`); if (miss.length) console.log(`\n没截到、要留神的：\n${miss.map((x) => `- ${x}`).join('\n')}`);
  return !miss.length;
}

const see = (x) => cell(x.icon ? '（只有图标）' : x.t) + (x.on ? '（选着）' : '') + (x.off ? '（灰的）' : '');
/** 表里的每一行。键上写着几行字的，键问一遍，每行字再各问一遍；底下那排标签每页都有，只在头一回出来的时候问；整句日语的不问 */
const rowsIn = (screens) => { const met = new Map(); return screens.flatMap(({ no, items }) => items.flatMap((x) => {
  const was = x.nav ? met.get(x.t) : undefined; if (x.nav && !was) met.set(x.t, no);
  return [{ screen: no, no: x.no, t: see(x), ask: ASK[x.kind], skip: x.ja ? '日语，不用猜' : was ? `跟第 ${was} 屏一样，不用猜` : '' }, ...(x.ja ? [] : x.rows.map((t, i) => ({ screen: no, no: `${x.no}-${i + 1}`, t: cell(t), ask: ASK.字, skip: '' })))];
})); };
/** 给猜的人的：不写这一屏叫什么、怎么走到的，图标也不写名字 */
const sheet = (screens) => { const rows = rowsIn(screens); return ['# 猜', '', '只看图，不许看代码、说明、设计，也不许开「猜的人别看」那个文件夹。每一样三秒，说你第一眼的意思；说不准就写「不确定」。', '', '左半张是手机上的样子，先看它；右半张标了号，红的能点，蓝的是字。「3-2」是 3 号键上的第 2 行字。', '',
  ...screens.flatMap(({ no, down }) => [`## 第 ${no} 屏${down ? '（上一屏往下翻，只列新露出来的）' : ''}`, '', `![第 ${no} 屏](${two(no)}.png)`, '', '| 号 | 图上写的 | 问 | 你猜 |', '|---|---|---|---|', ...rows.filter((r) => r.screen === no).map((r) => `| ${r.no} | ${r.t} | ${r.skip ? '—' : r.ask} | ${r.skip} |`), ''])].join('\n'); };
/** 对答案的人用 */
const key = (screens, miss) => ['# 对照（猜的人别看）', '', '复习卡那几屏，是在学习记录里放好了几条再打开的，不是一天天攒出来的；别的都是照着按出来的。', '', ...(miss.length ? ['没截到、要留神的：', ...miss.map((x) => `- ${x}`), ''] : []),
  ...screens.flatMap(({ no, title, items }) => [`- 第 ${no} 屏：${title}${items.some((x) => x.icon) ? `。图标：${items.filter((x) => x.icon).map((x) => `${x.no} ${x.say}`).join('，')}` : ''}`]), '',
  '| 第几屏 | 号 | 他猜的 | 其实是 | 归 |', '|---|---|---|---|---|', ''].join('\n');
