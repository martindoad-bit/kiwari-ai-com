/** 一条画：一个地方的，或者一件事的。图没加载出来的，是一片天和草地 */
import { useEffect, useRef, useState } from 'react';
import { letGo } from '../quiet';
import { artOf, FOCUS, SCENE_ART, unitArtOf } from './art';
import './ScenePic.css';

export function ScenePic({ scene, unit, clip, className, lazy }: { scene: number; /** 写了就是这件事的画 */ unit?: string; /** 写着这段对话的场合：先用它自己那张，在便利店寄的就是便利店 */ clip?: string; className?: string; lazy?: boolean }) {
  const [bad, setBad] = useState(false), art = (clip && artOf(clip)) || (unit && unitArtOf(unit)) || SCENE_ART[scene], img = useRef<HTMLImageElement>(null);
  useEffect(() => { const x = img.current; return () => letGo(x); }, []);
  return (
    <span className={`sp${bad ? ' bad' : ''}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {art && !bad ? <img ref={img} src={`./art/${art}.webp`} alt="" style={{ objectPosition: `50% ${FOCUS[art] ?? 50}%` }} loading={lazy ? 'lazy' : undefined} fetchPriority={lazy ? 'low' : undefined} onError={() => setBad(true)} /> : null}
    </span>
  );
}
