// 【系统：页·起点】第一屏：听几句、听完会怎样、不听会怎样
import { common, grade } from '../copy';
import { Btn, Pix, Task, Zh } from '../ui';
import type { Step } from '.';

const words = grade.start;
/** 「跳过就从难度 2 开始」只对没定过、也没拨过老开关的人是真的；别人写他现在这一档 */
export const skipLine = (at: Step, fresh: boolean): string => (fresh && at === 2 ? words.skipped : words.end(at));

export function About({ at, fresh, onGo, onSkip, onClose }: { /** 他现在在几档 */ at: Step; /** 还没定过 */ fresh: boolean; onGo(): void; onSkip(): void; onClose(): void }) {
  return (
    <Task title={common.app} onClose={onClose} foot={<>
      <Btn big wide kind="primary" data-main onClick={onGo}>{words.go}</Btn>
      <Btn wide kind="text" className="gs-pass" onClick={onSkip}><span>{words.skip}<small><Zh>{skipLine(at, fresh)}</Zh></small></span></Btn>
    </>}>
      <div className="gs gs-about"><Pix name="huahua-listen" size={156} /><h1><Zh>{words.title}</Zh></h1><p><Zh>{words.about}</Zh></p></div>
    </Task>
  );
}
