import type { Learn, Step, Unit } from '../types';

/** 想做再做的三种（一问一答、选择题、题库）都是：外面给几题，做一题交一题，最后一页给对错。题从哪来、再来几题给什么，由页面决定 */
export interface StepProps<S extends Step, A> {
  step: S; unit: Unit; learn: Learn;
  title: string;
  /** 每答一题马上交出来记下，随时走都不丢。看着字答的不交 */
  onAnswer: (a: A) => void;
  /** 最后一页的主按钮。bad：没答对的几题；没有可以再做的就返回 null */
  again: (bad: string[]) => { label: string; run: () => void } | null;
  onClose: () => void;
}
