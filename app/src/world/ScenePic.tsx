/** 一个地方的画。还没有合适的画的（电话亭、总机），图没加载出来的，用纯色底加图标 */
import { useEffect, useRef, useState } from 'react';
import { Headset, Phone, type LucideIcon } from 'lucide-react';
import { letGo } from '../quiet';
import { SCENE_ART } from './art';
import './ScenePic.css';

const ICON: Record<number, LucideIcon> = { 10: Phone, 14: Headset };
export function ScenePic({ scene, className, lazy }: { scene: number; className?: string; lazy?: boolean }) {
  const [bad, setBad] = useState(false), art = SCENE_ART[scene], Icon = ICON[scene], img = useRef<HTMLImageElement>(null);
  useEffect(() => { const x = img.current; return () => letGo(x); }, []);
  return (
    <span className={`sp n${scene}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {art && !bad ? <img ref={img} src={`./art/${art}.webp`} alt="" loading={lazy ? 'lazy' : undefined} fetchPriority={lazy ? 'low' : undefined} onError={() => setBad(true)} /> : Icon ? <Icon strokeWidth={1.4} /> : null}
    </span>
  );
}
