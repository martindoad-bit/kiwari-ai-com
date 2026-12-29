// 【系统：试用】几种人。一人一个小函数，照他的习惯用，不照设计的路走。加一个人：往下面加一条，who 写他是谁，run 写他怎么用。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DAY, HOUR, MIN, ROOT } from './kit.mjs';

/** 首页那个大的绿键。新用户是「开始听」，回来的是「继续听」「练一练」「再听一遍」 */
const GO = /开始听|继续听|练一练|再听一遍/;
const start = async (me) => { if (!await me.tap(GO)) me.think('不知道按哪里'); await me.wait(1); };
const home = async (me) => { for (let i = 0; i < 4 && me.last?.hash !== '#/'; i++) if (!await me.tap(/^(返回|退出|关闭)$/, { quiet: true }) && !await me.tap(/^首页$/, { quiet: true })) break; await me.wait(1); };
/** 坐着听这么多秒；放完一段出了题，照 how 答 */
const listen = async (me, secs, how) => { const end = Date.now() + secs * 1000; while (Date.now() < end) { if (how && await me.quiz()) { await me.wait(how === '乱' ? 0.5 : 2.5); await me.answer(how); await me.wait(3); } await me.wait(1); } };
/** 自己去找「练一练」：首页 → 便利店 → 结账 → 对方常说里的一行 */
const toDrill = async (me) => { await home(me); if (!await me.tap(/^便利店(?! ·)/)) return; await me.wait(1.5); if (!await me.tap(/^结账$/)) return; await me.wait(1.5); await me.tap('练一练', { quiet: true }) || (await me.tap(/袋子/) && (await me.wait(2), await me.tap('练一练'))); await me.wait(2); };
const TASK = /^#\/(start|drill|review\/go|words\/(learn|go)|lines\/(learn|go)|speak\/(reply|topic)|try|bank|detail)/;
/**
 * 进了做题的页，一屏一屏做到底：有题答题，拼句就拼，要自己说的等示范、自己判，要说认不认识的就说，别的按绿的那个键。
 * how：'懂' 知道的照实答 ／ '乱' 随便点。到了「结束练习」那一页停下（按不按由调用的人定）。每道题产品判了什么，记在 me.tally 里
 */
const session = async (me, how, secs = 240) => {
  const t0 = Date.now(), end = t0 + secs * 1000; let stuck = 0, cards = 0;
  if (!TASK.test(me.last?.hash ?? '')) { await me.wait(1.5); if (!TASK.test(me.last?.hash ?? '')) { me.think('没走到做题的地方'); return false; } }
  const where = me.last.hash;
  const done = (ok) => { (me.spent ??= []).push({ where, secs: Math.round((Date.now() - t0) / 1000) }); return ok; };
  while (Date.now() < end && stuck < 30) {
    if (!TASK.test(me.last?.hash ?? '')) return done(true);
    if (me.sees(/^(结束练习|再来一组)$/)) { await me.wait(1); await me.shot('做完'); me.put(`做完那一页：${(await me.text() ?? '').split('\n').slice(0, 8).join('｜')}`); return done(true); }
    if (me.sees(/^还剩 \d+ 个|^这个|^用日语|什么意思|怎么读/) || me.sees(/^再问一次/)) me.again = me.sees(/^再问一次/);
    if (await me.quiz()) { stuck = 0; await me.wait(how === '乱' ? 0.4 : 1.5); if (!await me.answer(how)) await me.wait(1); await me.wait(1.5); continue; }
    if (await me.build()) { if (!me.sees(/^继续$/)) { stuck = 0; await me.assemble(how); await me.wait(1.5); continue; } }
    const pick = (a, b) => (how === '乱' ? (Math.random() < 0.5 ? a : b) : a);
    if (me.sees(/^说得不顺/)) { if (await me.tap(how === '乱' ? [/^没说出来/, /^说得不顺/, /^说出来了/][Math.floor(Math.random() * 3)] : /^说出来了/)) { stuck = 0; await me.wait(1.2); continue; } }
    if (me.sees(/^认识$/) && me.sees(/^不认识$/)) { cards++; if (await me.tap(how === '乱' ? pick(/^认识$/, /^不认识$/) : cards % 4 === 0 ? /^认识$/ : /^不认识$/)) { stuck = 0; await me.wait(2); continue; } }
    if (me.sees(/^没说出来$/) && await me.tap(pick(/^说出来了$/, /^没说出来$/), { quiet: true })) { stuck = 0; await me.wait(1.2); continue; }
    if (await me.tap({ sel: '[data-main]', say: '绿键' }, { quiet: true }) || await me.tap(/^(下一个|听示范|看答案|继续)$/, { quiet: true })) { stuck = 0; await me.wait(1.2); continue; }
    stuck++; await me.wait(1);
  }
  me.think(stuck >= 30 ? '不知道下一步按哪里' : '不想做了'); return done(false);
};
const drill = session;
const wrongs = async (me, times) => { for (let i = 0; i < times; i++) { await me.wait(2.5); await me.tap('没听懂'); await me.wait(7); await me.tap(/^播放$/, { quiet: true }); } };

