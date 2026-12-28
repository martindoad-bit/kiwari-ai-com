/** 浏览器标签页上写什么：跟着页面变，返回记录里也认得出来。文字在 copy/title.ts */
import { common, title } from './copy';
import { getCourse, getTopics } from './course';
import { headOf } from './engine';
import { FLAGS } from './flags';
import { here } from './router';
import { nameOf, signOf, whereOf } from './world/names';

const { names } = common;
const PAGES: Record<string, string> = { review: names.review, me: names.me, atlas: names.atlas, known: names.known, downloads: names.download, records: names.heard, settings: names.settings, basics: names.basics, speak: names.speak };
/** 带开关（flags.ts）的页：关了网址进不去，标题也不写它的名字 */
const shut = (page: string) => (page === 'atlas' && !FLAGS.atlas) || ((page === 'basics' || page === 'speak') && !FLAGS.basics);
/** 后面跟着哪件事的几页 */
const TOOLS: Record<string, string> = { ask: names.phrases, say: names.mine, drill: names.drill, try: names.drill, tell: names.retell, talk: names.talkWen };
/** 课程和口语里头的几页 */
const INNER: Record<string, string> = { 'basics/go': names.wordReview, 'speak/reply': names.reply, 'speak/swap': names.swap, 'speak/three': names.three };
/** 哪一节、哪张词汇表、哪个话题：名字在课程的内容里，读的就是那一页自己也要读的那一份 */
const SHELVES = {
  lesson: { name: names.basics, get: async () => (await getCourse()).head.lessons.map((x) => [x.id, x.title] as const) },
  words: { name: names.wordList, get: async () => (await getCourse()).head.sets.map((x) => [x.id, x.name] as const) },
  topic: { name: names.three, get: async () => (await getTopics()).map((x) => [x.id, x.title] as const) },
};
const read = new Map<string, ReadonlyMap<string, string>>();
/** 读过的，当场写全：「课程：打招呼，道别，道谢」。头一回还没读到，先写「课程」，读到了、人还在这一页，自己补上；没网的，网回来了再读一次。没有这一节的不写 */
function shelved(kind: keyof typeof SHELVES, id: string, path: string): string | undefined {
  const { name, get } = SHELVES[kind], has = read.get(kind);
  if (has) { const it = has.get(id); return it && title.of(name, it); }
  const write = () => { if (here() === path) document.title = titleOf(path); };
  get().then((xs) => { read.set(kind, new Map(xs)); write(); }, () => addEventListener('online', write, { once: true }));
  return name;
}
function inner(page: string, id: string, part: string, query: string, path: string): string | undefined {
  const topic = page === 'speak' && id === 'three' && new URLSearchParams(query).get('t');
  return page === 'basics' && part && (id === 'lesson' || id === 'words') ? shelved(id, part, path) : topic ? shelved('topic', topic, path) : INNER[`${page}/${id}`];
}

export function titleOf(path: string): string {
  const [where, query] = path.split('?'), [page = '', id = '', part = ''] = where.split('/').filter(Boolean);
  const at = (page === 'unit' ? nameOf(id) : page === 'scene' ? signOf(Number(id)) : id ? whereOf(id) : '') || undefined;
  const name = page === 'search' ? new URLSearchParams(query ?? '').get('q') || names.search
    : page === 'unit' && part === 'bank' ? at && title.of(names.drill, at)
    : page === 'play' ? at ?? (id ? undefined : names.listen)
    // 听力题：一个地方有好几段长对话，只写地方分不出来。写短名：标题常常就是答案，短名不会
    : page === 'detail' ? headOf(id)?.s && title.of(names.detail, headOf(id)!.s!)
    : TOOLS[page] ? at && title.of(TOOLS[page], at) : shut(page) ? undefined : id && (page === 'basics' || page === 'speak') ? inner(page, id, part, query ?? '', path) : PAGES[page] ?? (page === 'unit' || page === 'scene' ? at : undefined);
  return name ? title.page(name) : title.home;
}
