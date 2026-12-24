/** 汉字上面的读音怎么画：Tap 和 Ja 共用 */
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { splitRead, type Marked } from './text';

/** 分成两行的读音缩小到这么多（base.css 的 rt .two），往旁边搭多少要照缩小以后的算，不然字跟旁边的假名挤在一起；数字比估的宽一点 */
const TWO = .86, DIGIT = .04;
export const rubyLook = (m: Marked) => { const two = splitRead(m), n = two ? Math.max(...two.map((x) => [...x].length)) * TWO : m.n, w = m.w + (m.base.match(/[!-~]/g)?.length ?? 0) * DIGIT; return { className: [m.start && 'ls', m.end && 'le', two ? 'two' : m.n > 12 && 'long'].filter(Boolean).join(' ') || undefined, style: { '--n': n, '--w': w } as CSSProperties }; };
export const Read = ({ m }: { m: Marked }) => { const two = splitRead(m); return two ? <span className="two">{two[0]}<br />{two[1]}</span> : <>{m.read}</>; };
/** 数据里切好的一块。里面还能断的：短的几截包在一起，放得下就不拆；长的几截各走各的，后面的字能接着往下排 */
export const Chunk = ({ pieces, loose }: { pieces: ReactNode[]; loose: boolean }) => {
  const xs = pieces.map((x, i) => <Fragment key={i}>{i ? <wbr /> : null}<span className="wd">{x}</span></Fragment>);
  return pieces.length < 2 || loose ? <>{xs}</> : <span className="wg">{xs}</span>;
};
