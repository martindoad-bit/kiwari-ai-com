/** 语速：一个小图加两个字。乌龟是慢，兔子是快。凡是能换语速的地方都用它 */
import { Gauge, Rabbit, Turtle, type LucideIcon } from 'lucide-react';
import { common } from '../copy';
import type { Pace } from '../types';

const ICON: Record<Pace, LucideIcon> = { slow: Turtle, normal: Gauge, fast: Rabbit };
export const PaceMark = ({ pace }: { pace: Pace }) => { const Icon = ICON[pace]; return <span className="pacemark"><Icon size={19} aria-hidden="true" /><span>{common.names[pace]}</span></span>; };
