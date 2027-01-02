// 【系统：页·变形】先读 docs/系统.md。
/**
 * 练。接着练 /forms/verb/go；只练一种形 /form/te/go，只练一条规则 /form/te/go?rule=te.mu。
 * 头一回碰到一种形，先出讲解。点词尾、放进句子都是：点一个键，当场看见对错、记一笔、念一遍。对了念完自己走，点一下哪儿都行马上走；错了停住，按「继续」才走。
 * 键在最下面，位置不变：没答的时候键下面是「不知道」，答完原地换成「继续」。怎么走在 walk.tsx。叉、「结束练习」：从哪来回哪去。
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { Check, ChevronRight, Volume2, VolumeX, X } from 'lucide-react';
import { preload, readyToSay } from '../audio';
import { common, forms as words, quiz } from '../copy';
import { Empty, Missing } from '../pages/ca-kit';
import { isQuiet, today, useQuiet, useSound, type Sound } from '../quiz';
import { back, here, replace, usePath } from '../router';
import { addForm, getForms, sawForm } from '../store';
import { useSpend } from '../time';
import { Btn, IconBtn, Ja, Pix, Sheet, Task, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { picking } from '../ui/pick';
import { rubyParts } from '../ui/text';
import type { Ask, Look, TailQ, Want } from '.';
import type { FormsData } from './data';
import { Bent, cx, Filled, kindsOf, Lesson, ofIn, shapeOf, useBank, useGuard, useKana, wordsOf } from './parts';
import { alongOf, answer, begin, goesOn, goOf, learnt, missedOf, NONE, nowOf, onward, REST, scoreOf, slipped, step, teachOf, type Log, type Missed, type Walk } from './walk';

/** 接着练：/forms/verb/go */
export function FormsGo({ of }: { of: string }) {
  const { data, wait } = useBank(), o = ofIn(of), close = () => back(`/forms/${of}`); if (!o) return <Missing what={common.noPage} />;
  return data ? <Practice data={data} want={{ of: o }} title={words.title[o]} onClose={close} /> : <Task title={words.title[o]} onClose={close}>{wait}</Task>;
}
/** 只练一种形、一条规则：/form/te/go?rule=te.mu */
export function FormGo({ id }: { id: string }) {
  const { data, wait } = useBank(), rule = new URLSearchParams(usePath().split('?')[1] ?? '').get('rule') ?? undefined, form = data?.forms.find((f) => f.id === id), close = () => back(`/form/${id}`), title = words.name(id) ? words.page.go(id, rule) : words.title.verb;
  // 换一条规则练，从头来
  return data && form ? <Practice key={rule} data={data} want={{ of: form.of, form: id, rule }} title={title} onClose={close} /> : <Task title={title} onClose={close}>{data ? <Lost onClose={close} /> : wait}</Task>;
}
const Lost = ({ onClose }: { onClose(): void }) => <Empty to="/forms/verb" label={common.back} onGo={onClose} title>{common.noPage}</Empty>;
const seedOf = () => Math.random().toString(36).slice(2);

