/** 小节页：练到哪里、从哪一档练、全部对话 */
import { useMemo, useState } from 'react';
import { BookOpenText, Check, ChevronDown, ChevronRight, Ear, Info, LayoutList, ListChecks, MessageCircle, type LucideIcon } from 'lucide-react';
import { sceneOf, UNIT_ORDER, UNITS } from '../content';
import { bankProgress, canSpeak, listenLevel, pinLevel, progress } from '../engine';
import { update, useLearn } from '../store';
import { LEVEL_NAME, LEVELS, type ClipHead, type ClipState, type Learn, type Level, type Unit, type UnitHead } from '../types';
import { Btn, Cover, LevelBar, LevelTag, Link, Loading, UnitIcon, Zh } from '../ui';
import { alike } from '../steps/options';
import { clipName } from '../steps/practice-rules';
import { useUnit } from '../useUnit';
import { BackLink, bankText, Missing, Start, useKeepScroll, useKept } from './ca-kit';
import './UnitPage.css';

/** 跟打工有关的小节，提醒先看在留资格 */
const WORK = new Set(['7.7', '7.8']);

export default function UnitPage({ id }: { id: string }) {
  const head = UNITS[id];
  if (!head) return <Missing what="没有这一节" />;
  return <Page head={head} />;
}

function Page({ head }: { head: UnitHead }) {
  const id = head.id;
  const learn = useLearn(), { unit, failed, retry } = useUnit(id);
  const [now] = useState(() => Date.now());
  useKeepScroll();
  const scene = sceneOf(id), up = scene ? `/scene/${scene.no}` : '/scenes', p = progress(learn, head), bank = head.bank ? bankProgress(learn, head) : null;
  const next = UNITS[UNIT_ORDER[UNIT_ORDER.indexOf(id) + 1]];
  // 内容还没读到时先按目录判断，免得按钮后来才冒出来
  const phrases = unit ? unit.asks.length + unit.say.length + unit.keywords.length > 0 : head.asks > 0 || head.type !== '题库';
  const tools: [LucideIcon, string, string, string][] = [];
  if (phrases) tools.push([BookOpenText, '常用说法', '', 'phrases']);
  if (head.tests) tools.push([ListChecks, '自测', `${head.tests} 题`, 'test']);
  if (head.bank) tools.push([LayoutList, '题库', `${head.bank} 题`, 'bank']);

  return (
    <main className="page wide ca-unit">
      <BackLink to={up}>{scene?.name ?? '场景'}</BackLink>
      <div className="ca-cols">
        <div className="ca-side">
          <section className="card ca-goal">
            <Cover art={head.art} size={52} />
            <div className="ca-goalin">
              <h1 className="h1"><Zh>{head.name}</Zh></h1>
              <p className="ca-can"><Zh>{head.canDo}</Zh></p>
              {head.clips.length ? (
                <div className="lvs">
                  <LevelBar label="听" value={p.started ? p.listen : 0} tried={p.heard > 0} />
                  {canSpeak(head) ? <LevelBar label="说" value={p.speak} tried={p.tried} /> : null}
                </div>
              ) : null}
              {bank?.done ? <p className="ca-done">{bankText(bank)}</p> : null}
              {WORK.has(id) ? <p className="ca-note"><Info size={18} aria-hidden="true" /><span><Zh>打工前，先确认自己的在留资格能不能打工</Zh></span></p> : null}
              <Start head={head} learn={learn} now={now} />
            </div>
            {tools.length ? (
              <div className="ca-tools">
                {tools.map(([Icon, name, n, to]) => <Link key={to} to={`/unit/${id}/${to}`}><Icon size={22} aria-hidden="true" /><span>{name}</span>{n ? <small>{n}</small> : null}</Link>)}
              </div>
            ) : null}
          </section>
        </div>
        <div className="ca-main">
          {head.clips.length ? <><Pin learn={learn} id={id} have={p.have} now={now} /><Clips head={head} unit={unit} learn={learn} failed={failed} retry={retry} at={listenLevel(learn, id)} /></> : null}
          {head.bank ? <Bank unit={unit} learn={learn} failed={failed} retry={retry} /> : null}
          {next ? (
            <Link className="ca-next" to={`/unit/${next.id}`}>
              <UnitIcon head={next} /><span className="ca-grow"><small>下一节</small><strong><Zh>{next.name}</Zh></strong></span><ChevronRight size={20} aria-hidden="true" />
            </Link>
          ) : <Link className="btn secondary wide ca-allscenes" to="/scenes">看全部场景</Link>}
        </div>
      </div>
    </main>
  );
}

function Pin({ learn, id, have, now }: { learn: Learn; id: string; have: Level[]; now: number }) {
  const pinned = !!learn.units[id]?.pinned, at = listenLevel(learn, id);
  const set = (lv: Level | null) => update((l) => pinLevel(l, id, lv, now));
  if (have.length < 2) return null;
  return (
    <section className="ca-pin" aria-labelledby="ca-pin">
      <div className="ca-pinhead"><h2 className="ca-h2" id="ca-pin">从哪一档练</h2><small>平时不用动，会自动调</small></div>
      <div className="ca-levels" role="group" aria-labelledby="ca-pin">
        <button type="button" aria-pressed={!pinned} onClick={() => set(null)}>自动</button>
        {LEVELS.filter((l) => have.includes(l)).map((l) => <button key={l} type="button" aria-pressed={pinned && l === at} onClick={() => set(l)}>{LEVEL_NAME[l]}</button>)}
      </div>
    </section>
  );
}

