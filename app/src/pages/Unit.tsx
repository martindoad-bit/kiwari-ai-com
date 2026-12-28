/** 一件事 /unit/1.1：开始听、对方会怎么说、你要怎么说、对话 */
import { useEffect, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Play, Volume2 } from 'lucide-react';
import { say, useCanSay } from '../audio';
import { soloIn, UNITS } from '../content';
import { askName, common, place as words } from '../copy';
import { useSavedClips } from '../offline';
import { FLAGS } from '../flags';
import { deck } from '../play/deck';
import { firstOf, levelIn, pileOf, pilesFor, stayOf } from '../play/list';
import { playUnit } from '../play/open';
import { askKnown, unitState } from '../review';
import { go } from '../router';
import { setPrefs, useLearn } from '../store';
import type { ClipHead, Phrase, UnitHead } from '../types';
import { Btn, Failed, Ja, Link, Pix, Seg, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useUnit } from '../useUnit';
import { headingOf, upOf } from '../world';
import { Blossom } from '../world/Blossom';
import { plain } from '../world/cast';
import { useOnline } from '../world/saved';
import { thing } from '../world/things';
import { cx, Missing, useKeepScroll, useKept } from './ca-kit';
import { hasSay, nobody, onlyQuiz, pilesOf, playable, quizPath } from './place-kit';
import { Download } from './Download';
import { PlaceTop } from './PlaceTop';
import './Place.css';
import './Unit.css';

export default function UnitPage({ unit }: { unit: string }) { return UNITS[unit] ? <Page h={UNITS[unit]} /> : <Missing />; }

const { names } = common;

