// 【系统：句子】门：别的系统只从这里拿。句库在 ./data。先读 docs/系统.md。
/**
 * 用法（页·句子、页·复习）：
 *   const base = await getLines(), all = { ...base, own: await getOwn(getLearn(), getMem(), day, base) };   own 里的 cant 是考不了的几句
 *   首页只要个数，不想取内容：dues(box, base, day).length + ownCount(learn, box, day)
 *   learn(news(box, all, day), all, seed)                      学新的
 *   dues(box, all, day).flatMap((id) => ask(id, all, box, seed, { quiet }) ?? [])   复习
 *   again(q) → again(q, all, 换一个 seed) ?? q                  答错了再来
 */
export { getLines, type Group, type Line, type Phrases, type Saying } from './data';
export { again, ask, learn, type AskOpts } from './ask';
export { getOwn, ownCount, type Own } from './own';
export { dues, learned, news, shelves, type All, type Shelf, type State, type Tally } from './plan';
export { BLANK, type How, type Opt, type Q } from './q';
