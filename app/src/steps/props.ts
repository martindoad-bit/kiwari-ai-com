import type { Half, Learn, Step, StepResult, Talk, Unit } from '../types';
import type { Along } from '../ui';

/**
 * 一步练习。每个 Step 组件自己画出 <Task> 外框（标题、关闭、底部按钮），
 * 这样「一组练习」和「单独练」可以用同一个组件。
 */
export interface StepProps<S extends Step, R extends StepResult> {
  step: S; unit: Unit; learn: Learn;
  /** 一组练习做到哪了：顶栏底边的细线，和标题下面的小字 */
  progress?: Along & { label: string };
  /** 做完这一步。组件不自己写学习记录 */
  onDone: (r: R) => void;
  onClose: () => void;
  /** 单独练时用返回箭头，不用叉 */
  free?: boolean;
}
/** 说一段：说到一半离开，回来接着说 */
export interface TalkProps { talk?: Talk; onTalk?: (x: Talk) => void }
/** 答题的几步（一问一答、自测、题库）：做到一半离开，回来接着做 */
export interface HalfProps<K extends Half['step']['kind']> {
  /** 上次做到哪。题还在不在，外面已经查过了 */
  half?: Half<K>;
  /** 每做完一句告诉外面存一下。全做完了走 onDone */
  onHalf?: (x: Half<K>) => void;
}
