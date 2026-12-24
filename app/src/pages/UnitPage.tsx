/** 一个小场景：主按钮从这里开始听；全部对话按难度排；想做再做的几样在最下面 */
import { useMemo } from 'react';
import { BookOpenText, ChevronDown, ChevronRight, Info, ListChecks, MessagesSquare, type LucideIcon } from 'lucide-react';
import { LONGS, sceneOf, UNIT_ORDER, UNITS } from '../content';
import { common, practice, scenes, unit as words } from '../copy';
import { progress, quickItems } from '../engine';
import { go } from '../router';
import { useLearn } from '../store';
import { LEVELS, type ClipHead, type Level, type Unit, type UnitHead } from '../types';
import { Btn, Cover, Failed, LevelTag, Link, Loading, UnitIcon, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { Kbd } from '../steps/practice';
import { useUnit } from '../useUnit';
import { BankGroups, bankPath, SIZE } from './BankGroups';
import { BackLink, ClipRow, ListenHere, Missing, useKeepScroll, useKept } from './ca-kit';
import './UnitPage.css';

/** 跟打工有关的，提醒先看在留资格 */
const WORK = new Set(['7.7', '7.8']);

export default function UnitPage({ id }: { id: string }) {
  const head = UNITS[id];
  return head ? <Page head={head} /> : <Missing />;
}

function Page({ head }: { head: UnitHead }) {
  const id = head.id, { unit, failed, retry } = useUnit(id);
  useKeepScroll();
  const scene = sceneOf(id), next = UNITS[UNIT_ORDER[UNIT_ORDER.indexOf(id) + 1]], onlyQuiz = !head.clips.length;
  return (
    <main className={`page wide ca-unit${onlyQuiz ? ' quiz' : ''}`}>
      <BackLink to={scene ? `/scene/${scene.no}` : '/scenes'}>{scene?.name ?? scenes.title}</BackLink>
      <div className="ca-cols">
        <section className="card ca-goal">
          <Cover art={head.art} size={48} />
          <div className="ca-goalin">
            <h1 className="h1"><Zh>{head.name}</Zh></h1>
            <p className="ca-can"><Zh>{head.canDo}</Zh></p>
            {WORK.has(id) ? <p className="ca-note"><Info size={18} aria-hidden="true" /><span><Zh>{words.workNote}</Zh></span></p> : null}
            {onlyQuiz ? <QuizHere head={head} /> : <ListenHere scene={head.scene} unit={id} label={words.start} />}
          </div>
        </section>
        <div className="ca-main">
          {onlyQuiz ? (
            <section aria-labelledby="ca-groups">
              <h2 className="ca-h2" id="ca-groups">{practice.quiz.orGroup}</h2>
              {failed ? <Failed retry={retry} /> : unit ? <BankGroups unit={unit} /> : <Loading />}
            </section>
          ) : <Clips head={head} />}
        </div>
        <div className="ca-side">
          {onlyQuiz ? null : <Extras head={head} unit={unit} />}
          {next ? (
            <Link className="ca-next" to={`/unit/${next.id}`}>
              <UnitIcon head={next} /><span className="ca-grow"><small>{words.next}</small><strong><Zh>{next.name}</Zh></strong></span><ChevronRight size={20} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>
    </main>
  );
}

/** 价格、片假名这些只有题：主按钮就是做题 */
function QuizHere({ head }: { head: UnitHead }) {
  const { bank } = progress(useLearn(), head), start = () => go(bankPath(head.id));
  useKeys({ Enter: start });
  return (
    <div className="ca-start">
      <Btn kind="primary" wide data-main onClick={start}>{practice.quiz.some(Math.min(SIZE, head.bank))}<Kbd>↵</Kbd></Btn>
      <p>{words.quiz.count(bank.all, bank.done, bank.right)}</p>
    </div>
  );
}

/** 每个难度先列几段（编辑挑的在前），别的收着：最多的一处有 25 段，全列出来就翻不到后面了 */
const FEW = 4;
function Clips({ head }: { head: UnitHead }) {
  const learn = useLearn(), [open, setOpen] = useKept<string[]>('caOpen', []);
  const groups = useMemo(() => {
    const some = (key: string, lv: Level | null, all: ClipHead[]) => {
      // 只多一段时直接列出来，不用再点一下
      const n = all.length > FEW + 1 ? FEW : all.length;
      return { key, lv, first: all.slice(0, n), rest: all.slice(n) };
    };
    const by = LEVELS.map((lv) => some(String(lv), lv, head.clips.filter((c) => c.lv === lv).sort((a, b) => Number(b.use === 'main') - Number(a.use === 'main'))));
    return [...by, some('long', null, LONGS.filter((l) => l.units.includes(head.id)))].filter((g) => g.first.length);
  }, [head]);
  const ids = groups.flatMap((g) => [...g.first, ...g.rest].map((c) => c.id));
  return (
    <>
      {groups.map(({ key, lv, first, rest }) => {
        const all = [...first, ...rest], heard = all.filter((c) => learn.clips[c.id]?.heard).length, on = open.includes(key);
        return (
          <section key={key} aria-labelledby={`ca-lv-${key}`}>
            <h2 className="ca-h2 ca-lvhead" id={`ca-lv-${key}`}>{lv ? <LevelTag lv={lv} /> : common.levels.long.name}<small>{scenes.count(all.length, heard)}</small></h2>
            <div className="ca-list">
              {(on ? all : first).map((c) => <ClipRow key={c.id} c={c} ids={ids} />)}
              {rest.length ? <button type="button" className="ca-more" aria-expanded={on} onClick={() => setOpen(on ? open.filter((x) => x !== key) : [...open, key])}>{on ? common.fold : common.moreClips(rest.length)}<ChevronDown size={18} aria-hidden="true" /></button> : null}
            </div>
          </section>
        );
      })}
    </>
  );
}

/** 常用句、一问一答、做题。做过的写结果，没做过的写点进去是什么 */
function Extras({ head, unit }: { head: UnitHead; unit: Unit | null }) {
  const learn = useLearn(), p = progress(learn, head), id = head.id, quiz = head.tests ? p.tests : p.bank;
  // 内容还没读到时先按目录判断，免得后来才冒出来
  const phrases = unit ? unit.asks.length + unit.say.length + unit.keywords.length > 0 : head.asks > 0;
  const quick = unit ? !!quickItems(learn, unit, learn.range?.want ?? 2, 0) : head.asks > 1;
  const rows: [LucideIcon, string, string, string][] = [];
  if (phrases) rows.push([BookOpenText, words.phrases.name, words.phrases.about, 'phrases']);
  if (quick) rows.push([MessagesSquare, words.quick.name, p.asked ? words.quick.done(p.asked) : words.quick.about, 'quick']);
  if (quiz.all) rows.push([ListChecks, words.quiz.name, quiz.done ? words.quiz.count(quiz.all, quiz.done, quiz.right) : words.quiz.fresh(quiz.all), head.tests ? 'test' : 'bank']);
  return rows.length ? (
    <section aria-labelledby="ca-extras">
      <h2 className="ca-h2" id="ca-extras">{words.extras}</h2>
      <div className="ca-list">
        {rows.map(([Icon, name, about, to]) => (
          <Link key={to} className="ca-extra" to={`/unit/${id}/${to}`}><Icon size={22} aria-hidden="true" /><span className="ca-grow"><strong>{name}</strong><small><Zh>{about}</Zh></small></span><ChevronRight size={20} aria-hidden="true" /></Link>
        ))}
      </div>
    </section>
  ) : null;
}
