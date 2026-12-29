// 【系统：页·起点】最后一屏：从难度几开始，这一档对方怎么说，不合适当场换
import { Volume2 } from 'lucide-react';
import { grade } from '../copy';
import { useEar } from '../steps/ear';
import { Btn, Ja, Pix, Seg, Task, Zh } from '../ui';
import { picking } from '../ui/pick';
import { Settle, useSettle } from '../ui/settle';
import { EG, STEPS, type Step } from '.';

const words = grade.start;

/** 这么难的一句真话，点哪儿都是放，再点就停 */
function Sample({ step, kana }: { step: Step; kana: boolean }) {
  const ear = useEar(), p = EG[step], key = `eg${step}`, on = ear.on(key), tap = () => { if (on) ear.stop(); else void ear.play(key, p); };
  return (
    // 用 div 不用 button：字要能选中复制
    <div role="button" tabIndex={0} className={on ? 'gs-eg on' : 'gs-eg'} onClick={(e) => { if (!picking(e)) tap(); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) tap(); } }}>
      <span className="gs-horn" aria-hidden="true"><Volume2 size={24} /></span><small>{grade.eg}</small>
      <span className="gs-tx"><Ja p={p} kana={kana} /><span className="zh"><Zh>{p.zh}</Zh></span></span>
    </div>
  );
}

export function Land({ at, kana, onPick, onDone, onClose }: { at: Step; /** 汉字上标不标读音 */ kana: boolean; onPick(step: Step): void; onDone(): void; onClose(): void }) {
  return (
    <Task title={grade.title.hear} onClose={onClose} foot={<Settle><Btn big wide kind="primary" data-main onClick={onDone}>{words.done}</Btn></Settle>}>
      <div className="gs gs-land" {...useSettle()}>
        <Pix name="map" size={120} />
        <h1 aria-live="polite">{words.end(at)}</h1>
        <Seg label={words.other} value={at} options={STEPS.map((v) => ({ v, name: String(v), label: grade.name(v) }))} onPick={onPick} />
        <div className="box"><p className="gs-step"><Zh>{grade.steps[at]}</Zh></p><Sample key={at} step={at} kana={kana} /></div>
        <p className="gs-note"><Zh>{words.note}</Zh></p>
      </div>
    </Task>
  );
}