/* ---------- 单词、句子、口语、复习，和对账 ---------- */
const close = async (me) => { await me.tap(/^结束练习$/, { quiet: true }); await me.wait(1); await home(me); };
/** 首页进「单词」「句子」「口语」，按那一页上的某个键，做完回首页。没有那个键就算了 */
const go = async (me, entry, key, how, secs) => { await home(me); if (!await me.tap(entry)) return false; await me.wait(2); if (!await me.tap(key)) { await home(me); return false; } await me.wait(2); const ok = await session(me, how, secs); await close(me); return ok; };
/** 一组五个，学到页面上不再催为止（每天十个就是两组） */
const learnWords = async (me, how = '懂') => { for (let i = 0; i < 3 && await go(me, /^单词/, /^(学 \d+ 个新词|继续学)$/, how, 400); i++); };
const learnLines = (me, how = '懂') => go(me, /^句子/, /^(学 \d+ 个新句子|继续学)$/, how, 400);
const reviewWords = (me, how = '懂') => go(me, /^单词/, /^复习 \d+ 个单词$/, how, 600);
const speakRound = (me, how = '懂') => go(me, /^口语/, /^(开始|继续)/, how, 400);
/** 复习页那个绿键。more：做完一组还有，接着做，最多这么多组 */
const reviewAll = async (me, how = '懂', more = 1) => { await home(me); if (!await me.tap(/^复习$/)) return; await me.wait(2.5); await me.shot('复习页'); if (!await me.tap(/^开始复习$/)) return; await me.wait(2); for (let i = 0; i < more; i++) { await session(me, how, 600); if (i + 1 >= more || !await me.tap(/^再来一组$/)) break; await me.wait(2); } await close(me); };
/** 对账：把产品说他怎么样的几页原样抄下来，连同手机里存的记录、他这一路真做过的，写在一个文件里 */
const census = async (me, tag, pages = ['', 'me', 'words', 'lines', 'review', 'known', 'records']) => {
  const out = [`===== ${tag} =====`];
  for (const p of pages) {
    await me.page.evaluate((h) => { location.hash = h; }, `#/${p}`); await me.wait(2);
    const f = `账-${tag}-${p || '首页'}.png`; await me.page.screenshot({ path: path.join(me.out, f), fullPage: true }).catch(() => {});
    out.push(`--- #/${p}　（图 ${f}）`, await me.text() ?? '');
  }
  const by = {}; for (const x of me.tally) { const k = x.where.split('?')[0]; by[k] ??= { 头一回: 0, 头一回对: 0, 再问: 0 }; if (x.again) by[k].再问++; else { by[k].头一回++; if (x.ok) by[k].头一回对++; } }
  const spent = {}; for (const x of me.spent ?? []) spent[x.where] = (spent[x.where] ?? 0) + x.secs;
  out.push('--- 他真做过的（到这时）', JSON.stringify(by), `在做题页里待的秒数（含看、等）：${JSON.stringify(spent)}`, '--- 手机里存的', JSON.stringify(await me.store()));
  fs.appendFileSync(path.join(me.out, '账.txt'), `${out.join('\n')}\n`); await home(me);
};
/** V18 出包那个提交里的成品，摆到一个临时目录里：老用户是在它上面攒的记录 */
const oldBuild = () => {
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).trim(), at = git('log', '-1', '--format=%H', '--grep=^【检查发布】出包 V18.0'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v18-'));
  execFileSync('sh', ['-c', 'git -C "$1" archive "$2" index.html assets content | tar -x -C "$3"', 'sh', ROOT, at, dir]); return dir;
};
/** 在 V18 读记录以前放进去（只放一回）：课程学过三百八十个词（听过考过的、挑词时说认识的、说不认识的、不再复习的），复习里三十六张卡。格式照 V18 的 store/base.ts、types.ts 的 Card */
const oldRecords = () => {
  const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/vocab.json'), 'utf8')).words, ids = Object.keys(v).slice(0, 380), asks = ['1.1-Q1', '1.1-Q2', '1.1-Q3', '1.1-Q4', '1.1-Q5', '1.1-Q6'];
  return `(() => {
    try { if (!location.protocol.startsWith('http') || localStorage.getItem('试用-放过')) return; localStorage.setItem('试用-放过', '1'); } catch { return; }
    const d = new Date(Date.now() - 4 * 3600000), today = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000), words = {}, ids = ${JSON.stringify(ids)};
    ids.forEach((id, i) => { const day = today - 3 - (i % 25), lane = { step: 1 + (i % 3), due: today - (i % 5) + (i % 2 ? 6 : 0), tried: [{ day, ok: i % 7 !== 0 }] };
      words[id] = i < 300 ? { ear: lane, ...(i % 3 === 0 ? { say: lane } : {}) } : i < 350 ? { sift: { yes: true, day } } : i < 370 ? { sift: { yes: false, day } } : { ear: lane, off: true }; });
    localStorage.setItem('kiwari.base', JSON.stringify({ v: 1, got: { words, says: {}, lessons: { '1-01': today - 20, '1-02': today - 18, '1-03': today - 9 }, topics: {} } }));
    const l = JSON.parse(localStorage.getItem('kiwari.17') || '{}'); l.cards ??= {};
    const add = (k, i) => { l.cards[k] = { from: i % 3 ? 'lost' : 'drill', at: Date.now() - 9 * 86400000, step: i % 3, due: today - (i % 4), tried: [{ day: today - 5, ok: false, how: 'self', pace: 'normal', kind: 'hear' }] }; };
    ${JSON.stringify(asks)}.forEach((a, i) => add('q:' + a, i));
    for (let i = 0; i < 30; i++) add('m:' + ['1.1-01', '2.1-01', '4.1-01', '5.1-01', '1.2-01', '2.2-01'][i % 6] + '/' + Math.floor(i / 6), i);
    localStorage.setItem('kiwari.17', JSON.stringify(l));
  })()`;
};

