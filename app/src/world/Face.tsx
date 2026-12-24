/** 说话人的头像。能对上角色的用画好的人物，对不上的用素的：职业图标，或者名字的第一个字 */
import { User } from 'lucide-react';
import type { Clip, Line } from '../types';
import { who } from '../ui';
import { faceOf } from './cast';
import { iconOf } from './faces';
import './Face.css';

/** 画好的一张脸：huahua 花酱、wen 文桑、ting……（site/art/f-名字.webp） */
export const Head = ({ name, size = 40 }: { name: string; size?: number }) => <span className={`fc is-${name}`} style={{ width: size, height: size }} aria-hidden="true"><img src={`./art/f-${name}.webp`} alt="" width={size} height={size} decoding="async" onError={(e) => { e.currentTarget.hidden = true; }} /></span>;

/** 同一段里两个素的头像，底色不一样 */
const tint = (s: string) => [...s].reduce((n, c) => n + c.codePointAt(0)!, 0) % 4;
export function Face({ clip, line, size = 40 }: { clip: Clip; line: Line; size?: number }) {
  const face = faceOf(clip, line);
  if (face) return <Head name={face} size={size} />;
  const name = who(line), Icon = line.isMe ? undefined : name ? iconOf(name) : User, tail = /\s([A-Z])$/.exec(name)?.[1];
  return <span className={`fc t${line.isMe ? 'me' : tint(name)}`} style={{ width: size, height: size, fontSize: size * .42 }} aria-hidden="true">{Icon ? <Icon size={size * .55} strokeWidth={1.8} /> : tail ?? [...name][0]}</span>;
}
