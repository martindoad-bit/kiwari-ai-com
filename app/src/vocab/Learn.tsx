// 【系统：页·单词】先读 docs/系统.md。
/**
 * 学新词 /words/learn。先放声音，认不认识他说；不认识的揭开看，攒够五个就考（三种问法各一回，走【答题】），考完接着看下五个。
 * 说「认识」的当场考一题，对了就不占今天的份额，没对的跟不认识的一起学。
 * 今天的学够了再进来（?more=1），是他自己加学的，不算今天的份额；没学完的下次接着那几个。随时能走，回来接着（group.tsx）；叉、「结束练习」，从哪来回哪去。
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, Eye, Volume2, X } from 'lucide-react';
import { preload } from '../audio';
import { common, play, quiz, review, vocab as words } from '../copy';
import { Empty } from '../pages/ca-kit';
import { daysOf, mark } from '../memory';
import { backOf, isQuiet, Mute, QuietBtn, Run, today, useQuiet, useSound, type Sound } from '../quiz';
import { back, usePath } from '../router';
import { PaceBtn, Wave } from '../steps/Bits';
import { getMem, useLearn, useMem } from '../store';
import { useSpend } from '../time';
import { Btn, Ja, Pix, Task, Zh, type Along } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { again, keyOf, type Q, type Saying, type Vocab, type Word } from '.';
import { allAsked, answered, check, extraFor, finish, leave, missedOf, nextWord, open, questions, restOf, resume, unseen, type Group } from './group';
import { cx, useVocab, wake, WordFace } from './parts';

const close = () => back('/words');
/** 选的那一下，看得见对错再翻过来（毫秒） */
const FLASH = 420, MISS = 900;
/** 考对了自己往下走，跟【答题】一个走法（src/quiz/parts.tsx 的 useResult，门里没有，照写一份）：放完声音再停四秒，看得完，也来得及点「其实不认识」；声音一直放不完的，最多等十秒 */
const REST = 4000, MOST = 10_000;

export function WordsLearn() {
  const { all, wait } = useVocab();
  return all ? <Walk all={all} /> : <Task title={words.run.learn} onClose={close}>{wait}</Task>;
}

