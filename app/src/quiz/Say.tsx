// 【系统：答题】说出来：先自己说，再听示范，自己判三档。回车、空格听示范；判的时候 1 没说出来 2 卡住了 3 说出来了，空格再听一遍
import { useState } from 'react';
import { Mic, VolumeX } from 'lucide-react';
import { Btn, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { useSpend } from '../time';
import { Answer, Foot, type FormProps } from './parts';
import type { Grade } from './types';
import { quiz as words } from '../copy';

const MARKS = [1, 2, 3] as const;
export function Say({ q, sound, kana, nth, gap, onGrade, onNext, onQuiet, onOpen }: FormProps & { gap(g: Grade): number; /** 不方便出声 */ onQuiet(): void; /** 示范出来了 */ onOpen(): void }) {
  const [open, setOpen] = useState(false), can = sound.can(q.right);
  // 这一道从开口到判完，算开口，不算做题。页面挂的是做题，两样都挂着算开口
  useSpend('say');
  const model = () => { setOpen(true); onOpen(); if (can) void sound.play('r', q.right); }, mark = (g: Grade) => { onGrade(g); onNext(); };
  useKeys({ ' ': open ? () => void sound.play('r', q.right) : model, ...Object.fromEntries(MARKS.map((g) => [String(g), open && (() => mark(g))])) });
  return (
    <div className="qz-card" {...useSettle(open)}>
      {open ? <Answer q={q} sound={sound} kana={kana} /> : <div className="qz-face">
        {nth > 1 || q.where ? <p className="qz-where">{nth > 1 ? <em>{words.again}</em> : null}{q.where ? <Zh>{q.where}</Zh> : null}</p> : null}
        <div className="qz-turn"><span className="qz-mic" aria-hidden="true"><Mic size={30} /></span><p><small>{words.you}</small><Zh>{q.zh ?? q.right.zh}</Zh></p></div>
        <button type="button" className="qz-link" onClick={onQuiet}><VolumeX size={18} aria-hidden="true" />{words.quiet}</button>
      </div>}
      <div className="qz-ask" role="status"><p className={open ? 'rule' : undefined}><Zh>{open ? words.rule : q.ask}</Zh></p></div>
      <Foot on={String(open)}>{open
        ? <div className="qz-three">{MARKS.map((g) => <Btn key={g} onClick={() => mark(g)}><span>{words.say[g]}{nth === 1 ? <small>{words.day(gap(g))}</small> : null}</span></Btn>)}</div>
        : <Btn big wide kind="primary" data-main onClick={model}>{can === false ? words.answer : words.model}</Btn>}</Foot>
    </div>
  );
}
