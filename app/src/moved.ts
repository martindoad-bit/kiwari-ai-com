/**
 * 一个地址到哪一页：外壳从这里拿（pageOf）。App 里有哪些地址，只写在 PAGES 这一张表里；标签页上写什么在 title.ts。
 * 用法：
 *   const at = pageOf(path);
 *   at.to 有：这个地址现在没有了（旧版的、开关关了的），用 router 的 up(at.to) 过去，不画。用 up 不用 replace：上一页正好就是那儿的，退回去，不会按一次返回还在原地
 *   没有：照 at.page 画。at.full 占满屏，自己画 Task，不出底下四个标签；at.tab 亮哪个标签
 *   at.up：直接打开的（没有上一页），返回去哪。占满屏的都有：那一包脚本没读到时，外壳照它给一个能走的叉。四个标签的首页没有
 */
import { FLAGS } from './flags';

export type Tab = 'home' | 'review' | 'atlas' | 'me';
/** 1.1-Q1、1.1-02 在 1.1 里 */
const unitIn = (id: string) => `/unit/${id.split('-')[0]}`;
/** 地址、哪一页、亮哪个标签（full 是占满屏）、返回去哪。:id 后面多出来的不管，别的要一字不差。先对上的算，所以 /lines/learn 在 /lines/:id 前面，/forms/:id/go 在 /forms/:id 前面 */
const PAGES = [
  ['/', 'home', 'home'],
  ['/search', 'search', 'home', '/'],
  ['/scene/:id', 'scene', 'home', '/'],
  ['/unit/:id/bank', 'bank', 'full', '/unit/:id'],
  // 这一件在哪个地方，内容里才知道：返回去哪，页面自己算（world 的 upOf）
  ['/unit/:id', 'unit', 'home'],
  ['/play', 'play', 'full', '/'],
  ['/play/:id', 'play', 'full', '/'],
  ['/tell/:id', 'tell', 'full', '/play/:id'],
  ['/detail/:id', 'detail', 'full', '/play/:id'],
  // 一件事，或者一段对话。长对话算哪件事，内容里才知道，先回首页；页面自己算得准（TalkFrom 的 outOf）
  ['/talk/:id', 'talk', 'full', (id: string) => (/^\d+\.\d+$/.test(id) ? `/say/${id}` : id.includes('-') ? unitIn(id) : '/')],
  ['/ask/:id', 'ask', 'full', unitIn],
  ['/say/:id', 'say', 'full', '/unit/:id'],
  ['/drill/:id', 'drill', 'full', '/unit/:id'],
  ['/try/:id', 'try', 'full', '/unit/:id'],

  ['/words', 'words', 'home', '/'],
  ['/words/learn', 'wordsLearn', 'full', '/words'],
  ['/words/go', 'wordsGo', 'full', '/words'],
  ['/words/book/:id', 'wordsBook', 'home', '/words'],
  ['/lines', 'lines', 'home', '/'],
  ['/lines/learn', 'linesLearn', 'full', '/lines'],
  ['/lines/go', 'linesGo', 'full', '/lines'],
  ['/lines/:id', 'linesGroup', 'home', '/lines'],
  // 变形，从寺子屋（0 号）进。一种形的编号，形容词的都是 a- 开头
  ['/forms/:id/go', 'formsGo', 'full', '/forms/:id'],
  ['/forms/:id/say', 'formsSay', 'full', '/forms/:id'],
  ['/forms/:id/words', 'formsWords', 'home', '/forms/:id'],
  ['/forms/:id', 'forms', 'home', '/scene/0'],
  ['/form/:id/go', 'formGo', 'full', '/form/:id'],
  ['/form/:id', 'form', 'home', (id: string) => `/forms/${id.startsWith('a-') ? 'adj' : 'verb'}`],
  ['/speak', 'speak', 'home', '/'],
  ['/speak/reply', 'reply', 'full', '/speak'],
  // 正在聊的那个话题，先回选话题那一屏
  ['/speak/topic', 'topic', 'full', (_: string, q: URLSearchParams) => (q.has('t') ? '/speak/topic' : '/speak')],
  ['/start', 'start', 'full', '/'],

  ['/review', 'review', 'review'],
  ['/review/go', 'reviewGo', 'full', '/review'],
  ['/atlas', 'atlas', 'atlas'],
  ['/me', 'me', 'me'],
  ['/known', 'known', 'me', '/me'],
  ['/records', 'records', 'me', '/me'],
  ['/downloads', 'downloads', 'me', '/me'],
  ['/settings', 'settings', 'me', '/me'],
] as const;

/** missing：没有这个地址，写「找不到这个页面」 */
export type PageName = (typeof PAGES)[number][1] | 'missing';
export interface Page { page: PageName; /** 哪件事、哪一段、哪本、哪一组、哪种形 */ id?: string; /** 只有 /play/段落/第几句 有，认数字用 router 的 lineIn */ line?: string; full: boolean; /** 占满屏的、找不到的没有 */ tab?: Tab; up?: string; to?: undefined }
export interface Gone { to: string }