function Walk({ all }: { all: Vocab }) {
  const more = new URLSearchParams(usePath().split('?')[1] ?? '').get('more') === '1', mem = useMem(), { kana } = useLearn().prefs, sound = useSound(), [quiet, turnQuiet] = useQuiet();
  const [g, setG] = useState(() => { const b = getMem(), day = today(); return resume(b, all, day) ?? open(b, all, day, more ? extraFor(b, all, day).goal : b.set.words); });
  /** 手上这张。定下来就不换：答了它，记录会变，不能从手底下抽走 */
  const [w, setW] = useState(() => g && nextWord(g, getMem(), all, today()));
  /** 走到哪了，现在的：离开的那一下（Run 收尾才记的最后一题）也要认得 */
  const now = useRef(g), put = (x: Group | null, done?: boolean) => { now.current = x; setG(x); if (x) (done ? finish : leave)(x); }, can = (p: Saying) => !quiet && !!sound.can(p);
  useSpend(g ? 'quiz' : null);

  /** 「没有日语语音，去设置里加」这么长的说明，只在头一个放不出来的词上说 */
  const told = useRef<string | null>(null);
  /** 头一个词还没答，考的几个也是没学过的：先取好声音，点了马上就有 */
  useEffect(() => { if (g && !g.quiz) preload([w?.id, ...unseen(getMem(), all, today())].slice(0, 5).flatMap((id) => (id ? [all.words[id].recording ?? '', all.words[id].ex.recording ?? ''] : []))); }, [w]); // eslint-disable-line react-hooks/exhaustive-deps

  const on = !!g && (g.quiz || (!w && g.ids.length > 0)), sure = !!g && g.ids.every((id) => quiet || sound.can(all.words[id]) !== null);
  /** 这一组要考的。开考那一刻定下来，答着不重算 */
  const qs = useMemo(() => (on && sure ? questions(g!, all, { can }) : null), [on, sure, g?.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const missed = useMemo(() => (g && qs ? missedOf(g, getMem(), today()) : []), [qs]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { const b = getMem(), day = today(), x = open(b, all, day, now.current?.goal ?? b.set.words); put(x); setW(x && nextWord(x, b, all, day)); };
  // 上次刚好考完就关了的：没有要考的了，接着看下几个
  useEffect(() => { if (qs && !qs.length) start(); }, [qs]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!g || (!w && !on)) return <Task title={words.run.learn} onClose={close}><Empty to="/words" label={common.back} onGo={close} title>{words.all(Object.keys(all.words).length)}</Empty></Task>;
  /** 做完那页写「今天还剩几个」：加学的不写，接不接着学随他 */
  const rest = restOf(g.goal, mem, all, today());
  if (on) {
    if (!qs?.length) return <Task title={words.run.learn} onClose={close}>{null}</Task>;
    return <Run key={g.seed} title={words.run.learn} qs={qs} missed={missed} kana={kana} left={rest.more ? 0 : rest.n} onClose={close} onMore={unseen(mem, all, today()).length ? start : undefined}
      gap={(q, x) => daysOf(q.id, x, q.k)} again={(q) => again(q, all, `${g.seed}/${q.k}`, { can }) ?? q}
      onGrade={(q, x) => { mark(q.id, x, q.k); const y = answered({ ...now.current!, quiz: true }, q); put(y, allAsked(y, qs)); }} />;
  }
  const tell = (yes: boolean) => { const x = now.current!, had = x.ids.includes(w!.id); if (yes) put({ ...x, seen: x.seen + 1 }); else if (!had) put({ ...x, ids: [...x.ids, w!.id], seen: x.seen + 1 }); };
  const go = () => { const x = nextWord(now.current!, getMem(), all, today()); if (!x && now.current!.ids.length) put({ ...now.current!, quiz: true }); setW(x); };
  const at = g.ids.length + (g.ids.includes(w!.id) ? 0 : 1);
  return <Card key={w!.id} told={told} w={w!} all={all} seed={g.seed} sound={sound} quiet={quiet} onQuiet={turnQuiet} sub={rest.n ? (rest.more ? quiz.left : words.done.part)(rest.n) : undefined} along={{ at, of: g.want }} onTell={tell} onNext={go} />;
}

/**
 * 一个词：先听（字盖着）→ 认识：考一题 → 对了、没对；不认识：直接揭开。
 * 放不出声音的、不方便出声的，字先亮着，中文还盖着。
 */
function Card({ told, w, all, seed, sound, quiet, onQuiet, sub, along, onTell, onNext }: { told: { current: string | null }; w: Word; all: Vocab; seed: string; sound: Sound; quiet: boolean; onQuiet(): void; sub?: string; along: Along; /** 认识（考过了）；不认识、考了没对 */ onTell(yes: boolean): void; onNext(): void }) {
  const [at, setAt] = useState<'ask' | 'check' | 'know' | 'miss' | 'new'>('ask'), [shown, setShown] = useState(false), [q, setQ] = useState<Q | null>(null), [picked, setPicked] = useState<number | null>(null), [stay, setStay] = useState(false), [run, setRun] = useState(false), [failed, setFailed] = useState(false), [days, setDays] = useState(0);
  const can = sound.can(w), mute = can === false || failed, silent = mute || quiet, bare = shown || silent, open = at === 'know' || at === 'miss' || at === 'new', settle = useSettle(at);
  if (can === false) told.current ??= w.id;
  const hear = (auto?: boolean) => { void sound.play('w', w, { auto }).then((x) => setFailed(x === 'failed')); };
  useEffect(() => { if (can && !isQuiet()) hear(true); }, [can]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.querySelector('.taskbody')?.scrollTo(0, 0); }, [at]);

  /** 考对了，先不记：说不定要改成「其实不认识」。离开这张、切出去，就记上 */
  const owed = useRef<string | null>(null), [paid, setPaid] = useState(false);
  const pay = () => { const k = owed.current; if (k) { owed.current = null; mark(keyOf(w.id), 4, k); } };
  useEffect(() => {
    const away = () => { if (document.hidden && owed.current) { pay(); setPaid(true); } }; document.addEventListener('visibilitychange', away); addEventListener('pagehide', pay);
    return () => { document.removeEventListener('visibilitychange', away); removeEventListener('pagehide', pay); pay(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => { if (at === 'know') { pay(); onTell(true); } sound.stop(); onNext(); };
  const teach = (how: 'new' | 'miss') => { setAt(how); onTell(false); if (!quiet) void sound.run([['w', w], ...(sound.can(w.ex) ? [['ex', w.ex] as [string, Saying]] : [])]); };
  const strange = () => { owed.current = null; teach('new'); };
  const know = () => { const x = check(w, all, getMem(), seed, { can: (p) => !quiet && !mute && !!sound.can(p) }); sound.stop(); if (!x) { strange(); return; } setQ(x); setAt('check'); if (x.hear) hear(true); };
  const choose = (i: number) => {
    if (!q || picked !== null || i >= q.opts.length) return;
    const ok = !!q.opts[i]?.right; setPicked(i); sound.stop();
    if (ok) { owed.current = q.k; setDays(daysOf(q.id, 4, q.k)); } else { setDays(daysOf(q.id, 1, q.k)); mark(q.id, 1, q.k); onTell(false); }
    setTimeout(() => { if (!ok) { teach('miss'); return; } setAt('know'); if (!isQuiet() && sound.can(w)) heard.current = sound.play('w', w, { auto: true }); }, ok ? FLASH : i < 0 ? 0 : MISS);
  };
  /** 绿键上看得出在走。碰一下屏幕哪儿都行、切出去，就停下来等他 */
  const heard = useRef<Promise<unknown>>(Promise.resolve()), then = useRef(next), going = at === 'know' && !stay && !paid; then.current = next;
  useEffect(() => {
    if (!going) return; let on = true, t: ReturnType<typeof setTimeout> | undefined;
    const most = setTimeout(() => walk(), MOST), walk = () => { if (!on || t) return; clearTimeout(most); setRun(true); t = setTimeout(() => then.current(), REST); };
    void heard.current.then(walk);
    const halt = () => setStay(true), away = () => { if (document.hidden) halt(); };
    document.addEventListener('pointerdown', halt, true); document.addEventListener('visibilitychange', away);
    return () => { on = false; clearTimeout(t); clearTimeout(most); setRun(false); document.removeEventListener('pointerdown', halt, true); document.removeEventListener('visibilitychange', away); };
  }, [going]);
  useKeys({
    ' ': () => { setStay(true); if (can) hear(); }, 0: at === 'check' && (() => choose(-1)),
    1: at === 'ask' ? strange : at === 'check' ? () => choose(0) : at === 'know' && !paid ? strange : null, 2: at === 'ask' ? know : at === 'check' ? () => choose(1) : null, 3: at === 'check' && (() => choose(2)), 4: at === 'check' && (() => choose(3)),
  });

  const horn = can ? <button type="button" className={cx('vc-say', sound.on('w') && 'on')} aria-label={common.replay} onClick={() => hear()}><span className="vc-horn" aria-hidden="true"><Volume2 size={26} /></span><Wave ja={w.ja} on={sound.on('w')} /></button> : null;
  const foot = at === 'ask' ? <><p className="vc-ask"><Zh>{silent ? words.card.askSeen : words.card.ask}</Zh></p><div className="pair"><Btn big onClick={strange}>{review.strange}</Btn><Btn big onClick={know}>{review.know}</Btn></div></>
    : at === 'check' ? <Btn big wide disabled={picked !== null} onClick={() => choose(-1)}>{quiz.unknown}</Btn>
    : at === 'know' && !paid ? <div className="pair"><Btn big onClick={strange}>{review.not.word}</Btn><Btn big kind="primary" data-main onClick={next}>{going && run ? <i className="push" style={{ '--ms': `${REST}ms` } as CSSProperties} aria-hidden="true" /> : null}<span>{words.card.next}</span></Btn></div>
    : <Btn big wide kind="primary" data-main onClick={next}>{words.card.next}</Btn>;
  return (
    // iPhone 只让点过一次的页面自己开口念：点哪一下都先叫醒它
    <div className="vc-task" {...settle} onClick={() => wake([w, w.ex])}>
      <Task title={words.run.learn} sub={sub} along={{ ...along, label: sub }} onClose={() => { if (at === 'know') { pay(); onTell(true); } close(); }} right={<PaceBtn />} foot={<div className="vc-foot">{foot}</div>}>
        {at === 'ask' ? <div className="box vc-cue">
          {bare ? <><p className="ja"><Ja p={w} /></p>{w.kana !== w.ja ? <p className="read" lang="ja">{w.kana}</p> : null}</> : <Pix name="huahua-listen" size={132} />}
          {horn}
          {can && sound.phone(w) ? <small>{common.sound.phone}</small> : null}
          {failed && can ? <Mute>{common.sound.failed}</Mute> : can === false && told.current === w.id ? <Mute>{common.sound.none}</Mute> : null}
          {can || quiet ? <div className="vc-links">{bare ? null : <button type="button" className="qz-link" onClick={() => setShown(true)}><Eye size={18} aria-hidden="true" />{words.card.show}</button>}<QuietBtn on={quiet} turn={() => { onQuiet(); if (quiet) hear(true); }} /></div> : null}
        </div> : null}
        {at === 'check' && q ? <>
          <div className="box vc-cue small">{q.hear ? horn : q.zh ? <p className="zh"><Zh>{q.zh}</Zh></p> : null}</div>
          <div className="vc-q"><p><Zh>{q.ask}</Zh></p><small><Zh>{words.card.check}</Zh></small></div>
          <div className="vc-opts" role="group" aria-label={q.ask}>{q.opts.map((o, i) => {
            const m = picked === null ? undefined : o.right ? 'right' : i === picked ? 'wrong' : 'rest';
            return <button key={i} type="button" className="btn secondary vc-opt" data-mark={m} disabled={picked !== null} onClick={() => choose(i)}><span>{o.ja ? <Ja p={{ ja: o.ja }} /> : <Zh>{o.zh ?? ''}</Zh>}</span>{m === 'right' ? <Check size={22} aria-label={quiz.aria.right} /> : m === 'wrong' ? <X size={22} aria-label={quiz.aria.wrong} /> : null}</button>;
          })}</div>
        </> : null}
        {open ? <>
          <WordFace w={w} sound={sound} />
          {at === 'new' ? null : <p className={cx('vc-res', at === 'miss' && 'no')} role="status"><i aria-hidden="true">{at === 'know' ? <Check /> : <X />}</i><b>{at === 'know' ? play.quiz.right : play.quiz.wrong}</b><span>{backOf(days)}</span></p>}
        </> : null}
      </Task>
    </div>
  );
}
