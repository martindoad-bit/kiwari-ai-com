// 【系统：句库】查 tools/phrases/ 的稿。错的退 1；提醒一条条看，有道理的可以留。
// 用法：node tools/phrases/check.mjs [组号，只看这一组的提醒]
//      node tools/phrases/check.mjs --blind 意思｜挖空｜回法 [组号]　不听声音盲做，三种题分开出：一起印会互相漏答案。答案 --key 意思｜挖空｜回法
import { build, load, parse, refOf } from '../build-phrases.mjs';

const size = (s) => [...s.replace(/[\s\p{P}]/gu, '')].length;
const pairs = (s) => { const b = [...s.replace(/[\s\p{P}]/gu, '')]; return new Set(b.slice(1).map((c, i) => b[i] + c)); };
const like = (a, b) => { const x = pairs(a), y = pairs(b); return (2 * [...x].filter((p) => y.has(p)).length) / Math.max(1, x.size + y.size); };
/** 句末的标点：「？」和「。」混在一起，不用听就分得出是不是在问 */
const tail = (s) => /[？！…。]+$/u.exec(s)?.[0] ?? '';
/** 不碰的：工作细节、签证、开户改地址、租房、见客户 */
const AWAY = /^(7\.[2-46-9]|11\.[5-8]|12\.|13\.|14\.)/;
/** 有没有汉字：四个里只有对的那个不一样，看一眼就知道 */
const looks = (s) => (/[一-鿿々]/.test(s) ? '有汉字的' : '没有汉字的');
/** 固定的洗法：每次一样，一句一个样 */
const mix = (list, seed) => { let h = 7; for (const c of seed) h = (h * 31 + c.codePointAt(0)) >>> 0; return list.map((x, i) => [(h = (h * 1103515245 + 12345 + i) >>> 0) >>> 8, x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); };

const KINDS = ['意思', '挖空', '回法'];
/** 三种题，对的排第一。不带声音，也不露别的题的答案 */
export function quiz(lines, kind) {
  const all = Object.values(lines), them = all.filter((l) => l.side === 'them'), two = (r) => `${r.ja}（${r.zh}）`;
  if (kind === '意思') return them.map((l) => ({ id: l.id.slice(2), text: l.where, opts: [l.zh, ...l.not] }));
  if (kind === '挖空') return all.map((l) => ({ id: l.id.slice(2), text: `${l.where}${l.side === 'me' ? '你说' : '对方说'}：${l.ja.replace(l.gap.ja, '＿＿')}`, opts: l.gap.opts }));
  return them.filter((l) => l.back).map((l) => ({ id: l.id.slice(2), text: `${l.where}你怎么回？`, opts: [two(l.back.ok), ...l.back.ng.map(two)] }));
}
/** 几句共用一个场合、一组选项、轮流当正解：不听的人在这一组里最多蒙对一句。就算每组都蒙对一句，能对百分之几 */
const most = (list) => Math.round((100 * new Set(list.map((q) => q.text + [...q.opts].sort().join())).size) / Math.max(1, list.length));

export function check({ groups, at, has }) {
  const bad = [], tips = [], all = groups.flatMap((g) => g.lines), err = (id, why) => bad.push(`${id}　${why}`), tip = (id, why) => tips.push(`${id}　${why}`);
  const made = build({ groups, at }); bad.push(...made.bad);
  if (groups.length < 18 || groups.length > 22) err('分组', `${groups.length} 组，要 20 组左右`);
  for (const side of ['them', 'me']) { const n = all.filter((x) => x.side === side).length; if (n !== 100) err('句数', `${side === 'them' ? '对方说的' : '他要说的'} ${n} 句，要 100 句`); }
  const ids = new Set(), names = new Set(), ja = new Map(), zh = new Map();
  for (const g of groups) {
    if (!g.name || size(g.name) > 7) err(g.id, `组名要有，7 个字以内：${g.name}`); if (names.has(g.name)) err(g.id, `组名重了：${g.name}`); names.add(g.name);
    if (g.lines.length < 6 || g.lines.length > 13) err(g.id, `有 ${g.lines.length} 句，要 10 句上下`);
    for (const side of ['them', 'me']) if (g.lines.filter((x) => x.side === side).length < 3) err(g.id, '对方说的和他要说的要搭着，各至少 3 句');
  }
  for (const [g, x] of groups.flatMap((g) => g.lines.map((x) => [g, x]))) {
    const l = at.get(x.at), id = x.id;
    if (!new RegExp(`^${g.id}-\\d\\d$`).test(id)) err(id, `编号要写成 ${g.id}-01 这样`); if (ids.has(id)) err(id, '编号重了'); ids.add(id);
    if (!['them', 'me'].includes(x.side)) err(id, `side 只有 them、me：${x.side}`);
    if (!l) continue; // build 已经报过
    // 原句
    if (l.me !== (x.side === 'me')) err(id, `原句是${l.me ? '他' : '对方'}说的，side 写反了：${l.ja}`);
    if (!l.recording || !has(l.recording)) err(id, `没有录音：${l.ja}`);
    if (l.off) err(id, `这一句已经停用：${x.at}`); if (l.exam) err(id, `自测用的对话，会漏题：${x.at}`); if (AWAY.test(l.place)) err(id, `不碰的事：${l.place}`);
    if (ja.has(l.ja)) err(id, `跟 ${ja.get(l.ja)} 是同一句：${l.ja}`); ja.set(l.ja, id);
    // 场合、中文、错的意思
    for (const [k, s] of [['where', x.where], ['zh', x.zh], ...(x.not ?? []).map((s) => ['not', s])]) {
      if (!s) { err(id, `${k} 是空的`); continue; }
      if (/[ぁ-ゖァ-ヶ]/.test(s)) err(id, `${k} 里有日文：${s}`); if (/[,.?!;]/.test(s)) err(id, `${k} 里有半角标点：${s}`); if (/[\d][一-鿿]|[一-鿿][\dA-Za-z]/.test(s)) err(id, `${k} 里数字和字母两边要空半格：${s}`);
    }
    if (size(x.where) > 24) err(id, `场合太长，24 个字以内：${x.where}`); if (!/。$/.test(x.where)) err(id, `场合用句号收尾：${x.where}`);
    if (x.not?.length !== 3 || new Set([x.zh, ...x.not]).size !== 4) err(id, '错的意思要正好三个，互相不一样');
    if (zh.has(x.zh)) err(id, `中文跟 ${zh.get(x.zh)} 一样，看着中文分不出是哪一句：${x.zh}`); zh.set(x.zh, id);
    for (const n of x.not ?? []) { if (tail(n) !== tail(x.zh)) err(id, `标点跟对的不一样，看得出来：${n}`); if (Math.abs(size(n) - size(x.zh)) > Math.max(2, size(x.zh) * 0.3)) err(id, `长短差太多：${x.zh}／${n}`); }
    if (x.side === 'them') { const leak = [...pairs(x.zh)].filter((p) => pairs(x.where).has(p) && !(x.not ?? []).some((n) => pairs(n).has(p))); if (leak.length) tip(id, `场合里有答案的字「${leak.join('、')}」，别的选项都没有：${x.where}`); }
    // 挖空
    if (x.gap?.length !== 4) { err(id, '挖空要四个选项'); continue; }
    try {
      const opts = [made.data.lines[`s:${id}`].gap.ruby[0], ...x.gap.slice(1)].map(parse);
      if (new Set(opts.map((o) => o.kana)).size !== 4) err(id, `选项里有读音一样的，听了也分不出：${opts.map((o) => o.kana).join('／')}`);
      const kinds = opts.map((o) => looks(o.ja)); if (!kinds.slice(1).includes(kinds[0])) tip(id, `${kinds[0]}只有对的那个：${opts.map((o) => o.ja).join('／')}`);
      const n = opts.map((o) => o.ja.length); if (n[0] > 2 * Math.max(...n.slice(1)) || n[0] * 2 < Math.min(...n.slice(1))) tip(id, `对的特别长或者特别短：${opts.map((o) => o.ja).join('／')}`);
    } catch (e) { err(id, e.message); }
    // 拆块
    const b = x.blocks.split('|'); if (b.join('') !== l.ja) err(id, `拆块拼不回原句：${x.blocks}　${l.ja}`); if (b.length < 3 || b.length > 7) err(id, `拆成 ${b.length} 块，要 3 到 7 块`); if (new Set(b).size !== b.length) err(id, `有两块一样：${x.blocks}`);
    // 该怎么回
    if (x.back) {
      if (x.side === 'me') err(id, '他要说的不写该怎么回'); if (x.back.ng?.length !== 2) err(id, '错的回法要两个');
      const all3 = [x.back.ok, ...(x.back.ng ?? [])], r = all3.map((k) => at.get(refOf(k))).filter(Boolean);
      for (const k of all3) { const y = k.zh ?? at.get(refOf(k))?.zh; if (/[（(]/.test(y ?? '')) err(id, `回答的中文带着括号，写 {at, zh}：${y}`); }
      for (const y of r) if (!y.recording || !has(y.recording) || y.off) err(id, `这句回答没有录音，或者停用了：${y.ja}`); if (new Set(r.map((y) => y.ja)).size !== r.length) err(id, '回答里有两句一样');
    }
  }
  // 不听声音能不能猜：碰运气是 25%
  const four = all.filter((x) => x.not?.length === 3), rate = (f) => Math.round((100 * four.filter(f).length) / Math.max(1, four.length));
  const guess = {
    最长的: rate((x) => x.not.every((n) => size(n) < size(x.zh))), 最短的: rate((x) => x.not.every((n) => size(n) > size(x.zh))),
    跟别的最像的: rate((x) => { const o = [x.zh, ...x.not], s = o.map((a) => o.reduce((n, b) => n + (a === b ? 0 : like(a, b)), 0)); return s.slice(1).every((v) => v < s[0] - 0.01); }),
    跟别的最不像的: rate((x) => { const o = [x.zh, ...x.not], s = o.map((a) => o.reduce((n, b) => n + (a === b ? 0 : like(a, b)), 0)); return s.slice(1).every((v) => v > s[0] + 0.01); }),
  };
  for (const [k, n] of Object.entries(guess)) if (n > 30) err('猜', `选「${k}」就能对 ${n}%`);
  const { lines } = made.data, top = { 意思: most(quiz(lines, '意思')), 回法: most(quiz(lines, '回法')) };
  return { bad, tips, guess, top };
}

if (process.argv[1] && import.meta.filename === (await import('node:fs')).realpathSync(process.argv[1])) {
  const arg = process.argv.slice(2), one = arg.find((a) => /^\d+$/.test(a)), data = load(), mine = (id) => !one || id.startsWith(`${one}-`);
  if (arg.includes('--blind') || arg.includes('--key')) {
    const key = arg.includes('--key'), kind = arg.find((a) => KINDS.includes(a)); if (!kind) { console.error(`一次出一种：${KINDS.join('、')}`); process.exit(1); }
    // 顺序洗过：挨着的几句共用一组选项，按组出就看得出是轮着来的
    for (const q of mix(quiz(build(data).data.lines, kind).filter((q) => mine(q.id)), kind)) { const m = mix(q.opts, kind + q.id); console.log(key ? `${q.id} ${'ABCD'[m.indexOf(q.opts[0])]}` : `${q.id}　${q.text}\n　　${m.map((s, i) => `${'ABCD'[i]} ${s}`).join('　')}`); }
  } else {
    const { bad, tips, guess, top } = check(data);
    for (const t of tips.filter((t) => mine(t))) console.log('提醒　' + t); for (const b of bad) console.error('错　' + b);
    console.log(`${data.groups.length} 组　${data.groups.flatMap((g) => g.lines).length} 句　错 ${bad.length}　提醒 ${tips.length}　不听就猜：${Object.entries(guess).map(([k, n]) => `${k} ${n}%`).join('　')}　单题全蒙对、共用的一组蒙对一句，最多：意思 ${top.意思}%　回法 ${top.回法}%`);
    process.exitCode = bad.length ? 1 : 0;
  }
}