const cut = (path: string) => path.split('?')[0].split('/').filter(Boolean);
export function pageOf(path: string): Page | Gone {
  const to = goesTo(path); if (to !== null) return { to };
  const p = cut(path);
  for (const [at, page, tab, up] of PAGES) {
    const want = cut(at), id = p[want.indexOf(':id')], open = want.at(-1) === ':id';
    if (p.length < want.length || (p.length > want.length && !open) || want.some((x, i) => x !== ':id' && x !== p[i])) continue;
    const back = typeof up === 'function' ? up(id, new URLSearchParams(path.split('?')[1] ?? '')) : up?.replace(':id', id);
    return { page, ...(id && { id }), ...(page === 'play' && p[2] && { line: p[2] }), full: tab === 'full', ...(tab !== 'full' && { tab }), ...(back && { up: back }) };
  }
  return { page: 'missing', full: false, up: '/' };
}

/** 这个地址现在在哪：旧版的换成新的，开关关了的回到还开着的一页。就在原地的是 null */
export function goesTo(path: string): string | null {
  const next = moved(path) ?? shut(path);
  return next === null ? null : goesTo(next) ?? next;
}

/** 开关（flags.ts）关了的，回到原来放入口的那一页 */
function shut(path: string): string | null {
  const page = cut(path)[0];
  if (page === 'atlas') return !FLAGS.atlas ? '/me' : !FLAGS.towns && path.includes('?') ? '/atlas' : null;
  if (page === 'forms' || page === 'form') return FLAGS.forms ? null : '/scene/0';
  const on: Record<string, boolean> = { words: FLAGS.words, lines: FLAGS.lines, start: FLAGS.start };
  return on[page] === false ? '/' : null;
}

/** 课程的词汇表搬进了哪本词书：1-1 到 5-4 是 c1 到 c5；w-1 到 w-40 照先后 */
const BOOKS = 'talk time talk talk time talk go go do how eat shop shop home home go do care care office time go office office care work work home how eat people how people play shop people play play play work'.split(' ');
const bookOf = (set = ''): string | undefined => (/^[1-5]-[1-4]$/.test(set) ? `c${set[0]}` : /^w-\d+$/.test(set) ? BOOKS[Number(set.slice(2)) - 1] : undefined);
/** 换掉了的话题 */
const DROPPED = ['last-night', 'japanese'];

/** 旧版的地址：手机主屏幕上存着的、浏览器里还开着的、书签、发给过朋友的。认得出的换成新的，认不出的返回 null */
export function moved(path: string): string | null {
  const [where, query = ''] = path.split('?'), p = where.split('/').filter(Boolean), q = new URLSearchParams(query);
  switch (p[0]) {
    case 'saved': case 'book': return '/review';
    case 'find': return q.get('q') ? `/search?q=${encodeURIComponent(q.get('q')!)}` : '/search';
    case 'go': case 'listen': case 'stream': return '/play';
    case 'scenes': return '/';
    // V18 的课程，V19 换成了单词：词汇复习接到复习单词，词汇表接到收了它的那本词书，小节没有对得上的
    case 'basics': { const book = p[1] === 'words' && bookOf(p[2]); return p[1] === 'go' ? '/words/go' : book ? `/words/book/${book}` : '/words'; }
    // V18 的口语四样，V19 剩三样：看中文说并进了听后回答，连说三句换成了聊一个话题
    case 'speak': {
      if (p[1] === 'swap') return '/speak';
      if (p[1] !== 'three') return null;
      const t = q.get('t'); return t && !DROPPED.includes(t) ? `/speak/topic?t=${encodeURIComponent(t)}` : '/speak/topic';
    }
    // V18 收藏的一段对话，进去换他说。现在没有单独练一段的，那段对话在复习页里
    case 'review': return p[1] === 'go' && q.has('talk') ? '/review' : null;
    case 'play': return p[2] === 'say' ? `/tell/${p[1]}` : null;
    case 'unit': {
      if (!p[1] || !p[2]) return null;
      // 「对方会怎么说」以前一件事一页，点进来的是里面的一问，或者一句：1.1-Q1/3
      if (p[2] === 'phrases') { const at = q.get('ask') ?? q.get('at') ?? ''; return at === 'say' || at.includes('-say') ? `/say/${p[1]}` : /-Q\d+/.test(at) ? `/ask/${at.split('/')[0]}` : `/unit/${p[1]}`; }
      return p[2] === 'quick' ? `/drill/${p[1]}` : p[2] === 'test' ? `/try/${p[1]}` : p[2] === 'say' ? `/say/${p[1]}` : null;
    }
    default: return null;
  }
}
