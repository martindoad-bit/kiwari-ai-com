// 【系统：页·起点】一句一题：先看场合，再放，出了声选项才有字。1–4 选，0 不知道，空格再听一遍
/** 图只用耳机：那件事自己的小图会把人往错的选项上带（问积分卡的，画的是袋子）。没有「慢放」：慢放听懂的，不算这一档 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useLoading, whyFailed } from '../audio';
import { common, grade, quiz } from '../copy';
import { Wave } from '../steps/Bits';
import { useEar } from '../steps/ear';
import { Btn, Pix, Task, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Settle, useSettle } from '../ui/settle';
import type { Start } from '.';

const words = grade.start, KEY = 'start';
/** 顶上那条线照几句画：跟 words.about 里的「最多十句」是同一个数 */
export const MOST = 10;
/** 放之前，留多久看场合（毫秒）：字多的多留一点 */
const reading = (where: string) => 500 + 45 * [...where].length;
/** 放了这么久没说「还在读录音」，就是出声了（audio/engine.ts 过 300 毫秒才说） */
const SURE = 360;
/** 选了哪个，亮一下再走 */
const BEAT = 260;
/** 屏幕小、字又大，四个选项露不全的时候怎么让，一档一档来：先去掉图，再把字和间隔收小，还不够就不写问的那句。画之前量好，不会跳一下。选项的字先藏着，地方已经占好了，量得准 */
function useSnug() {
  const ref = useRef<HTMLDivElement>(null), [snug, setSnug] = useState(0);
  useLayoutEffect(() => { const b = ref.current?.closest('.taskbody'); if (b && snug < 3 && b.scrollHeight > b.clientHeight + 1) setSnug(snug + 1); }, [snug]);
  return { ref, 'data-snug': snug || undefined };
}
/** 点了「不知道」 */
const UNKNOWN = -1;

export function Hear({ q, n, onAnswer, onSkip, onClose }: { q: Start; /** 第几句 */ n: number; onAnswer(ok: boolean): void; onSkip(): void; onClose(): void }) {
  const ear = useEar(), slow = useLoading(), on = ear.on(KEY), [heard, setHeard] = useState(false), [why, setWhy] = useState<string | null>(null), [picked, setPicked] = useState<number | null>(null);
  /** 一声都没出过：没法答，也不能算他不会 */
  const stuck = !heard && why !== null, settle = useSettle(), fit = useSnug(), box = useRef<HTMLDivElement>(null);
  const now = useRef({ ear, onAnswer }), begun = useRef(false), alive = useRef(true); now.current = { ear, onAnswer };

  const hear = async () => {
    if (picked !== null) return;
    begun.current = true; setWhy(null);
    const ok = await now.current.ear.play(KEY, q.hear, { quiet: true }); if (!alive.current) return;
    if (ok) setHeard(true); else setWhy(whyFailed());
  };
  // 看清场合再放。切走了就等他回来
  useEffect(() => {
    let t: number | undefined; alive.current = true;
    const look = () => { clearTimeout(t); if (!document.hidden && !begun.current) t = window.setTimeout(() => void hear(), reading(q.where)); };
    look(); document.addEventListener('visibilitychange', look);
    return () => { alive.current = false; clearTimeout(t); document.removeEventListener('visibilitychange', look); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!on || slow || heard) return; const t = setTimeout(() => setHeard(true), SURE); return () => clearTimeout(t); }, [on, slow, heard]);
  useEffect(() => { if (picked === null) return; const t = setTimeout(() => now.current.onAnswer(!!q.opts[picked]?.right), BEAT); return () => clearTimeout(t); }, [picked, q]);
  // 用键盘、读屏的：换了一句，从场合念起
  useEffect(() => { if (n > 1) box.current?.focus({ preventScroll: true }); }, [n]);

  const choose = (i: number) => { if (!heard || picked !== null || i >= q.opts.length) return; ear.stop(); setPicked(i); };
  useKeys({ ' ': () => void hear(), 0: () => choose(UNKNOWN), ...Object.fromEntries(q.opts.map((_, i) => [String(i + 1), () => choose(i)])) });
  const pass = <Btn kind="text" className="gs-skip" onClick={onSkip}>{words.skip}</Btn>;
  return (
    <Task title={words.title} sub={words.at(n)} along={{ at: n, of: MOST, part: picked === null ? 0 : 1, label: words.at(n) }} onClose={onClose} right={stuck ? null : pass}
      foot={<Settle on={stuck}>{stuck
        ? <div className="gs-two"><Btn big onClick={onSkip}>{words.skip}</Btn><Btn big kind="primary" data-main onClick={() => void hear()}>{common.retry}</Btn></div>
        : <Btn big wide className="gs-opt" disabled={!heard} aria-pressed={picked === UNKNOWN} onClick={() => choose(UNKNOWN)}>{quiz.unknown}</Btn>}</Settle>}>
      <div className="gs gs-hear" {...fit} {...settle}>
        <div className="box gs-card" ref={box} tabIndex={-1}>
          <p className="gs-where"><Zh>{q.where}</Zh></p>
          <Pix name="headphones" size={96} />
          <button type="button" className={on ? 'gs-say on' : 'gs-say'} aria-label={begun.current ? common.replay : common.play} onClick={() => void hear()}><span className="gs-horn" aria-hidden="true"><Volume2 size={26} /></span><Wave ja={q.hear.ja} on={on && !slow} /></button>
          {slow && !heard ? <p className="gs-slow" role="status">{common.loading}</p> : null}
          {why ? <p className="gs-mute" role="status"><VolumeX size={20} aria-hidden="true" /><span><Zh>{why}</Zh></span></p> : null}
        </div>
        {stuck ? null : <>
          <p className="gs-q"><Zh>{common.names.saying}</Zh></p>
          <div className="gs-opts" role="group" aria-label={common.names.saying}>{q.opts.map((o, i) => <Btn key={i} className="gs-opt" disabled={!heard} aria-pressed={picked === i} onClick={() => choose(i)}><span><Zh>{o.zh}</Zh></span></Btn>)}</div>
        </>}
      </div>
    </Task>
  );
}
