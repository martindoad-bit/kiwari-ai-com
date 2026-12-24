/** 一句的工具里的按钮：图标加字 */
import type { MouseEvent, ReactNode } from 'react';
import { ChevronUp, type LucideIcon } from 'lucide-react';
import { lines as copy } from '../../copy';
import { cx } from '../../steps/practice';
import { IconBtn } from '../../ui';

export function Tool({ icon: Icon, label, on, badge, main, solid, onClick, ...p }: { icon: LucideIcon; label: string; on?: boolean; /** 图标角上的小牌 */ badge?: string; /** 这一排里最要紧的 */ main?: boolean; /** 图标填满（停） */ solid?: boolean; disabled?: boolean; 'aria-label'?: string; 'aria-expanded'?: boolean; onClick(e: MouseEvent): void }) {
  return (
    <button type="button" {...p} className={cx('ln-tool', main && 'main')} aria-pressed={on} onClick={(e) => { e.stopPropagation(); onClick(e); }}>
      <span className="ln-ic"><Icon size={21} fill={solid ? 'currentColor' : 'none'} aria-hidden="true" />{badge ? <i>{badge}</i> : null}</span><span>{label}</span>
    </button>
  );
}
/** 录音对比、听写、换个说法：展开在工具那个位置，右上角收起 */
export const Panel = ({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) => (
  <section className="ln-panel" aria-label={title}>
    <header><h3>{title}</h3><IconBtn label={copy.tools.fold} onClick={onClose}><ChevronUp size={22} /></IconBtn></header>
    {children}
  </section>
);
