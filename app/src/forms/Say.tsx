// 【系统：页·变形】先读 docs/系统.md。
/**
 * 看中文说 /forms/verb/say：只出中文，下面空着五行，五种形一口气说完，点「对答案」，五行都出来，一行一行念；没说对的自己点一下那一行。十个词一组。
 * 说没说对，要他自己认：一行没点，绿的是「都说对了」；点了几行，绿的是「下一个」。什么都没说、一路按下去的，不替他记成对。
 * 一个词五种形各记一笔。点了的（没说对），切出去、离开也记；别的只有他按了绿的才算说对了，没按就走的，不记。
 */
import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { preload, readyToSay } from '../audio';
import { common, forms as words, quiz, review } from '../copy';
import { Missing } from '../pages/ca-kit';
import { today, useQuiet, useSound, type Sound } from '../quiz';
import { back, up } from '../router';
import { addForm, getForms } from '../store';
import { useSpend } from '../time';
import { Btn, IconBtn, Ja, Pix, Task, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Settle } from '../ui/settle';
import { says, type SayQ } from '.';
import type { FormsData, Of } from './data';
import { pixOf } from './Go';
import { Bent, cx, ofIn, shapeOf, useBank, useGuard, useKana } from './parts';

export function FormsSay({ of }: { of: string }) {
  const { data, wait } = useBank(), o = ofIn(of), close = () => back(`/forms/${of}`); if (!o) return <Missing what={common.noPage} />;
  return data ? <Round data={data} of={o} onClose={close} /> : <Task title={words.say.title} onClose={close}>{wait}</Task>;
}

const deal = (data: FormsData, of: Of) => says(data, getForms(), today(), { of, seed: Math.random().toString(36).slice(2) });
/** 一个词五笔。all 是都记；不然只记他点了「没说对」的。记过的不再记 */
export function keep(q: SayQ, wrong: readonly string[], sent: Set<string>, all: boolean, save: (id: string, ok: boolean) => void): void {
  for (const { id } of q.shapes) { const bad = wrong.includes(id); if (sent.has(id) || !(all || bad)) continue; sent.add(id); save(id, !bad); }
}

