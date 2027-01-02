/** 浏览器标签页上写什么：跟着页面变，返回记录里也认得出来。哪个地址是哪一页听 moved.ts 的 pageOf；文字在 copy/ */
import { common, forms, grade, sentences, title, vocab } from './copy';
import { getTopics } from './course';
import { headOf } from './engine';
import { pageOf, type PageName } from './moved';
import { getLines } from './phrases';
import { here } from './router';
import { getVocab } from './vocab';
import { nameOf, signOf, whereOf } from './world/names';

const { names } = common;
/** 名字定死的几页。图鉴只写「图鉴」：在页里左右滑到别的街，地址不变，写了街名会不对 */
const NAMES: Partial<Record<PageName, string>> = {
  play: names.listen, review: names.review, reviewGo: names.review, me: names.me, atlas: names.atlas, known: names.known, downloads: names.download, records: names.heard, settings: names.settings,
  words: names.vocab, wordsLearn: vocab.run.learn, wordsGo: vocab.run.review, lines: names.sentences, linesLearn: sentences.run.learn, linesGo: sentences.run.review,
  speak: names.speak, reply: names.reply, topic: names.topic, start: grade.start.title,
};
/** 后面跟着哪件事的几页 */
const TOOLS: Partial<Record<PageName, string>> = { ask: names.phrases, say: names.mine, drill: names.drill, try: names.drill, bank: names.drill, tell: names.retell, talk: names.talkWen };
/** 哪本词书、哪一组句子、哪个话题：名字在内容里，读的就是那一页自己也要读的那一份 */
const SHELVES = {
  wordsBook: { name: names.vocab, get: async () => (await getVocab()).books.map((x) => [x.id, x.name] as const) },
  linesGroup: { name: names.sentences, get: async () => (await getLines()).groups.map((x) => [x.id, x.name] as const) },
  topic: { name: names.topic, get: async () => (await getTopics()).map((x) => [x.id, x.title] as const) },
};
const read = new Map<string, ReadonlyMap<string, string>>();
/** 读过的，当场写全：「句子：收银台」。头一回还没读到，先写「句子」，读到了、人还在这一页，自己补上；没网的，网回来了再读一次。没有这一组的不写 */
function shelved(kind: keyof typeof SHELVES, id: string, path: string): string | undefined {
  const { name, get } = SHELVES[kind], has = read.get(kind);
  if (has) { const it = has.get(id); return it && title.of(name, it); }
  const write = () => { if (here() === path) document.title = titleOf(path); };
  get().then((xs) => { read.set(kind, new Map(xs)); write(); }, () => addEventListener('online', write, { once: true }));
  return name;
}
/** 变形的几页。て形动词、形容词都有，所以一种形前面都写是哪个的：「形容词变形：て形」。没有这种形的不写 */
function formIn(page: PageName, id: string, rule?: string): string | undefined {
  const of = page === 'form' || page === 'formGo' ? (id.startsWith('a-') ? 'adj' : 'verb') : id; if (of !== 'verb' && of !== 'adj') return undefined;
  const kind = forms.title[of], name = forms.name(id);
  switch (page) {
    case 'formsWords': return forms.words[of];
    case 'formsSay': return forms.say.title;
    case 'form': return name && title.of(kind, name);
    case 'formGo': return name && title.of(kind, forms.page.go(id, rule));
    default: return kind;
  }
}
function nameIn(path: string): string | undefined {
  const x = pageOf(path); if (x.to !== undefined) return undefined;
  const { page, id = '' } = x, query = new URLSearchParams(path.split('?')[1] ?? ''), topic = query.get('t');
  if (page === 'search') return query.get('q') || names.search;
  if (page === 'wordsBook' || page === 'linesGroup') return shelved(page, id, path);
  if (page === 'topic' && topic) return shelved(page, topic, path);
  if (page.startsWith('form')) return formIn(page, id, query.get('rule') ?? undefined);
  // 听力题：一个地方有好几段长对话，只写地方分不出来。写短名：标题常常就是答案，短名不会
  if (page === 'detail') { const s = headOf(id)?.s; return s && title.of(names.detail, s); }
  if (!id) return NAMES[page];
  const at = page === 'unit' ? nameOf(id) : page === 'scene' ? signOf(Number(id)) : whereOf(id), tool = TOOLS[page];
  return at && tool ? title.of(tool, at) : at;
}
/** 换了地方的、打不开的，写 App 的名字 */
export function titleOf(path: string): string { const name = nameIn(path); return name ? title.page(name) : title.home; }
