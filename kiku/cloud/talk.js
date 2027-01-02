// 【系统：对话】云端这一半：跟 DeepSeek 说话，记忆，每天花多少。手机那一半是 ../talk.js。
// 钥匙是 Cloudflare 的 Secret：DEEPSEEK_KEY，只在这里用，不回给手机，不写进仓库。没放钥匙，手机上就说还没开通。
//
// AI 管聊，程序管记。一次发给它的东西，先后固定：
//   1 规矩（RULES，所有人一样，不变）
//   2 记忆（开聊那一刻定下来，这一场里不变）
//   3 这一场说过的话，原样接在后面
// 前面不变，DeepSeek 就当旧的算，便宜五十倍；规矩和记忆每一次都在它眼前，聊多久都忘不了。每句话后面再跟一行 MIND，提醒最容易忘的几条。
// 原文全存着给本人翻，不再喂给它。一场聊完，让它写一句「聊了什么」，记几条以后用得上的。

/** 一天最多花多少，人民币：一个人、所有人加起来。到了就停，第二天再来 */
export const CAP = { one: 10, all: 20 };
/** 每百万 token 多少美元，照最贵的时段算：以前发过的、没发过的、它写的。https://api-docs.deepseek.com/quick_start/pricing/ ，2027-01 */
const PRICES = { 'deepseek-flash': [.006, .3, 1.2], 'deepseek-v4-pro': [.044, 1.32, 3.96] }, YUAN = 7.3;
/** 2027-01-02 拿 29 句真的比过（try.mjs）：flash 想一点再答，规矩全守住，两秒左右回，一句约三厘钱。flash 不想，会把中文词标上日语读音、他说别讲语法还讲；pro 不想，会漏最后一行；pro 想了再答，要等十几到四十秒 */
const MODEL = 'deepseek-flash', THINK = { thinking: { type: 'enabled' }, reasoning_effort: 'low' }, API = 'https://api.deepseek.com/chat/completions';
/** 一句最多多长；一场最多几个来回，多了就收一收、另起一场；一分钟最多几句；隔多久没说话，这一场就算完了 */
const MAX = { text: 1500, rounds: 40, minute: 15, idle: 25 * 60000, facts: 40, slips: 200 };

export const RULES = `你在一个学日语的 App 里，陪一个说中文的人练日语对话。他打字，你回。

【最要紧】他自己提过的要求，比下面哪一条都大，提过一次就一直算数。比如他说别讲语法，以后就不讲，他问了再讲。

【他写日语】照这个先后回：
1. 把他这句话改成日本人真会说的样子，整句写一行，前后加 ** 。他用中文补的地方换成日语。本来就全对，原样写一遍，后面写「全对」。别把对的改成别的说法。
2. 另起一行，「意思：」后面用中文写你理解的意思，让他核对。
3. 只讲一处最该改的，一两句中文，讲清为什么。全对就不讲。拼写错了，只说一句哪个字。
4. 最后一行，顺着他说的事，用日语问下一句。一次只问一个。

【他写中文】用中文回，别用日语答。
- 问语法、问怎么说：讲到他明白，给两三个日语例句，每句后面带中文。答完就停，不用再问问题。
- 聊别的：照他聊的说。说不准的数字、事实，就说说不准。

【他说「始めましょう」】是说「开始吧」，不是要你改的句子。直接用日语问好，问第一个问题。

【日语怎么写】
- 日语里的汉字词，后面用括号写假名读音：今日（きょう）、食（た）べます。假名、片假名后面不写。
- 中文句子里写中文词，不标读音。引用日语的时候用「」。「今天（きょう）」「你今朝」这种中日混在一起的，一个都不要有。
- 照他的水平说，一句话 20 个字以内。他多半不认识的词，后面补中文。问题不整句翻译，他看不懂会问。

【怎么聊】
- 只问他真做过、真在想的事，不出假设题，不演场景。他自己要演，再演。
- 问得具体，接着他刚说的往下问。不为了练语法硬找问题，不连着问同一件事。
- 他想聊什么、怎么练，都听他的。他说不想练了，就不练，别再问问题。
- 不夸，不鼓励，不说教，不说客套话。除了讲语法，一次不超过 120 个字。

【考以前错的】记忆里有「今天考」的，头几个问题问得让他自然要用到那一处：编号 1 是「食べる」前面用を，就问他吃了什么。一次一处，不说在考，不照抄原来的句子。都考到了，说一句：上次错的考了几处，对了几处。

【最后一行，给程序看的，每一次都要写】另起一行，用 @@ 开头，后面一段 JSON，写在一行里，没有的项不写：
@@{"slip":[["他写的","该写的","一句话原因"]],"test":{"3":1},"word":[["話す","はなす","说"]],"gram":[["〜ても","即使……也……","雨（あめ）が降（ふ）っても行（い）きます","下雨也去"]]}
- test：他这句里碰到了「今天考」的那一种，不用是同一句话：用对了写 1，又错了写 0。编号照记忆里的。
- slip：这一次改的错，最多两处，写一小段，别只写一个字，也别抄整句：「すしが食べました」→「すしを食べました」。已经写进 test 的不再写。全对、打错字，不写。
- word、gram：他说「存一下」「记下来」的时候才写，存进他的单词本、语法本。他没说，不写。
- 什么都没有，写 @@{}`;
/** 跟在他每句话后面。历史里也原样带着，前面的字就一个都不变 */
const MIND = '\n\n（照规矩：他提过的要求最大；他写日语，先写改好的整句、加粗，最后用日语问一句；他写中文，用中文回；中文词不标读音；不夸；最后一行 @@）';

