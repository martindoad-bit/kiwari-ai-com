/** 复习页最上面那张卡写什么：今天几句 ／ 做完了 ／ 下次哪天。句子、词、课程里的整句分开排、分开练，可「今天的复习完成了」「下次复习」说的是三样，得都看过才能写。纯函数，测试在 ReviewToday.test.ts */
import { review as words } from '../copy';
import type { Today } from '../review';

/** 卡下面的两行（词、整句）：left 今天还剩几个；next 过几天又有，没有就不写。null 是还不知道：课程在读，或者没网读不到 */
export type Rest = { left: number; next?: number } | null;
/** 两行合起来：有一行还有，就是还有，用不着等另一行；都没有的，过几天又有写早的那天 */
export function both(a: Rest, b: Rest): Rest {
  const left = (a?.left ?? 0) + (b?.left ?? 0); if (left) return { left }; if (!a || !b) return null;
  const days = [a.next, b.next].filter((d) => d !== undefined); return days.length ? { left, next: Math.min(...days) } : { left };
}
/** 那段对话不算在「几句」里，另写一行是哪段；只剩它的时候，它就是标题。下面两行还有，或者不知道有没有，只说这一组的事：怎么都是真的 */
export function cardOf({ state, lines, next }: Pick<Today, 'state' | 'lines' | 'next'>, talk: string | null, rest: Rest): { title: string | null; small: string | null } {
  const t = words.today, also = talk ? `${words.tabs.talk}：${talk}` : words.tabs.talk; if (state === 'due') return lines ? { title: t.due(lines), small: talk && also } : { title: also, small: null };
  const clear = rest?.left === 0, days = [next, clear ? rest.next : undefined].filter((d) => d !== undefined), when = days.length ? (clear ? t.next : t.nextLines)(Math.min(...days)) : null;
  return state === 'done' ? { title: clear ? t.done : t.lines, small: when } : { title: when, small: null };
}
/** 过几天又有：left(d) 是 d 天后有几个，一天一天往后看，最多看到第 far 天 */
export function soonest(left: (d: number) => number, far: number): number | undefined { for (let d = 1; d <= far; d++) if (left(d) > 0) return d; return undefined; }
