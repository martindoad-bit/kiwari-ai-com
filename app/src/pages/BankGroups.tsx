/** 题多的（价格、日期、片假名……）分成几类，点一类就开始做。小场景页和做题页都用 */
import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { unit as words } from '../copy';
import { useLearn } from '../store';
import type { Level, Unit } from '../types';
import { LevelTag, Link } from '../ui';

/** 一次几题 */
export const SIZE = 10;
/** 直接开始做：of 是哪一类，「*」是不分类 */
export const bankPath = (unit: string, group = '*') => `/unit/${unit}/bank?of=${encodeURIComponent(group)}`;

export function BankGroups({ unit }: { unit: Unit }) {
  const { bank } = useLearn();
  const groups = useMemo(() => {
    const m = new Map<string, { ids: string[]; lv: Level }>();
    for (const b of unit.bank) { const g = m.get(b.group); if (g) g.ids.push(b.id); else m.set(b.group, { ids: [b.id], lv: b.lv }); }
    return [...m];
  }, [unit]);
  return (
    <div className="ca-list">
      {groups.map(([name, { ids, lv }]) => {
        const did = ids.filter((x) => bank[x]);
        return (
          <Link key={name} className="ca-extra" to={bankPath(unit.id, name)}>
            <span className="ca-grow"><strong>{name}</strong><small>{words.quiz.count(ids.length, did.length, did.filter((x) => bank[x].last).length)}</small></span>
            <LevelTag lv={lv} /><ChevronRight size={20} aria-hidden="true" />
          </Link>
        );
      })}
    </div>
  );
}