function Clips({ head, unit, learn, failed, retry, at }: { head: UnitHead; unit: Unit | null; learn: Learn; failed: boolean; retry: () => void; at: Level }) {
  const [open, setOpen] = useKept<Level[]>('caOpen', []);
  const about = useMemo(() => new Map(unit?.clips.map((c) => [c.id, c])), [unit]);
  const exams = head.clips.filter((c) => c.use === 'exam');
  const row = (c: ClipHead) => {
    // 名字藏着的，说明也不能写，那也是答案；场合可以
    const name = clipName(learn, head, c), sub = name === c.title ? (alike(c.title, about.get(c.id)?.point ?? '') ? undefined : about.get(c.id)?.point) : about.get(c.id)?.scene ?? LEVEL_NAME[c.lv];
    return (
      <Link key={c.id} className="ca-clip" to={`/play/${c.id}`}>
        <span className="ca-grow"><strong><Zh>{name}</Zh></strong>{unit && !sub ? null : <small>{sub ? <Zh>{sub}</Zh> : null}</small>}</span>
        <Marks s={learn.clips[c.id]} />
        <ChevronRight size={18} aria-hidden="true" />
      </Link>
    );
  };
  return (
    <>
      {failed ? <div className="ca-fail" role="alert"><span>对话说明没加载出来</span><Btn kind="text" onClick={retry}>再试一次</Btn></div> : null}
      {LEVELS.map((lv) => {
        const all = head.clips.filter((c) => c.lv === lv && c.use !== 'exam');
        if (!all.length) return null;
        // 只多一段时直接列出来，不用再点一下
        const more = all.filter((c) => c.use === 'extra'), fold = more.length > 1 && more.length < all.length;
        const main = fold ? all.filter((c) => c.use === 'main') : all, extra = fold ? more : [];
        const on = open.includes(lv);
        return (
          <section key={lv} aria-labelledby={`ca-lv${lv}`}>
            <h2 className="ca-h2 ca-lvhead" id={`ca-lv${lv}`}><LevelTag lv={lv} /><span>{all.length} 段</span>{lv === at ? <em><Ear size={15} aria-hidden="true" />现在听这一档</em> : null}</h2>
            <div className="ca-list">
              {main.map(row)}
              {on ? extra.map(row) : null}
              {extra.length ? <button type="button" className="ca-more" aria-expanded={on} onClick={() => setOpen(on ? open.filter((x) => x !== lv) : [...open, lv])}>{on ? '收起' : `再看 ${extra.length} 段`}<ChevronDown size={18} aria-hidden="true" /></button> : null}
            </div>
          </section>
        );
      })}
      {exams.length ? (
        <section aria-labelledby="ca-exam">
          <h2 className="ca-h2 ca-lvhead" id="ca-exam">另外的对话<span>练习里不会出现，听完才显示标题</span></h2>
          <div className="ca-list">{exams.map(row)}</div>
        </section>
      ) : null}
    </>
  );
}

/** 听懂、说得出的小标记 */
function Marks({ s }: { s?: ClipState }) {
  if (!s?.heard && s?.spoke === undefined) return null;
  return (
    <span className="ca-marks">
      {s.feel === 2 ? <i className="ok"><Check size={14} strokeWidth={2.6} aria-hidden="true" />听懂</i> : s.feel === 0 ? <i className="no"><Ear size={14} aria-hidden="true" />没听懂</i> : <i><Ear size={14} aria-hidden="true" />{s.feel === 1 ? '大概懂' : '听过'}</i>}
      {s.spoke === 2 ? <i className="ok"><MessageCircle size={14} strokeWidth={2.4} aria-hidden="true" />说得出</i> : null}
    </span>
  );
}

/** 题库里有哪几组 */
function Bank({ unit, learn, failed, retry }: { unit: Unit | null; learn: Learn; failed: boolean; retry: () => void }) {
  const groups = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const b of unit?.bank ?? []) m.set(b.group, [...(m.get(b.group) ?? []), b.id]);
    return [...m];
  }, [unit]);
  return (
    <section aria-labelledby="ca-bank">
      <h2 className="ca-h2" id="ca-bank">都有哪些题</h2>
      {failed ? <div className="ca-fail" role="alert"><span>题目没加载出来</span><Btn kind="text" onClick={retry}>再试一次</Btn></div> : !unit ? <Loading /> : (
        <ul className="ca-list ca-groups">
          {groups.map(([name, ids]) => { const did = ids.filter((x) => learn.bank[x]); return <li key={name}><span>{name}</span><small>{ids.length} 题{did.length ? `，${bankText({ done: did.length, right: did.filter((x) => learn.bank[x].last).length })}` : ''}</small></li>; })}
        </ul>
      )}
    </section>
  );
}