export function Practice({ data, want, title, onClose }: { data: FormsData; want: Omit<Want, 'seed'>; title: string; onClose(): void }) {
  const [w, setW] = useState(() => begin(data, getForms(), today(), want, seedOf())), now = useRef(w), put = (x: Walk) => { now.current = x; setW(x); };
  const sound = useSound(), kana = useKana(), [quiet, turn] = useQuiet(), q = nowOf(w), teach = teachOf(w), { res } = w;
  useSpend(w.qs.length ? 'quiz' : null);
  /** 停下来等他了；绿键上走多久，没在走是 0 */
  const [stay, setStay] = useState(false), [run, setRun] = useState(0), [help, setHelp] = useState(false), heard = useRef<Promise<number>>(Promise.resolve(0)), down = useRef(0), going = goesOn(w, stay);
  const settle = useGuard(`${w.seed}/${w.at}/${!!res}/${teach}`);

  /** 自己走过来的那一刻；他按着走的是 null */
  const came = useRef<number | null>(null);
  const next = (self?: boolean) => { if (!now.current.res) return; came.current = self ? performance.now() : null; sound.stop(); setStay(false); setHelp(false); put(step(now.current)); };
  const say = (x: Ask, auto?: boolean) => sound.play('r', voiceOf(x), { auto });
  const choose = (key: string) => {
    const was = now.current, x = answer(was, key, data, today(), (id, ok, k) => { addForm(id, ok, k, today()); return getForms(); }); if (x === was) return;
    put(x); const at = nowOf(x)!, loud = !isQuiet() && sound.can(voiceOf(at)), read = x.res!.also ? REST.read : 0;
    heard.current = loud ? say(at, true).then((h) => read || (h === 'done' ? REST.said : REST.mute)) : Promise.resolve(read || REST.mute);
  };
  const then = useRef(next); then.current = next;
  useEffect(() => { if (!going) return; const off = onward(document, heard.current, { onRun: setRun, onNext: () => then.current(true), onHalt: () => setStay(true) }); return () => { off(); setRun(0); }; }, [going, w.at]);
  // 后面几题的声音先读好：点了马上就念
  useEffect(() => { preload(w.qs.slice(w.at, w.at + 4).map((x) => voiceOf(x).recording)); document.querySelector('.taskbody')?.scrollTo(0, 0); }, [w.at, teach]); // eslint-disable-line react-hooks/exhaustive-deps
  useKeys({ ' ': res && (() => { setStay(true); void say(q!); }), 0: !res && !teach && !!q && (() => choose(NONE)), ...(res || teach || !q ? {} : board(q)) });
  function board(x: Ask) { return Object.fromEntries(rowsOf(x).flatMap((r, i) => r.map((k, n) => [PADS[i]?.[n] ?? '', () => choose(k.key)]))); }

  if (!w.qs.length) return <Task title={title} onClose={onClose}><Lost onClose={onClose} /></Task>;
  /** 再来一组。真没有题了，也不留一个按不动的键：回到来的那一页 */
  const again = () => { const x = begin(data, getForms(), today(), want, seedOf()); if (x.qs.length) put(x); else onClose(); };
  /** 去练刚错过的那一条。换掉做完的这一页，不留在返回记录里：练完点叉，回到他进来的地方，不会又开一组 */
  const only = (m: Missed) => { const to = goOf(m); sound.stop(); if (here() === to) again(); else replace(to); };
  /** 对了，点一下哪儿都是马上走。按着不放的、在选字的、点在别的按钮上的不算 */
  const tap = (e: MouseEvent<HTMLElement>) => { if (!res?.ok || (e.target as Element).closest('button:not(.fm-key),a,[role=button],[role=dialog]') || performance.now() - down.current > HOLD || picking(e)) return; next(); };
  const form = (id: string) => data.forms.find((f) => f.id === id)!, along = alongOf(w);
  const top = { title, onClose, ...(q ? { sub: quiz.left(w.left), along: { ...along, label: quiz.left(w.left) } } : {}), right: q ? <IconBtn up label={quiet ? quiz.loud : quiz.quiet} onClick={turn}>{quiet ? <VolumeX size={20} /> : <Volume2 size={20} />}</IconBtn> : undefined };
  return (
    // iPhone 只让点过一次的页面自己开口念：点哪一下都先叫醒它
    <div className="fm-task" {...settle} onPointerDown={() => { down.current = performance.now(); readyToSay(); }} onClick={tap}>
      {!q ? <Task {...top} foot={<div className="pair"><Btn wide onClick={onClose}>{quiz.over.leave}</Btn><Btn wide kind="primary" data-main onClick={again}>{words.go}</Btn></div>}><Over log={w.log} data={data} onOnly={only} /></Task>
        : teach ? <Task {...top} title={words.name(teach)} foot={<Btn big wide kind="primary" data-main onClick={() => { sound.stop(); sawForm(teach, today()); put(learnt(now.current)); }}>{words.teach}</Btn>}><Lesson data={data} form={form(teach)} sound={sound} /></Task>
        : <Task {...top} foot={<div className="fm-foot"><Keys q={q} res={res} kana={kana} onPick={choose} />{res ? <Btn big wide kind="primary" data-main onClick={() => next()}>{run ? <i className="push" style={{ '--ms': `${run}ms` } as CSSProperties} aria-hidden="true" /> : null}<span>{quiz.next}</span></Btn> : <Btn big wide onClick={(e) => { if (!slipped(came.current, e.detail ? down.current : performance.now())) choose(NONE); }}>{quiz.unknown}</Btn>}</div>}>
            <Card key={`${w.seed}/${w.at}`} q={q} res={res} zh={form(q.form).zh} kana={kana} sound={sound} onHear={() => { setStay(true); if (sound.on('r')) sound.stop(); else void say(q); }} onHelp={() => setHelp(true)} />
          </Task>}
      {help && q ? <Sheet title={words.name(q.form)} onClose={() => { sound.stop(); setHelp(false); }}><Lesson data={data} form={form(q.form)} sound={sound} now={q.k === 'tail' ? q.rule.id : undefined} /></Sheet> : null}
    </div>
  );
}
/** 按住这么久才松手，是在看，不是点（毫秒） */
const HOLD = 600;
/** 电脑上的键：跟屏幕上一样摆，头一行 1 2 3 4 5，往下 q、a、z 起 */
const PADS = ['12345', 'qwert', 'asdfg', 'zxcvb'];
/** 揭晓的时候念什么：点词尾念变好的词，放进句子念整句 */
const voiceOf = (q: Ask): Look => (q.k === 'line' ? q.line.full : q.right);

