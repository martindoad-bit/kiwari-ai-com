/** 听写：听到什么打什么，对答案时标出哪几个音没听到。不打分 */
import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Gauge, Volume2 } from 'lucide-react';
import { lines as copy } from '../../copy';
import type { Line } from '../../types';
import { Btn } from '../../ui';
import { Result } from './Answer';
import { match, type Match } from './match';
import { useReadings } from './readings';
import { Panel, Tool } from './Tool';

const words = copy.dictate;
/** 点按钮时别把键盘收起来：边听边打 */
const stay = (e: MouseEvent) => e.preventDefault();

export default function Dictate({ line, loud, slow, onSlow, onHear, onNext, onClose }: { line: Line; loud: boolean; slow: boolean; onSlow(): void; onHear(): void; /** 最后一句没有 */ onNext?: () => void; onClose(): void }) {
  const [text, setText] = useState(''), [done, setDone] = useState<Match | null>(null), box = useRef<HTMLTextAreaElement>(null), readings = useReadings();
  const grow = () => { const b = box.current; if (b) { b.style.height = 'auto'; b.style.height = `${b.scrollHeight + 3}px`; } };
  useLayoutEffect(() => { if (!done) box.current?.focus({ preventScroll: true }); grow(); }, [done]);
  const check = () => { if (matchMedia('(pointer:coarse)').matches) box.current?.blur(); setDone(match(line, text, readings)); };
  return (
    <Panel title={words.title} onClose={onClose}>
      {done ? <Result m={done} zh={line.zh} /> : (
        <label className="ln-dict"><span className="cn">{words.about}</span>
          <textarea ref={box} lang="ja" rows={1} value={text} maxLength={300} aria-label={words.box} enterKeyHint="done" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
            onChange={(e) => { setText(e.target.value); grow(); }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); check(); } }} />
        </label>
      )}
      <div className="ln-foot" onMouseDown={done ? undefined : stay}>
        <div className="ln-tools two">
          <Tool icon={Volume2} label={words.again} on={loud} onClick={onHear} />
          <Tool icon={Gauge} label={copy.tools.slow} on={slow} onClick={onSlow} />
        </div>
        {done ? <><Btn small onClick={() => { setText(done.ok ? '' : text); setDone(null); }}>{words.retry}</Btn>{onNext ? <Btn kind="primary" small onClick={onNext}>{words.next}</Btn> : null}</>
          : <Btn kind="primary" small onClick={check}>{words.check}</Btn>}
      </div>
    </Panel>
  );
}