function Page({ h }: { h: UnitHead }) {
  useKeepScroll();
  const learn = useLearn(), { unit, failed, retry } = useUnit(h.id), t = thing(h.id), quiz = onlyQuiz(h), { level } = learn.prefs, stay = quiz ? undefined : stayOf(learn, h.id, level), st = unitState(learn, h.id);
  const online = useOnline(), have = useSavedClips(), dead = !online && (failed || (!quiz && !playable(h.id, have, learn)));
  const start = () => { if (quiz) go(quizPath(h.id)); else playUnit(h.id); }, piles = pilesOf(h.id, level), first = quiz ? undefined : stay?.clip ?? firstOf(learn, pileOf(h.id, level));
  useKeys({ Enter: !dead && start });
  // 点了马上出声：要放的那段先读好
  useEffect(() => { if (first && !dead) { const x = setTimeout(() => deck.warm(first), 250); return () => clearTimeout(x); } }, [first, dead]);
  // 网回来了，自己再读一次
  useEffect(() => { if (online && failed) retry(); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps
  const groups = unit ? [...new Set(unit.bank.map((b) => b.group))] : [];
  return (
    <main className="page wide un">
      <div className="un-side">
        <PlaceTop scene={h.scene} unit={h.id} name={headingOf(h.id)} up={upOf(h.id)} bloom={st.done} />
        {dead ? <p className="pc-off" role="status">{words.off}</p> : <Btn kind="primary" big wide data-main onClick={start}>{quiz ? null : <Play size={24} fill="currentColor" aria-hidden="true" />}{quiz ? words.start : stay ? names.resume : names.start}</Btn>}
        {/* 难度就这一个开关，全 App 都听它：拨在哪，绿的放哪一堆，下面的单子先摆哪一堆。这件事有几堆出几格；拨着的那一堆它没有，亮的是退到的那一格，绿的放的就是它 */}
        {piles.length > 1 && !dead ? <Seg className="un-level" label={words.level} value={levelIn(h.id, level)} options={pilesFor(h.id).map((v) => ({ v, name: names[v] }))} onPick={(v) => setPrefs({ level: v })} /> : null}
        {st.tryNow && !dead ? <Link className="box un-try" to={`/try/${h.id}`}><Pix name={t.icon} size={46} /><b>{words.tryNew}</b><ChevronRight size={22} aria-hidden="true" /></Link> : null}
      </div>
      <div className="un-main">
        {failed && online ? <Failed retry={retry} /> : null}
        {h.asks && !failed ? (
          <Part title={names.phrases}>{unit ? unit.asks.map((a) => { const known = askKnown(learn, a.id); return (
            <Link key={a.id} className="li" to={`/ask/${a.id}`} aria-label={known ? words.doneOf(askName(a.intent)) : undefined}><b className="grow"><Zh>{askName(a.intent)}</Zh></b>{known ? <Blossom id={a.id} size={30} /> : null}<ChevronRight size={20} aria-hidden="true" /></Link>
          ); }) : Array.from({ length: h.asks }, (_, i) => <span key={i} className="li un-wait" aria-hidden="true"><i /></span>)}</Part>
        ) : null}
        {/* 开口的两行。上面一行是这件事的：要说的几句，练这几句、照这件事和文桑聊都在里面；下面一行去口语页，不分哪件事 */}
        {hasSay(h.id) && !failed ? <div className="box">
          <Link className="li un-say" to={`/say/${h.id}`}>{plain(h.id) ? null : <Pix name="huahua-speak" size={38} />}<b className="grow">{names.mine}</b><ChevronRight size={20} aria-hidden="true" /></Link>
          {FLAGS.basics ? <Link className="li un-say" to="/speak">{plain(h.id) ? null : <Pix name="friend" size={38} />}<b className="grow">{words.speak}</b><ChevronRight size={20} aria-hidden="true" /></Link> : null}
        </div> : null}
        {unit?.keywords.length ? <Part title={names.words}><Fold name="words" xs={unit.keywords}>{(p, i) => <Word key={i} p={p} />}</Fold></Part> : null}
        {groups.length ? <Part title={quiz ? undefined : names.drill}>{groups.map((g) => <Link key={g} className="li" to={quizPath(h.id, g)}><b className="grow"><Zh>{g}</Zh></b><ChevronRight size={20} aria-hidden="true" /></Link>)}</Part> : null}
        {dead ? null : <>
          {piles.map(({ name, xs }) => <Pile key={name} h={h} name={name} title={name === 'long' ? words.long : piles.length > 1 ? names[name] : nobody(h) ? undefined : words.clips} xs={xs} now={stay?.clip} />)}
        </>}
        {/* 没有上一层的（药店、邮局）：地方页底下那条下载，放在这儿 */}
        {soloIn(h.scene) ? <Download place={String(h.scene)} /> : null}
      </div>
    </main>
  );
}

const Part = ({ title, children }: { title?: string; children: ReactNode }) => <section>{title ? <h2 className="un-h">{title}</h2> : null}<div className="box">{children}</div></section>;

/** 太长的先露五行，点了全出来，返回的时候还是展开的。at：停着的那一行，从它上面一行露起 */
const FEW = 5;
function Fold<T>({ name, xs, at = 0, children }: { name: string; xs: T[]; at?: number; children(x: T, i: number): ReactNode }) {
  const [all, setAll] = useKept(`un-${name}`, false), cut = !all && xs.length > FEW + 2, from = Math.max(0, Math.min(at - 1, xs.length - FEW));
  return <>{(cut ? xs.slice(from, from + FEW) : xs).map(children)}{cut ? <button type="button" className="li un-more" onClick={() => setAll(true)}>{common.showMore}<ChevronDown size={18} aria-hidden="true" /></button> : null}</>;
}

/** 一堆对话，一行一段。听过的字淡一点，停着的那段垫一层底色 */
function Pile({ h, name, title, xs, now }: { h: UnitHead; name: string; title?: string; xs: ClipHead[]; /** 绿的会从哪一段接着 */ now?: string }) {
  const learn = useLearn();
  return xs.length ? (
    <Part title={title}><Fold name={name} xs={xs} at={xs.findIndex((c) => c.id === now)}>{(c) => (
      <Link key={c.id} className={cx('li un-clip', (!!learn.clips[c.id]?.heard || !!learn.clips[c.id]?.sure) && 'heard', c.id === now && 'now')} to={`/play/${c.id}`} onGo={() => playUnit(h.id, { clip: c.id })}>
        <b className="grow"><Zh>{c.s ?? h.name}</Zh></b><Play size={16} fill="currentColor" aria-hidden="true" />
      </Link>
    )}</Fold></Part>
  ) : null;
}

/** 广播里的一个词。这台设备念得出来，才点得动 */
function Word({ p }: { p: Phrase }) {
  const can = useCanSay(), { kana } = useLearn().prefs, text = <><span className="grow"><Ja p={p} kana={kana} /><small><Zh>{p.zh}</Zh></small></span></>;
  return can ? <button type="button" className="li un-word" onClick={() => void say(p.ja)}>{text}<Volume2 size={20} aria-hidden="true" /></button> : <p className="li un-word">{text}</p>;
}