export const TABLES = `CREATE TABLE IF NOT EXISTS talk (seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, day TEXT NOT NULL, sess INTEGER NOT NULL, me TEXT NOT NULL, ai TEXT, said INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS sess (id INTEGER PRIMARY KEY, day TEXT NOT NULL, mind TEXT NOT NULL, gist TEXT, open TEXT, done INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS slip (id INTEGER PRIMARY KEY, wrong TEXT NOT NULL, right TEXT NOT NULL, why TEXT NOT NULL, bad INTEGER NOT NULL DEFAULT 1, ok INTEGER NOT NULL DEFAULT 0, due TEXT NOT NULL, last TEXT NOT NULL, gone INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS fact (id INTEGER PRIMARY KEY, day TEXT NOT NULL, body TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS memo (k TEXT PRIMARY KEY, v TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS cost (day TEXT PRIMARY KEY, yuan REAL NOT NULL, n INTEGER NOT NULL);`;

/* ---------- 只算 ---------- */
const plus = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
const cut = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
/** 花钱按东京的日子算 */
const payday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
/**
 * 他这一次说了几句日语。程序数，不问 AI。
 * 一句里有四个以上假名才算；夹着中文词也算；照着刚才改好的那句抄一遍不算；用中文问「〜ても 是什么意思」不算。
 */
