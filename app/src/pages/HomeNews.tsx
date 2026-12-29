// 【系统：页·首页】换了大版本的那张卡。先读 docs/系统.md。
/**
 * 「课程换成了单词」：学过课程的人头一次打开，首页最上面一张。点哪个键都收掉，以后不再出；字在 copy/update.ts。
 * 怎么认学过：课程记在 kiwari.base 里的词，有搬进「单词」的（memory/move.ts 搬的，打开时先搬再画）。卡上写着「学过的词都搬过去了」，一个没搬过来的不出。
 * 只聊过话题不算：现在的「聊一个话题」也往 base 里记。
 * 收掉没有记在这台设备上（kiwari.news）；读不了、存不进去不报错，这回开着的时候照样收掉。
 */
import { useState } from 'react';
import { update } from '../copy';
import { go } from '../router';
import { useBase, useMem, type Base, type MemBox } from '../store';
import { Btn, Link, Zh } from '../ui';

const KEY = 'kiwari.news';
let closed = false;
export const newsClosed = (): boolean => { try { return closed || localStorage.getItem(KEY) !== null; } catch { return closed; } };
export const closeNews = (): void => { closed = true; try { localStorage.setItem(KEY, '19'); } catch { /* 存不了，下次打开再出一回 */ } };
export const tookCourse = (base: Pick<Base, 'words'>, mem: Pick<MemBox, 'items'>): boolean => Object.keys(base.words).some((id) => Object.hasOwn(mem.items, `w:${id}`));

/** 出不出，和收掉它 */
export function useNews(): [boolean, () => void] {
  const base = useBase(), mem = useMem(), [off, set] = useState(newsClosed);
  return [!off && tookCourse(base, mem), () => { closeNews(); set(true); }];
}

/** 两个键都不是绿的：一屏的绿键是底下大卡那个 */
export default function News({ onClose }: { onClose(): void }) {
  return (
    <section className="box hm-news" aria-label={update.title}>
      <h2><Zh>{update.title}</Zh></h2>
      <p><Zh>{update.about}</Zh></p>
      <div>
        <Link className="btn secondary small" to="/words" onGo={() => { onClose(); go('/words'); }}>{update.go}</Link>
        <Btn small onClick={onClose}>{update.ok}</Btn>
      </div>
    </section>
  );
}
