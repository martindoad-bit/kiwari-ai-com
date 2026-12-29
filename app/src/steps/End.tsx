/**
 * 练完那一页，练一练、练说、试 5 句、寺子屋的题、复习都用这一个。只管中间和底下，外面的 <Task> 自己套：
 *
 *   <Task title=… onClose={leave} foot={<EndFoot onAgain={再来一组} onLeave={leave} />}>
 *     <End title={都听懂了} blooms={[{ id: '1.1-Q1', name: '要不要袋子' }]} lists={[{ title: words.better.ear, xs: 上次没听懂、今天听懂了的 }, { title: words.weak.ear, xs: 没听懂的 }]}>{什么都没有的时候放的画}</End>
 *   </Task>
 *
 * 规矩（docs/产品设计.md，裁决 17、29、54、65）：
 *   - 今天开了的花在最上面；
 *   - 好消息只写真的：以前哪天没过的就是这一句，今天头一回就过了，才写「上次没听懂，今天听懂了」。同一天的不写「上次」；
 *   - 他真的没答上来的，一句一行，全列，多了往下翻。同一问里两句没听懂的，是两行。听的、说的分开写；
 *   - 一句都没错的，title 写「都听懂了」「都说出来了」；
 *   - 底下两个按钮，刚出来 0.4 秒不接点按（ui/settle.tsx）。位置和颜色都不变：左边绿的「先到这儿」，右边「再来一组」（裁决 75）。
 *
 * 揭开以后中文掉到屏幕外面的，用 see.ts 的 useSee。
 */
import type { ReactNode } from 'react';
import { common, review as words } from '../copy';
import type { NewNote } from '../notes';
import type { Phrase } from '../types';
import { Btn, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { Blossom } from '../world/Blossom';
import { Row, useRows, Yes } from './Bits';
import { useEar } from './ear';
import './end.css';

/** 一句：点了再听。me 是你说的；yes 是这句答「はい」等于什么；note 有就出收藏 */
export interface Left { p: Phrase; me?: boolean; yes?: string; note?: NewNote }
export interface Pile { title: string; xs: Left[] }

export function End({ title, under, blooms = [], lists = [], children }: { title?: string | null; /** 标题下面，单子上面：口语的「太难、太简单」 */ under?: ReactNode; blooms?: { id: string; name: string }[]; lists?: Pile[]; children?: ReactNode }) {
  const ear = useEar(), rows = useRows(ear);
  return (
    <div className="wk-over wk-end">
      {blooms.length ? <section className="wk-bloom"><h2>{words.bloom}</h2><ul>{blooms.map((a) => <li key={a.id}><Blossom id={a.id} size={34} petal /><b><Zh>{a.name}</Zh></b></li>)}</ul></section> : null}
      {children}
      {title ? <h1>{title}</h1> : null}
      {under}
      {lists.filter((x) => x.xs.length).map(({ title, xs }) => <section key={title}><h2>{title}</h2><div className="box">{xs.map(({ p, me, yes, note }, i) => <Row key={i} k={`${title}${i}`} p={p} me={me} note={note} ear={ear} rows={rows} sub={yes ? <Yes means={yes} /> : null} />)}</div></section>)}
    </div>
  );
}
export const EndFoot = ({ onAgain, onLeave }: { onAgain(): void; onLeave(): void }) => (
  // 双击了「练完了」：第二下不算，不然这一页没看到就又开一组
  <div className="pair" {...useSettle()}><Btn kind="primary" data-main onClick={onLeave}>{common.names.leave}</Btn><Btn onClick={onAgain}>{common.names.again}</Btn></div>
);