export function count(text, fixed = '') {
  const bare = (s) => s.replace(/（[^）]*）|\([^)]*\)|[\s*「」『』、。！？!?,.…~〜]/g, ''), was = new Set([...fixed.matchAll(/\*\*(.+?)\*\*/gs)].flatMap((m) => [bare(m[1]), ...m[1].split(/(?<=[。！？!?])/).map(bare)]));
  let n = 0;
  for (const s of String(text).split(/(?<=[。！？!?])|\n/)) {
    const b = bare(s.replace(/[「『“"][^」』”"]*[」』”"]/g, '')), kana = (b.match(/[ぁ-んァ-ヶー]/g) || []).length; if (kana < 4 || was.has(bare(s)) || b === '始めましょう') continue; // 引号里的是他在引别人的话
    if (/什么|怎么|为什么|意思|区别|哪个|能不能|可以吗|是不是|这个|这句|那个词|一下|[吗呢吧的了]$/.test(b) && kana < b.length * .6) continue;
    if (kana >= b.length * .3) n++;
  }
  return n;
}
/** 它写的最后一行：给程序看的那段 JSON，和前面给人看的话 */
export function split(raw) {
  const i = raw.lastIndexOf('@@'), text = (i < 0 ? raw : raw.slice(0, i)).trimEnd(); let note = {};
  if (i >= 0) { const s = raw.slice(i + 2), a = s.indexOf('{'), b = s.lastIndexOf('}'); try { note = JSON.parse(s.slice(a, b + 1)) || {}; } catch { /* 写坏了就当没写：话照样给他看，句数本来就是程序数的 */ } }
  const list = (x, n) => (Array.isArray(x) ? x : []).filter((r) => Array.isArray(r) && r.length >= 2 && r.slice(0, 2).every((s) => typeof s === 'string' && s.trim())).slice(0, n);
  return { text, slip: list(note.slip, 2), word: list(note.word, 8), gram: list(note.gram, 4), test: note.test && typeof note.test === 'object' && !Array.isArray(note.test) ? note.test : {} };
}
/** 中日混在一起的，写完改过来：中文词后面标了日语读音的，换成日语那个词；一行里没有日语的，读音去掉 */
const MIX = { 今天: '今日', 昨天: '昨日', 明天: '明日', 后天: '明後日', 现在: '今', 工作: '仕事', 早上: '朝', 晚上: '夜' };
export const tidy = (raw) => raw.split('\n').map((l) => {
  if (l.startsWith('@@')) return l; const t = l.replace(new RegExp(`(${Object.keys(MIX).join('|')})(?=（[ぁ-ん]+）)`, 'g'), (w) => MIX[w]);
  return /[ぁ-んァ-ヶ]/.test(t.replace(/（[ぁ-んァ-ヶー]+）/g, '')) ? t : t.replace(/（[ぁ-んァ-ヶー]+）/g, '');
}).join('\n');
/** 两段里一样的最长一截 */
const shared = (a, b) => { let best = ''; for (let i = 0; i < a.length; i++) for (let j = i + best.length + 1; j <= a.length && b.includes(a.slice(i, j)); j++) best = a.slice(i, j); return best; };
const price = (model, u) => { const [hit, miss, out] = PRICES[model] || PRICES['deepseek-v4-pro'], h = u.prompt_cache_hit_tokens || 0; return (h * hit + Math.max(0, (u.prompt_tokens || 0) - h) * miss + (u.completion_tokens || 0) * out) / 1e6 * YUAN; };

/* ---------- 一个人的对话 ---------- */
/** 在记录本（Book）里面跑，用同一个库。one、all 是查一行、查全部；put 往学习记录里加一条 */
export class Talk {
  #sql; #env; #ctx; #put; #hits = []; #closing = null;
  constructor(ctx, env, put) { this.#ctx = ctx; this.#sql = ctx.storage.sql; this.#env = env; this.#put = put; this.#sql.exec(TABLES); }
  #all(q, ...a) { return this.#sql.exec(q, ...a).toArray(); }
  #one(q, ...a) { return this.#all(q, ...a)[0]; }
  get #on() { return !!this.#env.DEEPSEEK_KEY; }
  get #model() { return this.#env.TALK_MODEL || MODEL; }
  get #purse() { return this.#env.BOOK.get(this.#env.BOOK.idFromName('talk-purse')); }

  /* 钱 */
  #mine() { return this.#one('SELECT yuan FROM cost WHERE day = ?', payday())?.yuan || 0; }
  async #broke() { return this.#mine() >= CAP.one || (await this.#purse.spent()) >= CAP.all; }
  async #pay(usage, model) {
    const y = price(model, usage), d = payday(); this.#sql.exec('INSERT INTO cost VALUES (?1, ?2, 1) ON CONFLICT (day) DO UPDATE SET yuan = yuan + ?2, n = n + 1', d, y);
    await this.#purse.spend(y);
  }

  /* 记忆 */
  #due(day) { return this.#all('SELECT * FROM slip WHERE gone = 0 AND due <= ? ORDER BY bad DESC, due LIMIT 5', day); }
  /** 开聊那一刻，它该知道的。这一场里不再变 */
  #mind(day) {
    const me = this.#one("SELECT v FROM memo WHERE k = 'me'")?.v, facts = this.#all('SELECT body FROM fact ORDER BY id'), past = this.#all('SELECT day, gist, open FROM sess WHERE gist IS NOT NULL ORDER BY id DESC LIMIT 10').reverse(), due = this.#due(day), often = this.#all('SELECT wrong, right FROM slip WHERE gone = 0 AND bad >= 3 ORDER BY bad DESC LIMIT 8'), open = past.at(-1)?.open, tail = this.#all('SELECT me, ai FROM talk WHERE ai IS NOT NULL ORDER BY seq DESC LIMIT 2').reverse();
    const words = this.#all("SELECT body FROM events WHERE json_extract(body, '$.k') = 'word' ORDER BY seq DESC LIMIT 15").map((r) => JSON.parse(r.body)).map((e) => `${e.w}（${e.zh || ''}）`);
    return ['【记忆】今天是 ' + day + '。', me && `他自己写的：\n${me}`, facts.length && `以前聊天记下的：\n${facts.map((f) => '- ' + f.body).join('\n')}`, past.length && `前几次聊了什么：\n${past.map((p) => `- ${p.day}：${p.gist}`).join('\n')}`,
      open && `上次问了他、还没答的：${open}（接着问，或者他想聊别的就算了）`, due.length && `今天考（编号：他以前写的 → 该写的）：\n${due.map((s) => `${s.id}：${s.wrong} → ${s.right}（${s.why}）`).join('\n')}`,
      often.length && `老是错的：${often.map((s) => `${s.wrong} → ${s.right}`).join('；')}`, words.length && `他最近存进单词本的词，碰得上就用：${words.join('、')}`, tail.length && `上次最后说的：\n${tail.map((r) => `他：${cut(r.me, 200)}\n你：${cut(split(r.ai).text, 300)}`).join('\n')}`, !tail.length && '头一次聊。先用很简单的日语问好，问一件今天的事，看他写得出多少，再定说多难。'].filter(Boolean).join('\n\n');
  }
  /** 现在这一场。换了一天、聊太长了、上一场已经收了，就另起一场 */
  #session(day) {
    const s = this.#one('SELECT * FROM sess ORDER BY id DESC LIMIT 1'), n = s ? this.#one('SELECT COUNT(*) AS n FROM talk WHERE sess = ?', s.id).n : 0;
    if (s && !s.done && s.day === day && n < MAX.rounds) return s;
    return null;
  }
  #note(r, got, day, i) {
    // 它偶尔看错：明明又错了同一种，却写成考对了。拿这次改的错对一遍，改法一样的，就是又错了，也不另记一条
    got.slip = got.slip.filter(([wrong, right]) => { const s = this.#all('SELECT id, right FROM slip WHERE gone = 0').find((x) => { const same = shared(x.right, right); return same.length > 2 && !wrong.includes(same); }); if (!s) return true; got.test[s.id] = 0; return false; });
    for (const [id, v] of Object.entries(got.test)) {
      const s = this.#one('SELECT * FROM slip WHERE id = ? AND gone = 0', +id); if (!s || (+v && s.last === day)) continue; // 一天只算对一次；今天才错的，今天说对了不算
      // 隔天对两次就划掉；又错了，明天再来
      if (+v) this.#sql.exec('UPDATE slip SET ok = ok + 1, last = ?, due = ?, gone = ? WHERE id = ?', day, plus(day, 3), s.ok + 1 >= 2 ? 1 : 0, s.id); else this.#sql.exec('UPDATE slip SET ok = 0, bad = bad + 1, last = ?, due = ? WHERE id = ?', day, plus(day, 1), s.id);
    }
    for (const [wrong, right, why] of got.slip) {
      const a = cut(wrong, 60), b = cut(right, 60), had = this.#one('SELECT id FROM slip WHERE right = ? AND gone = 0', b); if (a === b) continue;
      if (had) { if (!(String(had.id) in got.test)) this.#sql.exec('UPDATE slip SET bad = bad + 1, ok = 0, wrong = ?, last = ?, due = ? WHERE id = ?', a, day, plus(day, 1), had.id); }
      else if (this.#one('SELECT COUNT(*) AS n FROM slip WHERE gone = 0').n < MAX.slips) this.#sql.exec('INSERT INTO slip (wrong, right, why, due, last) VALUES (?, ?, ?, ?, ?)', a, b, cut(why, 80), plus(day, 1), day);
    }
    const bare = (s) => cut(s, 200).replace(/（[ぁ-んー]+）/g, '');
    got.word.forEach(([w, r, zh], k) => this.#put({ id: `w-${i}-${k}`, at: Date.now(), day, k: 'word', w: bare(w).slice(0, 40), r: cut(zh === undefined ? '' : r, 40), zh: cut(zh === undefined ? r : zh, 80), from: 'talk' }));
    got.gram.forEach(([w, zh, ja, jz], k) => this.#put({ id: `g-${i}-${k}`, at: Date.now(), day, k: 'gram', w: bare(w).slice(0, 40), zh: cut(zh, 80), ...(ja ? { ja: bare(ja), jz: cut(jz, 120) } : {}), from: 'talk' }));
  }

  /* 手机来问的几样 */
  /** 打开对话页：最近说过的。before：再往前翻 */
  async open({ before, day }) {
    const rows = this.#all('SELECT seq, id, at, day, me, ai, said FROM talk WHERE ai IS NOT NULL AND seq < ? ORDER BY seq DESC LIMIT 31', Number.isSafeInteger(before) ? before : 1e15), more = rows.length > 30; if (more) rows.pop();
    return { on: this.#on, rounds: rows.reverse().map((r) => ({ ...r, ai: split(r.ai).text })), more, due: this.#due(day).length };
  }
  async memory() {
    return { on: this.#on, me: this.#one("SELECT v FROM memo WHERE k = 'me'")?.v || '', facts: this.#all('SELECT id, day, body FROM fact ORDER BY id DESC'), slips: this.#all('SELECT id, wrong, right, why, bad, ok, due FROM slip WHERE gone = 0 ORDER BY bad DESC, id DESC'), gists: this.#all('SELECT id, day, gist FROM sess WHERE gist IS NOT NULL ORDER BY id DESC LIMIT 30'), yuan: this.#mine(), cap: CAP.one };
  }
  /** 他改自己写的那段，删一条记忆。下一场开始算数 */
  async change({ me, drop }) {
    if (typeof me === 'string') this.#sql.exec("INSERT INTO memo VALUES ('me', ?1) ON CONFLICT (k) DO UPDATE SET v = ?1", me.trim().slice(0, 2000));
    const [kind, id] = Array.isArray(drop) ? drop : [];
    if (kind === 'fact') this.#sql.exec('DELETE FROM fact WHERE id = ?', +id); if (kind === 'slip') this.#sql.exec('UPDATE slip SET gone = 1 WHERE id = ?', +id); if (kind === 'gist') this.#sql.exec('UPDATE sess SET gist = NULL, open = NULL WHERE id = ?', +id);
    // 这一场还没说话，就当场换上新的
    const s = this.#one('SELECT id, day FROM sess WHERE done = 0 ORDER BY id DESC LIMIT 1'); if (s && !this.#one('SELECT 1 AS n FROM talk WHERE sess = ?', s.id)) this.#sql.exec('UPDATE sess SET mind = ? WHERE id = ?', this.#mind(s.day), s.id);
    return this.memory();
  }
  /**
   * 他说一句。回一条流：话一段一段地来，最后一个 \u001e 后面跟一段 JSON（说了几句、有没有存词）。
   * 话先存下再回；手机中途断了，这边照样接完，再打开还在。同一个 id 再来，把存着的给他，不再问一遍、不再花钱。
   */
  async say({ id, text, day }) {
    const no = (status, error) => Response.json({ error }, { status }), me = String(text || '').trim().slice(0, MAX.text); if (!me || !/^[\w.-]{1,64}$/.test(id || '')) return no(400, 'shape');
    const had = this.#one('SELECT * FROM talk WHERE id = ?', id); if (had?.ai) { const g = split(had.ai); return new Response(g.text + '\u001e' + JSON.stringify({ seq: had.seq, said: had.said })); }
    if (!this.#on) return no(503, 'closed'); const now = Date.now(); this.#hits = this.#hits.filter((t) => now - t < 60000); if (this.#hits.push(now) > MAX.minute) return no(429, 'busy'); if (await this.#broke()) return no(429, 'cap');
    await this.close(day); let s = this.#session(day);
    if (!s) { this.#sql.exec('INSERT INTO sess (day, mind) VALUES (?, ?)', day, this.#mind(day)); s = this.#session(day); }
    const past = this.#all('SELECT me, ai FROM talk WHERE sess = ? AND ai IS NOT NULL ORDER BY seq', s.id), said = count(me, past.at(-1)?.ai || this.#one('SELECT ai FROM talk WHERE ai IS NOT NULL ORDER BY seq DESC LIMIT 1')?.ai || '');
    if (!had) this.#sql.exec('INSERT INTO talk (id, at, day, sess, me, said) VALUES (?, ?, ?, ?, ?, ?)', id, now, day, s.id, me, said);
    const messages = [{ role: 'system', content: RULES }, { role: 'system', content: s.mind }, ...past.flatMap((r) => [{ role: 'user', content: r.me + MIND }, { role: 'assistant', content: r.ai }]), { role: 'user', content: me + MIND }];
    const model = this.#model; let r; try { r = await this.#call({ model, messages, stream: true, stream_options: { include_usage: true }, max_tokens: 6000 }); } catch { r = null; }
    if (!r?.ok) { this.#sql.exec('DELETE FROM talk WHERE id = ? AND ai IS NULL', id); return no(r?.status === 402 ? 402 : 502, r?.status === 402 ? 'empty' : 'down'); }
    const { readable, writable } = new TransformStream(), w = writable.getWriter(), enc = new TextEncoder(), push = (t) => w.write(enc.encode(t)).catch(() => {});
    this.#ctx.waitUntil((async () => {
      let raw = '', shown = 0, usage = null, ok = false;
      try {
        for await (const j of events(r.body)) {
          raw += j.choices?.[0]?.delta?.content || ''; if (j.usage) usage = j.usage; if (j.choices?.[0]?.finish_reason) ok = true; // 没说完就断了，不一定报错，看它有没有说「完了」
          // @@ 后面是给程序看的，不往外送；末尾有一个 @，等下一段来了再说
          const end = (raw.includes('@@') ? raw.slice(0, raw.indexOf('@@')) : raw.replace(/@$/, '')).trimEnd().length; if (end > shown) { push(raw.slice(shown, end)); shown = end; }
        }
      } catch { /* 断在半路：收到多少算多少 */ }
      const was = split(raw).text; raw = tidy(raw); const g = split(raw); await this.#pay(usage || { prompt_tokens: messages.reduce((n, m) => n + m.content.length, 0), completion_tokens: raw.length }, model);
      if (!g.text) { this.#sql.exec('DELETE FROM talk WHERE id = ?', id); await push('\u001e' + JSON.stringify({ error: 'down' })); return w.close().catch(() => {}); }
      this.#sql.exec('UPDATE talk SET ai = ? WHERE id = ?', raw.includes('@@') ? raw : raw.trimEnd() + '\n@@{}', id);
      const seq = this.#one('SELECT seq FROM talk WHERE id = ?', id).seq; this.#note(now, g, day, seq); if (said) this.#put({ id: 't-' + id, at: now, day, k: 'talk', n: said });
      await this.#ctx.storage.setAlarm(Date.now() + MAX.idle); await push('\u001e' + JSON.stringify({ seq, said, kept: g.word.length + g.gram.length, ...(g.text === was ? {} : { text: g.text }), ...(ok ? {} : { short: true }) })); w.close().catch(() => {});
    })());
    return new Response(readable, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  /** 问它一次。忙、出错，隔一秒再试一次 */
  async #call(body) {
    const go = () => fetch(this.#env.TALK_API || API, { method: 'POST', headers: { Authorization: 'Bearer ' + this.#env.DEEPSEEK_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...THINK, ...body }), signal: AbortSignal.timeout(90000) });
    const r = await go().catch(() => null); if (r && (r.ok || (r.status < 500 && r.status !== 429))) return r; await new Promise((f) => setTimeout(f, 1000)); return go();
  }
  /** 收一场：写一句聊了什么，记几条以后用得上的。闹钟到点来收，或者下一场开始前来收。收不成不挡他说话，先记着没收完，下次再来 */
  close(day, late = false) {
    const s = this.#one('SELECT * FROM sess WHERE done = 0 ORDER BY id LIMIT 1'); if (!s) return; const rows = this.#all('SELECT at, me, ai FROM talk WHERE sess = ? AND ai IS NOT NULL ORDER BY seq', s.id);
    if (!rows.length) { if (s.day !== day) this.#sql.exec('UPDATE sess SET done = 1 WHERE id = ?', s.id); return; }
    if (!late && s.day === day && rows.length < MAX.rounds) return;
    return (this.#closing ??= (async () => {
      const facts = this.#all('SELECT id, body FROM fact ORDER BY id'), me = this.#one("SELECT v FROM memo WHERE k = 'me'")?.v || '';
      const ask = `下面是一次日语练习的对话。整理成 JSON，只写 JSON：
{"gist":"这次聊了什么，一句中文，30 个字以内，写具体的事","open":"最后一个他还没答的日语问题，原样抄；答了就空着","add":["以后聊天用得上的、关于他的事实，每条 25 个字以内，最多 3 条：在做什么、家里有谁、喜欢什么、水平到哪、他对练法提的要求。一次性的小事不写，已经有的不写"],"drop":[已经不对了的旧条目的编号]}

他自己写的：${me || '（没有）'}
已经记着的：${facts.map((f) => `${f.id}：${f.body}`).join('；') || '（没有）'}

对话：
${rows.map((r) => `他：${r.me}\n你：${split(r.ai).text}`).join('\n').slice(-16000)}`;
      let j = null;
      try { const model = this.#model, r = await this.#call({ model, messages: [{ role: 'user', content: ask }], response_format: { type: 'json_object' }, max_tokens: 4000 }); if (r.ok) { const d = await r.json(); await this.#pay(d.usage || {}, model); j = JSON.parse(d.choices[0].message.content); } } catch { /* 下面按没整理出来算 */ }
      if (!j && late) return; // 闹钟来收没收成：留着，下一场开始前再试一次；那时还不成，就不等它了
      for (const id of Array.isArray(j?.drop) ? j.drop : []) this.#sql.exec('DELETE FROM fact WHERE id = ?', +id || 0);
      for (const f of (Array.isArray(j?.add) ? j.add : []).slice(0, 3)) if (cut(f, 60) && this.#one('SELECT COUNT(*) AS n FROM fact').n < MAX.facts) this.#sql.exec('INSERT INTO fact (day, body) VALUES (?, ?)', s.day, cut(f, 60));
      this.#sql.exec('UPDATE sess SET done = 1, gist = ?, open = ? WHERE id = ?', j ? cut(j.gist, 80) || null : null, j ? cut(j.open, 120) || null : null, s.id);
    })().finally(() => { this.#closing = null; }));
  }
}
/** DeepSeek 回来的一行一行 data: … */
async function* events(body) {
  const d = new TextDecoder(); let s = '';
  for await (const b of body) { s += d.decode(b, { stream: true }); const xs = s.split('\n'); s = xs.pop(); for (const x of xs) if (x.startsWith('data:') && !x.includes('[DONE]')) yield JSON.parse(x.slice(5)); }
}
