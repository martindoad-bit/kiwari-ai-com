/** 第 i 句在哪段对话的第几句：就是眼前这段。以前复习的「连着放」要另外找，那一批拆了。【Lines.tsx 直接写 { clip, line } 就删】 */
import type { Clip } from '../../types';

export interface Home { clip: Clip; line: number }
export const useHome = (clip: Clip) => (line: number): Home => ({ clip, line });