/* ---------- 键 ---------- */
interface Key { key: string; ja: string; ruby?: string }
const rowsOf = (q: Ask): Key[][] => (q.k === 'line' ? q.keys : q.keys.map((r) => r.map((key) => ({ key, ja: q.form === 'type' ? words.types.verb[key] : key }))));
/** 一个键几个字宽：头一个汉字的注音比它宽的（{働|はたら}きます），两边各露出来一截，也算上，不然注音顶出键外面。注音是字的 RT 那么大（forms.css 的 .whole） */
const RT = 0.56, wideOf = ({ ja, ruby }: Key, kana: boolean): number => { const n = [...ja].length, m = kana && ruby ? /^\{([^|]+)\|([^}]+)\}/.exec(ruby) : null; return m ? n + Math.min(1, Math.max(0, m[2].length * RT - m[1].length)) : n; };
/** 一样大，一行几个照最长的那一行，短的那行右边空着。摆哪儿听 q.keys 的：点词尾的永远不变，放进句子的每题自己打乱。字照最长的那个定大小，窄的手机、最大的字号也装得下 */
export function Keys({ q, res, kana, onPick }: { q: Ask; res: Walk['res']; kana: boolean; onPick(key: string): void }) {
  const rows = rowsOf(q), cols = Math.max(...rows.map((r) => r.length)), long = Math.max(...rows.flat().map((k) => wideOf(k, kana)));
  return (
    <div className={cx('fm-keys', q.k === 'line' && 'whole')} data-rows={rows.length} role="group" aria-label={q.k === 'line' ? words.aria.line : words.aria.tail} style={{ '--cols': cols, '--long': long, '--rows': rows.length } as CSSProperties}>{rows.flatMap((r, i) => r.map((k, n) => {
      const mark = !res ? undefined : k.key === q.key ? 'right' : k.key === res.key ? (res.ok ? 'right' : 'wrong') : 'rest';
      // 答完不用 disabled：对了以后，点在键上也是马上走
      return <button key={k.key} type="button" className="btn secondary fm-key" style={{ gridRow: i + 1, gridColumn: n + 1 }} data-mark={mark} aria-disabled={!!res || undefined} onClick={res ? undefined : () => onPick(k.key)}><Ja p={k} kana={kana} /></button>;
    }))}</div>
  );
}

/* ---------- 题面 ---------- */
/** 带注音的，去掉后面 n 个字 */
const cutRuby = (ruby: string, n: number): string => { const xs = rubyParts(ruby).map((x) => (typeof x === 'string' ? x : `{${x[0]}|${x[1]}}`)); for (; n > 0 && xs.length; ) { const x = xs.pop()!; if (x.startsWith('{')) break; if (x.length > n) { xs.push(x.slice(0, -n)); break; } n -= x.length; } return xs.join(''); };
/** 空前面留着的那几个字。变了以后读音也跟着变的（来る → 来て），不标读音：标了是错的 */
const stemOf = (q: TailQ): Pick<Look, 'ja' | 'ruby'> => { const ruby = cutRuby(q.from.ruby ?? q.from.ja, q.from.ja.length - q.stem.length); return q.right.ruby?.startsWith(ruby) ? { ja: q.stem, ruby } : { ja: q.stem }; };
const Gap = () => <span className="fm-gap" role="img" aria-label={words.aria.blank} />;

