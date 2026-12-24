// 「你要怎么说」里的一句，对方会先问什么：src/data/leads.json。{ "5.3-say/1": "5.3-Q1/0" }：问法的第几种；"6.2-01/4"：对话里的第几句。
// 照着找：对话里的「你」有没有说过差不多的话、哪一问的答法跟它差不多，那句前面对方说的就是。找得不对的写在 NOT，换一句的写在 USE：每一条都看过，内容改了要回来看。
// 他先开口的（请问电池在哪里）没有。用法：node tools/leads.mjs（npm run data 会带着跑）；加 -v 列出来看
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..'), C = path.join(ROOT, 'site/content'), read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const NOT = new Set('3.1-say/9 3.5-say/7 3.5-say/8 3.5-say/9 3.6-say/0 3.8-say/7 4.2-say/1 4.7-say/2 6.4-say/5 6.6-say/4 6.7-say/0 6.10-say/5 9.2-say/6 9.2-say/7 10.1-say/1 11.7-say/1 12.2-say/1 13.2-say/9 14.5-say/1 14.5-say/4 0.1-say/1 0.1-say/2'.split(' '));
const USE = { '12.1-say/4': '12.1-Q6/0', '6.3-say/1': '6.3-Q6/1', '1.6-say/5': '1.6-Q4/0', '5.3-say/1': '5.3-Q1/0', '5.3-say/2': '5.3-Q1/0', '5.3-say/3': '5.3-Q1/0', '5.3-say/5': '5.3-01/9', '11.2-say/5': '11.2-Q4/2', '11.6-say/4': '11.6-Q5/3', '11.8-say/3': '11.8-Q4/2', '3.5-say/4': '3.5-09/0', '3.7-say/3': '3.7-Q1/3', '7.8-say/0': '7.8-Q1/0', '7.9-say/4': '7.9-Q4/0', '9.1-say/7': '9.1-Q3/0', '10.2-say/2': '10.2-Q3/0', '11.2-say/1': '11.2-Q2/3', '11.5-say/1': '11.5-Q1/0', '11.6-say/3': '11.6-Q4/0' };
/** 像到这个份上才算 */
const LEAST = 0.45;
const bare = (s) => s.normalize('NFKC').replace(/[\s\u200b\p{P}\p{S}]/gu, ''), pairs = (s) => { const b = [...bare(s)]; return new Set(b.length < 2 ? b : b.slice(1).map((c, i) => b[i] + c)); };
/** 到处都有的字，不怎么算数 */
const PLAIN = /^(です|ます|した|ませ|せん|んで|すか|ので|いま|りま|しま|まし|たん|んが|すが|お願|願い|いし|でお|ても|って|てい|いで|くだ|ださ|さい|すみ|みま|はい|とう|ない|にな|こと|のは|のが|から|まで)$/, w = (p) => (PLAIN.test(p) ? 0.2 : 1);
const sim = (a, b) => { const x = pairs(a), y = pairs(b); let same = 0, m = 0, n = 0; for (const p of x) { m += w(p); if (y.has(p)) same += w(p); } for (const p of y) n += w(p); return same / Math.max(1, (m + n) / 2); };
const { units } = read(path.join(ROOT, 'src/data/catalog.json')), out = {};
for (const id of Object.keys(units)) {
  const u = read(path.join(C, `${id}.json`));
  u.say.forEach((p, k) => {
    const key = `${id}-say/${k}`; if (!p.recording || NOT.has(key)) return;
    if (USE[key]) { out[key] = USE[key]; return; }
    const all = [];
    for (const c of u.clips) c.lines.forEach((l, i) => { if (l.isMe) all.push([sim(p.ja, l.ja) + (bare(p.ja) === bare(l.ja) ? 0.05 : 0), i && !c.lines[i - 1].isMe ? `${c.id}/${i - 1}` : null, l.ja]); });
    for (const a of u.asks) {
      const easy = a.variants.findIndex((v) => !v.off && v.recording && v.lv < 3);
      a.variants.forEach((v, i) => { if (!v.off && v.recording && v.reply) all.push([sim(p.ja, v.reply.ja) + 0.01, `${a.id}/${i}`, v.reply.ja]); });
      if (easy >= 0) for (const r of a.replies) all.push([sim(p.ja, r.ja), `${a.id}/${easy}`, r.ja]);
    }
    const best = all.sort((a, b) => b[0] - a[0])[0]; if (best && best[0] >= LEAST && best[1]) out[key] = best[1];
    if (process.argv.includes('-v')) console.log(key, p.ja, '←', out[key] ?? '（他先开口）', best?.[2]);
  });
}
fs.writeFileSync(path.join(ROOT, 'src/data/leads.json'), JSON.stringify(out));
console.log(`leads.json：${Object.keys(out).length} 句对方先问`);
