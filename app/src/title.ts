/** 浏览器标签页上写什么：跟着页面变，返回记录里也认得出来。文字在 copy/title.ts */
import { common, title } from './copy';
import { FLAGS } from './flags';
import { nameOf, signOf, whereOf } from './world/names';

const { names } = common;
const PAGES: Record<string, string> = { review: names.review, me: names.me, atlas: names.atlas, known: names.known, downloads: names.download, records: names.heard, settings: names.settings };
/** 带开关（flags.ts）的页：关了网址进不去，标题也不写它的名字 */
const shut = (page: string) => page === 'atlas' && !FLAGS.atlas;
/** 后面跟着哪件事的几页 */
const TOOLS: Record<string, string> = { ask: names.phrases, say: names.mine, drill: names.drill, try: names.drill, tell: names.retell, talk: names.talkWen };
export function titleOf(path: string): string {
  const [where, query] = path.split('?'), [page = '', id = '', part = ''] = where.split('/').filter(Boolean);
  const at = (page === 'unit' ? nameOf(id) : page === 'scene' ? signOf(Number(id)) : id ? whereOf(id) : '') || undefined;
  const name = page === 'search' ? new URLSearchParams(query ?? '').get('q') || names.search
    : page === 'unit' && part === 'bank' ? at && title.of(names.drill, at)
    : page === 'play' ? at ?? (id ? undefined : names.listen)
    : TOOLS[page] ? at && title.of(TOOLS[page], at) : shut(page) ? undefined : PAGES[page] ?? (page === 'unit' || page === 'scene' ? at : undefined);
  return name ? title.page(name) : title.home;
}
