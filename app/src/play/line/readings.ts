/** 汉字念什么：词典，加上手机会变出来的同音写法。打开听写、录音对比时才读。没读到就只认这句里有的 */
import { useEffect, useState } from 'react';
import { readDict } from '../../study/WordSheet';
import { readingsFrom, type Readings } from './match';

let table: Readings | undefined, going: Promise<Readings> | null = null;
const load = () => (going ??= Promise.all([readDict(), import('../../data/homophones.json')]).then(([[words], same]) => {
  const pairs: [string, string][] = Object.entries(words).map(([k, w]) => [k, w.read]);
  for (const [read, xs] of Object.entries(same.default as Record<string, string>)) if (read !== '_') for (const k of xs.split(' ')) pairs.push([k, read]);
  return (table = readingsFrom(pairs));
}));
export function useReadings(): Readings | undefined {
  const [t, set] = useState(() => table);
  useEffect(() => { if (table) return; let on = true; load().then(() => { if (on) set(() => table); }, () => { going = null; }); return () => { on = false; }; }, []);
  return t;
}
