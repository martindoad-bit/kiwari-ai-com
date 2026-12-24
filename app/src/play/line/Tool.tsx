/** 录音对比、听写：展开在那一句底下，右上角收起 */
import type { MouseEvent, ReactNode } from 'react';
import { ChevronUp, type LucideIcon } from 'lucide-react';
import { common } from '../../copy';
import { IconBtn } from '../../ui';

export function Tool({ icon: Icon, label, on, main, solid, onClick, ...p }: { icon: LucideIcon; label: string; on?: boolean; /** 这一排里最要紧的 */ main?: boolean; /** 图标填满（停） */ solid?: boolean; disabled?: boolean; 'aria-label'?: string; onClick(e: MouseEvent): void }) {
  return <button type="button" {...p} className={`ln-tool${main ? ' main' : ''}`} aria-pressed={on} onClick={(e) => { e.stopPropagation(); onClick(e); }}><Icon size={22} fill={solid ? 'currentColor' : 'none'} aria-hidden="true" /><span>{label}</span></button>;
}
export const Panel = ({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) => (
  <section className="ln-panel" aria-label={title}><header><h3>{title}</h3><IconBtn label={common.fold} onClick={onClose}><ChevronUp size={22} /></IconBtn></header>{children}</section>
);
