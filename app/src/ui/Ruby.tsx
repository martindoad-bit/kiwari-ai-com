/** 汉字上面的读音怎么画：Tap 和 Ja 共用 */
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { splitRead, type Marked } from './text';

export const rubyLook = (m: Marked) => { const two = splitRead(m), n = two ? Math.max(...two.map((x) => [...x].length)) : m.n; return { className: [m.start && 'ls', m.end && 'le', two ? 'two' : m.n > 12 && 'long'].filter(Boolean).join(' ') || undefined, style: { '--n': n, '--w': m.w } as CSSProperties }; };
export const Read = ({ m }: { m: Marked }) => { const two = splitRead(m); return two ? <span className="two">{two[0]}<br />{two[1]}</span> : <>{m.read}</>; };
/** 数据里切好的一块。里面还能断的：短的几截包在一起，放得下就不拆；长的几截各走各的，后面的字能接着往下排 */
export const Chunk = ({ pieces, loose }: { pieces: ReactNode[]; loose: boolean }) => {
  const xs = pieces.map((x, i) => <Fragment key={i}>{i ? <wbr /> : null}<span className="wd">{x}</span></Fragment>);
  return pieces.length < 2 || loose ? <>{xs}</> : <span className="wg">{xs}</span>;
};
