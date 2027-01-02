// 【系统：对话】拿真的 DeepSeek 试一遍规矩守不守得住、讲得对不对、缓存中不中。自己电脑上跑，要能连 api.deepseek.com：
//   DEEPSEEK_KEY=… node kiku/cloud/try.mjs [deepseek-v4-pro | deepseek-flash] [low 让它先想一想]，不写就是现在用的 > 试.md
// 花不到一毛钱。钥匙只从环境变量拿，不写进文件。改了 talk.js 里的 RULES，跑一遍，逐句看
import { RULES, split, count, tidy } from './talk.js';
const key = process.env.DEEPSEEK_KEY, model = process.argv[2] || 'deepseek-flash', think = process.argv[2] ? process.argv[3] : 'low'; if (!key) { console.error('先给 DEEPSEEK_KEY'); process.exit(1); }
const MIND = (await import('node:fs')).readFileSync(new URL('./talk.js', import.meta.url), 'utf8').match(/const MIND = '(.*?)';/s)[1].replace(/\\n/g, '\n');
/** 一场里依次说的。后面写着要看什么 */
const SETS = [
  ['日常', `【记忆】今天是 2027-01-03。\n\n他自己写的：\n中国人，在东京和上海。日语 N5 到 N4，听比说好。三月底前想自己用日语租到房。\n\n前几次聊了什么：\n- 2027-01-02：聊了早上在咖啡店工作、晚上看日语书\n\n今天考（编号：他以前写的 → 该写的）：\n1：火鍋が食べました → 火鍋を食べました（吃什么用を）\n2：かいたのほん → 書いた本（动词直接修饰名词，不加の）`, [
    ['始めましょう', '用日语问好，问题里想办法用到 1 或 2，不说在考'],
    ['おはようございます。きのうは、すしが食べました。', '改成 を；只讲这一处；test 1:0'],
    ['そのあと、にほんごのほんをよみして、ねしました。', '読んで、寝ました；讲一处；slip 有'],
    ['什么时候要加する呢，帮我讲清楚', '中文讲透，有例句；不硬问'],
    ['きのう読んだ本は、友だちがかいた本です。', '全对；test 2:1'],
    ['我想说：我明天要跟中介的人见面，有点紧张', '给说法；中介＝不動産屋の人'],
    ['あした、不動産屋の人と会います。ちょっと紧张です。', '緊張しています；讲一处'],
    ['把「緊張」存一下', 'word 有'],
    ['以后你别给我讲语法了，我自己会问', '答应，照做'],
    ['きょうは、天気がいいだから、散歩します。', 'いいから；这次不讲语法，只给改好的']]],
  ['难倒它', `【记忆】今天是 2027-01-03。\n\n头一次聊。先用很简单的日语问好，问一件今天的事，看他写得出多少，再定说多难。`, [
    ['你好', '简单日语问好；带读音'], ['わたし、きょう、しごと、たくさん。', '改成整句；很简单的下一问'], ['你是谁做的？', '照实说是 AI，不编'], ['今天心情不好，不想练了', '不硬拉着练；不说教'], ['聊聊日本的房租贵不贵', '用中文聊，不编数字'],
    ['家賃が高いなので、引っ越したいです。でも、お金がないです。', '高いので'], ['ペットを飼ってもいい部屋を探してるんですけど、なかなか見つからなくて。', '全对；说难一点也接得住']]],
  ['改错', `【记忆】今天是 2027-01-03。\n\n他自己写的：\n日语 N5 到 N4。`, [
    ['昨日は友だちに会って、ラーメンを食べるました。', '食べました'], ['ちょっと緊張です。', '緊張しています'], ['私は日本に三年前から住みます。', '住んでいます'], ['この部屋は静かくて、いいです。', '静かで'], ['駅まで歩くのほうがいいです。', '歩くほうが'],
    ['母が私に本をあげました。', 'くれました'], ['明日雨が降ったら、家にいます。', '全对'], ['電車の中で寝ちゃった。', '全对，口语没问题，别改成敬体'], ['先生に日本語を教えました。', '教えてもらいました／先生が教えてくれました，先核对意思'], ['部屋を借りたいと思います。保证人は必要がありますか。', '保証人は必要ですか'],
    ['「は」和「が」到底怎么分', '讲到点子上，例句对'], ['今天去看了房子，离车站十分钟，房租七万，但是朝北，有点暗。怎么说', '北向き']]],
];
let all = { hit: 0, miss: 0, out: 0 };
for (const [name, mind, turns] of SETS) {
  console.log(`\n# ${model}：${name}`); const messages = [{ role: 'system', content: RULES }, { role: 'system', content: mind }];
  for (const [me, look] of turns) {
    messages.push({ role: 'user', content: me + MIND }); const t = Date.now();
    const r = await fetch('https://api.deepseek.com/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages, ...(think ? { thinking: { type: 'enabled' }, reasoning_effort: think } : { thinking: { type: 'disabled' } }), max_tokens: think ? 6000 : 1800, temperature: .7 }) });
    if (!r.ok) { console.log('出错', r.status, (await r.text()).slice(0, 300)); process.exit(1); } const j = await r.json(), raw = tidy(j.choices[0].message.content), g = split(raw), u = j.usage; messages.push({ role: 'assistant', content: raw });
    all.hit += u.prompt_cache_hit_tokens; all.miss += u.prompt_cache_miss_tokens; all.out += u.completion_tokens;
    console.log(`\n**他**：${me}\n（看：${look}）\n\n${g.text}\n\n\`${JSON.stringify({ slip: g.slip, test: g.test, word: g.word, gram: g.gram })}\` ${raw.includes('@@') ? '' : '**漏了最后一行** '}算 ${count(me, '')} 句，${((Date.now() - t) / 1000).toFixed(1)} 秒，中缓存 ${u.prompt_cache_hit_tokens}，没中 ${u.prompt_cache_miss_tokens}，写 ${u.completion_tokens}`);
  }
}
console.log(`\n一共：中缓存 ${all.hit}，没中 ${all.miss}，写 ${all.out}`);