export const PEOPLE = {
  不碰: { who: '点了「开始听」，以后什么都不碰，坐着看', secs: 240, run: async (me) => { me.think('先看看，不急着按'); await me.wait(6); await start(me); await listen(me, me.secs); me.think('想停下来'); await me.tap(/^(暂停|结束)$/); await me.wait(3); await home(me); await me.wait(3); } },

  没听懂: { who: '每一句都听不懂，一句按一次「没听懂」，听完慢放再接着放', secs: 120, run: async (me) => {
    await start(me); const end = Date.now() + me.secs * 1000;
    // 同一句按过两次还不懂，就算了，往下走
    for (let n = 1; Date.now() < end; n++) { await me.wait(2.5); await me.tap('没听懂'); await me.wait(6); for (let i = 0; i < 10 && me.sound && !me.quietAt; i++) await me.wait(1); if (await me.tap(/^播放$/, { quiet: true })) n = 0; else if (n >= 2) { me.think('还是不懂，算了，往下走'); await me.tap(/^(下一段|继续听|继续|练一练)$/); n = 0; } }
    await home(me); if (await me.tap(/^复习$/)) await me.wait(4);
  } },

  乱点: { who: '不听，选项随便点，做完看它怎么说', secs: 60, run: async (me) => { await start(me); await listen(me, me.secs, '乱'); await toDrill(me); await drill(me, '乱'); await me.wait(3); await home(me); await me.wait(2); } },

  老实: { who: '听懂了才选，看不出的才猜，一组做到底', secs: 90, run: async (me) => { await start(me); await listen(me, me.secs, '懂'); await toDrill(me); await drill(me, '懂', 240); await me.wait(3); await home(me); await me.wait(2); } },

  走了又来: { who: '听到一半有事走了，四十分钟后回来；再走，晚上又来', secs: 25, run: async (me) => {
    await start(me); await me.wait(me.secs); await me.leave('电车到站，关掉');
    await me.open({ later: 40 * MIN, word: '四十分钟后' }); await me.wait(3); await start(me); await me.wait(me.secs); await me.leave('又有事，关掉');
    await me.open({ later: 5 * HOUR, word: '五小时后' }); await me.wait(3); await start(me); await me.wait(12);
  } },

  隔天: { who: '头一天听一会儿，按过几次「没听懂」；第二天来复习；过一周再来', secs: 40, run: async (me) => {
    await start(me); await wrongs(me, 3); await listen(me, me.secs, '懂'); await me.leave('睡觉');
    for (const [later, word] of [[DAY, '第二天'], [7 * DAY, '一周后']]) {
      await me.open({ later, word }); me.think('看看首页接不接得上'); await me.wait(4);
      if (await me.tap(/^复习$/)) { await me.wait(3); if (await me.tap('开始复习')) { await me.wait(2); await drill(me, '懂', 180); await me.wait(2); } }
      await home(me); await start(me); await me.wait(15); if (word === '第二天') await me.leave();
    }
  } },

  不出声: { who: '头一天学了几个词、「换你说」老选错；后几天在电车上复习，只能不出声', secs: 40, run: async (me) => {
    // 「换你说」选错的现在不出题：先学几个词，后几天才有得复习
    await learnWords(me); await start(me); await me.tap(/^换你说$/);
    for (const end = Date.now() + me.secs * 1000; Date.now() < end && !me.sees(/^下一段$/);) { if ((await me.quiz())?.turn) { await me.wait(1); await me.answer('乱'); await me.wait(2); } await me.wait(1); }
    await me.leave('睡觉');
    for (const word of ['第二天', '第三天', '第四天']) {
      await me.open({ later: DAY, word }); me.think('看看首页写的是哪天，复习写几句'); if (!await me.tap(/^复习$/)) return; await me.wait(2); await me.shot(`${word}复习`); if (word === '第四天') return;
      if (await me.tap('开始复习')) { await me.wait(2); await me.tap('不方便出声', { quiet: true }); await drill(me, '懂', 120); await me.tap(/^(结束练习|退出)$/); await me.wait(2); } await me.leave();
    }
  } },

  头一天: { who: '头一天用：起点那几句 → 首页 → 学 10 个词 → 学 5 句 → 听一段 → 口语一轮 → 看「我的」', secs: 45, run: async (me) => {
    await me.tap(/^先听几句日语/); await me.wait(2); await session(me, '懂', 300); await me.wait(2); await home(me); await census(me, '定完难度', ['']);
    await learnWords(me); await census(me, '学完词', ['', 'me', 'words']);
    await learnLines(me); await census(me, '学完句', ['', 'lines']);
    await start(me); await listen(me, me.secs, '懂'); await me.tap(/^(暂停|结束)$/, { quiet: true }); await home(me);
    await speakRound(me); await census(me, '一天下来');
  } },

  五天: { who: '连着五天，天天学十个词、把该复习的复习掉', secs: 20, run: async (me) => {
    for (let day = 1; day <= 5; day++) {
      if (day > 1) await me.open({ later: DAY, word: `第 ${day} 天` });
      await census(me, `第${day}天早上`, ['', 'words', 'review']);
      await learnWords(me); await reviewWords(me); await reviewAll(me); await census(me, `第${day}天做完`, ['', 'me', 'words', 'review']); if (day < 5) await me.leave('睡觉');
    }
    await census(me, '五天下来');
  } },

  老用户: { who: 'V18 用了一个月：课程学过三百多个词，复习里几十张卡。今天打开是新版', secs: 30, run: async (me) => {
    if (!me.server) { me.think('给的是网址，换不了版本，这个人走不了'); return; }
    await me.leave('换成旧版'); me.server.state.dir = oldBuild();
    await me.open({ word: '这是 V18' }); await start(me); await me.wait(15); await me.leave();
    await me.open({ word: '这是 V18', first: oldRecords() }); await me.wait(3); await census(me, 'V18 里', ['', 'me', 'review']); await me.leave('V18 关掉');
    me.server.state.dir = null;
    await me.open({ later: DAY, word: '第二天，更新成新版' }); await me.wait(3); await census(me, '刚更新');
    await reviewWords(me); await reviewAll(me); await census(me, '新版复习一轮以后', ['', 'me', 'words', 'review']);
  } },

  停三周: { who: '头一天学了词和句子、听过一段；停了三个星期才回来', secs: 20, run: async (me) => {
    await learnWords(me); await learnLines(me); await start(me); await listen(me, me.secs, '懂'); await census(me, '走之前', ['', 'me', 'words', 'lines', 'review']); await me.leave('出差');
    await me.open({ later: 21 * DAY, word: '三个星期后' }); await census(me, '刚回来');
    await reviewAll(me, '懂', 3); await census(me, '复习完', ['', 'me', 'review']);
  } },

  只看: { who: '什么都不做，每一页点进去看看它怎么说自己', secs: 90, run: async (me) => {
    await census(me, '刚打开'); await start(me); await listen(me, me.secs); await me.tap(/^(暂停|结束)$/, { quiet: true }); await census(me, '听完放着');
    await me.leave(); await me.open({ later: DAY, word: '第二天' }); await census(me, '第二天', ['', 'me', 'review']);
  } },

  乱来: { who: '单词、句子、口语、复习，全随便点，做完看它怎么说', secs: 40, run: async (me) => {
    await learnWords(me, '乱'); await learnLines(me, '乱'); await speakRound(me, '乱'); await census(me, '乱点一通');
    await me.leave(); await me.open({ later: DAY, word: '第二天' }); await reviewAll(me, '乱'); await census(me, '第二天乱复习', ['', 'me', 'words', 'lines', 'review', 'known']);
  } },

  没网: { who: '听着听着进了地铁没网，关掉再开，出来网又好了', secs: 45, run: async (me) => {
    await start(me); await me.wait(20); await me.online(false); await me.wait(me.secs); await me.leave('关掉再开试试');
    await me.open({ later: 5 * MIN, word: '还是没网' }); await me.wait(2); await start(me); await me.wait(20); await home(me); await me.tap(/^诊所/); await me.wait(4); await me.tap(/看病|挂号|受付/, { quiet: true }); await me.wait(4);
    await me.online(true); await me.wait(6); await home(me); await start(me); await me.wait(10);
  } },

  大字: { who: '眼睛不好，先去设置把字号调到最大，再用', secs: 45, run: async (me) => {
    me.big = true; await me.tap(/^我的$/); await me.wait(1.5); await me.tap(/^设置/); await me.wait(1.5); await me.tap('更大'); await me.wait(1.5); await me.shot('调大以后');
    await home(me); await start(me); await wrongs(me, 2); await me.wait(me.secs); await me.shot('大字听着'); await toDrill(me); await me.wait(4); await me.answer('懂'); await me.wait(5); await me.shot('大字做题');
  } },
};