function Round({ data, of, onClose }: { data: FormsData; of: Of; onClose(): void }) {
  const [qs, setQs] = useState(() => deal(data, of)), [at, setAt] = useState(0), [open, setOpen] = useState(false), [wrong, setWrong] = useState<string[]>([]), [log, setLog] = useState<{ q: SayQ; wrong: string[] }[]>([]);
  const sound = useSound(), kana = useKana(), [quiet, turn] = useQuiet(), q = qs[at] as SayQ | undefined, settle = useGuard(`${at}/${open}`);
  useSpend(q ? 'say' : null);
  // 基本的几种还没都练过，自己打网址进来的：回变形首页
  useEffect(() => { if (!qs.length) up(`/forms/${of}`); }, [qs]); // eslint-disable-line react-hooks/exhaustive-deps
  const sent = useRef(new Set<string>()), now = useRef({ q, open, wrong }); now.current = { q, open, wrong };
  const pay = (all: boolean) => { const x = now.current; if (x.q && x.open) keep(x.q, x.wrong, sent.current, all, (id, ok) => addForm(id, ok, 'say', today())); };
  useEffect(() => {
    const away = () => { if (document.hidden) pay(false); }, leave = () => pay(false); document.addEventListener('visibilitychange', away); addEventListener('pagehide', leave);
    return () => { document.removeEventListener('visibilitychange', away); removeEventListener('pagehide', leave); leave(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (q) preload(q.shapes.map((s) => s.recording)); document.querySelector('.taskbody')?.scrollTo(0, 0); }, [q]);

  const check = () => { setOpen(true); if (q && !quiet) void sound.run(q.shapes.filter((s) => sound.can(s)).map((s) => [s.id, s])); };
  const next = () => { pay(true); now.current = { q: undefined, open: false, wrong: [] }; sent.current = new Set(); sound.stop(); setLog([...log, { q: q!, wrong }]); setOpen(false); setWrong([]); setAt(at + 1); };
  const mark = (id: string) => { if (!sent.current.has(id)) setWrong(wrong.includes(id) ? wrong.filter((x) => x !== id) : [...wrong, id]); };
  useKeys({ ' ': !!q && (open ? () => void sound.run(q.shapes.map((s) => [s.id, s])) : check), ...Object.fromEntries((q?.shapes ?? []).map((s, i) => [String(i + 1), open && (() => mark(s.id))])) });
  if (!qs.length) return <Task title={words.say.title} onClose={onClose}>{null}</Task>;
  const left = quiz.left(qs.length - at), last = at === qs.length - 1;
  /** 点了头一行，绿的键换了意思，那一下只拦键自己：接着点第二行不拦 */
  const foot = !q ? <div className="pair"><Btn wide onClick={onClose}>{quiz.over.leave}</Btn><Btn wide kind="primary" data-main onClick={() => { setQs(deal(data, of)); setLog([]); setAt(0); }}>{quiz.over.more}</Btn></div>
    : open ? <Settle on={!wrong.length}><Btn big wide kind="primary" data-main onClick={next}>{!wrong.length ? words.say.all : last ? quiz.next : words.say.next}</Btn></Settle> : <Btn big wide kind="primary" data-main onClick={check}>{words.say.check}</Btn>;
  return (
    <div className="fm-task" {...settle} onPointerDown={readyToSay}>
      <Task title={words.say.title} onClose={onClose} {...(q ? { sub: left, along: { at: at + 1, of: qs.length, label: left } } : {})} foot={foot} right={q ? <IconBtn up label={quiet ? quiz.loud : quiz.quiet} onClick={turn}>{quiet ? <VolumeX size={20} /> : <Volume2 size={20} />}</IconBtn> : undefined}>
        {q ? <Word key={q.word.id} q={q} open={open} quiet={quiet} wrong={wrong} sound={sound} kana={kana} onMark={mark} /> : <Over log={log} />}
      </Task>
    </div>
  );
}

/** 一个词。没对答案的时候五行空着，只写是哪种形；对了答案，左边喇叭再听一遍，点字是「没说对」 */
export function Word({ q, open, quiet, wrong, sound, kana, onMark }: { q: SayQ; open: boolean; /** 不方便出声：在心里说 */ quiet: boolean; wrong: readonly string[]; sound: Sound; kana: boolean; onMark(id: string): void }) {
  return <>
    <div className="box fm-zhs"><p><Zh>{q.word.zh}</Zh></p></div>
    <p className="fm-mark"><Zh>{open ? words.say.mark : quiet ? review.think : words.say.aloud}</Zh></p>
    <div className="box fm-five">{q.shapes.map((s) => { const on = sound.on(s.id), bad = wrong.includes(s.id), name = <span className="fm-nm">{words.name(s.form)}</span>; return (
      <div key={s.id} className={cx('fm-row', on && 'on', bad && 'bad')}>
        {open ? <>
          {sound.can(s) ? <button type="button" className="fm-rh" aria-label={(on ? common.stopHear : common.hear)(s.ja)} onClick={() => { if (on) sound.stop(); else void sound.play(s.id, s); }}><span className="fm-horn"><Volume2 size={20} aria-hidden="true" /></span></button> : <span className="fm-rh" />}
          <button type="button" className="fm-rt" aria-pressed={bad} onClick={() => onMark(s.id)}>{name}<Bent p={s} tail={shapeOf(q.word, s.form).tail} kana={kana} />{bad ? <em><X size={15} aria-hidden="true" />{words.say.wrong}</em> : null}</button>
        </> : <><span className="fm-rh" />{name}<i role="img" aria-label={words.aria.blank} /></>}
      </div>
    ); })}</div>
  </>;
}

/** 说完一组：几个词五种形都说对了；没说对的，一行一个词，写着是哪几种形 */
function Over({ log }: { log: { q: SayQ; wrong: string[] }[] }) {
  const kana = useKana(), bad = log.filter((l) => l.wrong.length);
  return (
    <div className="fm-over">
      <header><Pix name={pixOf(log.length - bad.length, log.length)} size={96} /><h1><Zh>{words.say.over(log.length - bad.length, log.length)}</Zh></h1></header>
      {bad.length ? <section><h2 className="fm-h2">{quiz.over.wrong}</h2><div className="box">{bad.map(({ q, wrong }) => <div key={q.word.id} className="li fm-bad"><b><Ja p={q.word} kana={kana} /></b><span className="grow">{q.shapes.filter((s) => wrong.includes(s.id)).map((s) => <Bent key={s.id} p={s} tail={shapeOf(q.word, s.form).tail} kana={kana} />)}</span></div>)}</div></section> : null}
    </div>
  );
}
