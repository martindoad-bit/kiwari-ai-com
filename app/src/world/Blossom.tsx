/** 会了的花。头一次看见的时候落下来一下，以后就开在那儿 */
import { useEffect, useRef, useState } from 'react';
import { getLearn, sub } from '../store';
import { Pix } from '../ui';
import './Blossom.css';

/** 哪几朵已经看见过了：'1.1-Q1' 一问，'1.1' 一件事，'s1' 名牌上的。只管落不落，丢了也就是再落一回 */
const KEY = 'kiwari.bloom';
const seen = new Set<string>((() => { try { const x: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(x) ? x.map(String) : []; } catch { return []; } })());
const store = () => { try { if (seen.size) localStorage.setItem(KEY, JSON.stringify([...seen])); else localStorage.removeItem(KEY); } catch { /* 存不了，下次再落一回 */ } };
// 记录清掉了，这份也跟着清
sub(() => { const l = getLearn(); if (seen.size && !Object.keys(l.blooms).length && !Object.keys(l.done).length) { seen.clear(); store(); } });

/** petal：小小的一朵，不是一枝 */
export function Blossom({ id, size, petal, className }: { id: string; size: number; petal?: boolean; className?: string }) {
  const box = useRef<HTMLSpanElement>(null), [at, set] = useState<'wait' | 'fall' | 'on'>(() => (seen.has(id) ? 'on' : 'wait'));
  // 滚到眼前才落，不然落了也没人看见
  useEffect(() => {
    if (at !== 'wait' || !box.current) return;
    const o = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; o.disconnect(); seen.add(id); store(); set('fall'); }, { threshold: .6 }); o.observe(box.current);
    return () => o.disconnect();
  }, [at, id]);
  return <span ref={box} className={['bl', at, className].filter(Boolean).join(' ')} style={{ width: size, height: size }} aria-hidden="true"><Pix name={petal ? 'flower' : 'spring'} size={size} /></span>;
}
