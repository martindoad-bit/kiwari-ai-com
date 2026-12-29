/** 口语的难度：1 到 5，跟听对话的分开记（prefs.sayGrade）。进去之前拨的那一条，和一轮做完以后「太难」「太简单」 */
import { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { common, grade, review, speak } from '../copy';
import { shift, STEPS, type Step } from '../grade';
import { cx } from '../steps/practice';
import { stepFor } from '../steps/reply';
import { getLearn, setPrefs, useLearn } from '../store';
import { Btn, Ja, Seg, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { LIKE } from './SpeakKit';
import { useVoice } from './SpeakTurn';

/** 口语拨到几档。只从这里改。undefined 是回到没定过：照听的 */
const dial = (sayGrade: Step | undefined) => setPrefs({ sayGrade });

/** 拨难度。下面一直写着这一档对方会怎么说：一句真的这么难的话，点了能听 */
export function GradeDial() {
  const learn = useLearn(), step = stepFor(learn), eg = LIKE[step], { ear } = useVoice(), key = `eg/${step}`, on = ear.on(key);
  return (
    <div className="sk-dial">
      <div className="sk-pick"><span aria-hidden="true"><Zh>{grade.title.say}</Zh></span><Seg label={grade.title.say} value={step} onPick={(to: Step) => { ear.stop(); dial(to); }} options={STEPS.map((v) => ({ v, label: grade.name(v), name: v }))} /></div>
      <button type="button" className={cx('sk-like', on && 'on')} aria-label={(on ? common.stopHear : common.hear)(eg.ja)} onClick={() => { if (on) ear.stop(); else void ear.play(key, eg); }}>
        <span className="wk-horn"><Volume2 size={22} aria-hidden="true" /></span>
        <span aria-live="polite"><b><Zh>{speak.levels.reply.steps[step]}</Zh></b><Ja p={eg} kana={learn.prefs.kana} /><small><Zh>{eg.zh}</Zh></small></span>
      </button>
    </div>
  );
}

/** 一轮做完：这一轮是 step 档，太难、太简单，挪一档，下一轮就照它。挪错了能撤销 */
export function GradeShift({ step }: { step: Step }) {
  const [to, setTo] = useState<Step | null>(null), [had] = useState(() => getLearn().prefs.sayGrade), now = to ?? step, settle = useSettle(to);
  const move = (by: 1 | -1) => { const next = shift(step, by); setTo(next); dial(next); };
  return (
    <section className={cx('box sk-shift', to && 'moved')} aria-label={grade.title.say} {...settle}>
      <p role="status"><small><Zh>{grade.title.say}</Zh></small><b>{to ? grade.moved(to) : grade.name(step)}</b><span><Zh>{speak.levels.reply.steps[now]}</Zh></span></p>
      {to ? <Btn small onClick={() => { setTo(null); dial(had); }}>{review.undo}</Btn>
        : <div>{step > 1 ? <Btn small onClick={() => move(-1)}>{grade.hard}</Btn> : null}{step < 5 ? <Btn small onClick={() => move(1)}>{grade.easy}</Btn> : null}</div>}
    </section>
  );
}