export function Card({ q, res, zh, kana, sound, onHear, onHelp }: { q: Ask; res: Walk['res']; /** 这种形干什么用的，一行 */ zh: string; kana: boolean; sound: Sound; onHear(): void; onHelp(): void }) {
  const box = useRef<HTMLDivElement>(null), type = q.form === 'type', s = shapeOf(q.word, q.form), voice = voiceOf(q);
  /** 答完装不下：字小一号，再不行再小一号（不小于平常的例句），中文、对的样子、错在哪都留在眼前。还不行，先保住对没对。画之前就量好，不会跳两下 */
  const [tight, setTight] = useState(0);
  useLayoutEffect(() => { const b = box.current?.closest('.taskbody'); if (!res || !b || b.scrollHeight <= b.clientHeight + 1) return; if (tight < 2) setTight(tight + 1); else box.current?.scrollIntoView({ block: 'nearest' }); }, [res, tight]);
  /** 他拼出来的：划掉 */
  const wrong = res && !res.ok && res.key !== NONE ? <del>{type ? words.types.verb[res.key] : <Ja p={{ ja: res.made, ruby: res.madeRuby }} kana={kana} />}</del> : null;
  const right = type ? <b className="fm-tail">{words.types.verb[q.key]}</b> : q.k === 'tail' && q.stem ? <Bent p={q.right} tail={q.key} kana={kana} /> : <Bent p={q.right} tail={s.tail} kana={kana} />;
  const look = res ? (res.ok ? 'right' : 'wrong') : undefined;
  return (
    <div className="fm-q" data-tight={(res && tight) || undefined}>
      <div className="box fm-card" data-look={look}>
        {q.re ? <em className="fm-re">{words.again}</em> : null}
        {q.k === 'tail' ? <>
          <p className="fm-want"><Zh>{words.ask(q.form)}</Zh></p>
          <div className="fm-from"><p className="fm-word"><Ja p={q.from} kana={kana} /></p><p className="fm-mean"><Zh>{q.word.zh}</Zh></p></div>
          <p className="fm-made">{res ? <>{wrong}<span className="fm-got">{right}</span></> : <>{q.stem ? <Ja p={stemOf(q)} kana={kana} /> : null}<Gap /></>}</p>
        </> : <>
          <p className="fm-say"><Zh>{q.line.zh}</Zh></p>
          <p className="fm-sen"><Filled l={q.line} kana={kana} lead={wrong}>{res ? <span className="fm-got">{right}</span> : <Gap />}</Filled></p>
          <p className="fm-use1"><Ja p={q.word} kana={kana} /><span><Zh>{q.word.zh}</Zh></span></p>
        </>}
      </div>
      <Verdict q={q} res={res} zh={zh} onHelp={onHelp} at={box} horn={res && sound.can(voice) ? <button type="button" className={cx('fm-play', sound.on('r') && 'on')} aria-label={sound.on('r') ? common.stopHear(voice.ja) : common.replay} onClick={onHear}><Volume2 size={21} aria-hidden="true" /></button> : null} />
    </div>
  );
}
/** 对没对，错在哪。没答的时候占着地方，答完键不跳 */
function Verdict({ q, res, zh, onHelp, horn, at }: { q: Ask; res: Walk['res']; zh: string; onHelp(): void; /** 再听一遍 */ horn: ReactNode; at: RefObject<HTMLDivElement | null> }) {
  // 放进句子错了：先写这一句为什么用这种形（「のが好き前面，用辞书形」），光说两种形各是什么，等于没说。没有这句话的才说是哪种形；点了「不知道」，没有点错的那个，写它干什么用
  const why = res?.why && (res.why.code === 'use' && q.k === 'line' && q.line.hint ? q.line.hint : res.why.code === 'use' && !res.why.got ? words.over.missed(res.why.want, zh) : words.why(res.why, q.word));
  return (
    <div className={cx('fm-res', res && !res.ok && 'no', q.k === 'line' && 'two')} role="status" ref={at}>{res ? <>
      <p><i aria-hidden="true">{res.ok ? <Check /> : <X />}</i><b>{res.ok ? quiz.right : res.key === NONE ? quiz.unsaid : quiz.wrong}</b>{horn}{res.ok ? null : <button type="button" className="fm-help" onClick={onHelp}>{q.form === 'type' ? words.page.sort : q.k === 'line' ? words.page.use : words.page.how}<ChevronRight size={17} aria-hidden="true" /></button>}</p>
      {why ? <p className="fm-why"><Zh>{why}</Zh></p> : res.also ? <p className="fm-why"><Zh>{words.also(q.right.ja, { ...res.also, made: res.made })}</Zh></p> : null}
    </> : null}</div>
  );
}

/* ---------- 一组完了 ---------- */
/** 做完了的小人：对了一半以上才拍手。没到一半还笑，像在笑他 */
export const pixOf = (ok: number, all: number): string => (ok * 2 >= all ? 'wen-done' : 'wen-note');
/** 错过的规则，点了就去练那一条 */
export function Over({ log, data, onOnly }: { log: Log[]; data: FormsData; onOnly(m: Missed): void }) {
  const { ok, all } = scoreOf(log), missed = missedOf(log), bank = wordsOf(data);
  const what = (m: Missed) => { const f = data.forms.find((x) => x.id === m.form), r = f?.rules.find((x) => x.id === m.rule); return m.line ? words.page.line : m.word ?? { ends: m.ends, to: m.to, kinds: f && r ? kindsOf(r, f.of, bank) : [] }; };
  return (
    <div className="fm-over">
      <header><Pix name={pixOf(ok, all)} size={96} /><h1><Zh>{words.over.title(ok, all)}</Zh></h1></header>
      {missed.length ? <section><h2 className="fm-h2">{quiz.over.wrong}</h2><div className="box">{missed.map((m) => <button key={m.key} type="button" className="li" onClick={() => onOnly(m)}><span className="grow"><b><Zh>{words.over.missed(m.form, what(m))}</Zh></b></span><ChevronRight size={20} aria-hidden="true" /></button>)}</div></section> : null}
    </div>
  );
}
