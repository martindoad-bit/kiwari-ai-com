/** 说话人的头像：一张脸；机器、广播、电话那头，是一样东西。谁用哪张在 faces.ts */
import { useState } from 'react';
import type { Clip, Line } from '../types';
import { picOf } from './cast';
import './Face.css';

/** 读不到的几张：没网，又没下载过。这回打开就不再试了 */
const lost = new Set<string>();
if (typeof addEventListener !== 'undefined') addEventListener('online', () => lost.clear());

/** 底色跟哪个名字走（Face.css 按名字分组）。出事时用的「名字-calm」是同一个人，跟本名一个底色：新加一张 -calm 不用来改 Face.css，那里也不写 -calm */
export const toneOf = (pic: string): string => pic.replace(/-calm$/, '');

export function Face({ clip, line, size = 40 }: { clip: Clip; line: Line; size?: number }) {
  const pic = picOf(clip, line), [, look] = useState(0), gone = lost.has(pic);
  // 脸铺满；东西四边留一点。图读不到，留一个人影。图是它自己那张，只有底色跟本名
  return (
    <span className={`fc is-${toneOf(pic)}${gone ? ' gone' : pic[0] === 'i' ? ' thing' : ''}`} style={{ width: size, height: size }} aria-hidden="true">
      {gone ? <svg viewBox="0 0 12 12" width={size} height={size} shapeRendering="crispEdges"><path fill="currentColor" d="M4 2h4v1h1v3H8v1H4V6H3V3h1zM3 8h6v1h1v3H2V9h1z" /></svg> : <img src={`./art/${pic}.webp`} alt="" width={size} height={size} decoding="async" onError={() => { lost.add(pic); look((n) => n + 1); }} />}
    </span>
  );
}
