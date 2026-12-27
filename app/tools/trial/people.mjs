// 【系统：试用】几种人。一人一个小函数，照他的习惯用，不照设计的路走。加一个人：往下面加一条，who 写他是谁，run 写他怎么用。
import { DAY, HOUR, MIN } from './kit.mjs';

/** 首页那个大的绿键。新用户是「开始听」，回来的是「继续听」「练一练」「再听一遍」 */
const GO = /开始听|继续听|练一练|再听一遍/;
const start = async (me) => { if (!await me.tap(GO)) me.think('不知道按哪里'); await me.wait(1); };
const home = async (me) => { for (let i = 0; i < 4 && me.last?.hash !== '#/'; i++) if (!await me.tap(/^(返回|退出|关闭)$/, { quiet: true }) && !await me.tap(/^首页$/, { quiet: true })) break; await me.wait(1); };
/** 坐着听这么多秒；放完一段出了题，照 how 答 */
const listen = async (me, secs, how) => { const end = Date.now() + secs * 1000; while (Date.now() < end) { if (how && await me.quiz()) { await me.wait(how === '乱' ? 0.5 : 2.5); await me.answer(how); await me.wait(3); } await me.wait(1); } };
/** 自己去找「练一练」：首页 → 便利店 → 结账 → 对方常说里的一行 */
const toDrill = async (me) => { await home(me); if (!await me.tap(/^便利店(?! ·)/)) return; await me.wait(1.5); if (!await me.tap(/^结账$/)) return; await me.wait(1.5); await me.tap('练一练', { quiet: true }) || (await me.tap(/袋子/) && (await me.wait(2), await me.tap('练一练'))); await me.wait(2); };
/** 一组题做到底。自己说的那种，等圈走完，听示范，照 say 说 */
const drill = async (me, how, secs = 150) => {
  const end = Date.now() + secs * 1000; let stuck = 0; if (!/^#\/(drill|review\/go)/.test(me.last?.hash ?? '')) { me.think('没走到做题的地方'); return; }
  while (Date.now() < end && stuck < 14) {
    if (me.sees(/再来一组|结束练习/)) { await me.shot('练完'); return; }
    if (await me.quiz()) { stuck = 0; await me.wait(how === '乱' ? 0.4 : 3); await me.answer(how); await me.wait(2); continue; }
    if (await me.tap(/^(下一句|继续|练完了)$/, { quiet: true }) || await me.tap(how === '乱' ? /^(说出来了|没说出来|听懂了|没听懂|认识|不认识)$/ : /^(说出来了|听懂了|认识)$/, { quiet: true })) { stuck = 0; await me.wait(1); continue; }
    if (await me.tap('听听怎么说', { quiet: true })) { await me.wait(3); continue; }
    stuck++; await me.wait(1);
  }
  me.think(stuck >= 14 ? '不知道下一步按哪里' : '不想做了');
};
const wrongs = async (me, times) => { for (let i = 0; i < times; i++) { await me.wait(2.5); await me.tap('没听懂'); await me.wait(7); await me.tap(/^播放$/, { quiet: true }); } };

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

  不出声: { who: '头一天「换你说」老选错；后两天在电车上复习，只能不出声', secs: 40, run: async (me) => {
    await start(me); await me.tap(/^换你说$/);
    for (const end = Date.now() + me.secs * 1000; Date.now() < end && !me.sees(/^下一段$/);) { if (me.sees(/^选出对应/) && await me.quiz()) { await me.wait(1); await me.answer('乱'); await me.wait(2); } await me.wait(1); }
    await me.leave('睡觉');
    for (const word of ['第二天', '第三天', '第四天']) {
      await me.open({ later: DAY, word }); me.think('看看首页写的是哪天，复习写几句'); if (!await me.tap(/^复习$/)) return; await me.wait(2); await me.shot(`${word}复习`); if (word === '第四天') return;
      if (await me.tap('开始复习')) { await me.wait(2); await me.tap('不方便出声', { quiet: true }); await drill(me, '懂', 120); await me.tap(/^(结束练习|退出)$/); await me.wait(2); } await me.leave();
    }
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
