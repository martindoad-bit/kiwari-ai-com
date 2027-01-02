/** 「我的」中间两块：学到哪了（单词、句子、变形、对话）、今天练了什么 */
import { useEffect, useState } from 'react';
import { ChevronRight, CircleHelp } from 'lucide-react';
import { common, forms, progress as words } from '../copy';
import { getTopics } from '../course';
import { FLAGS } from '../flags';
import { formsLine } from '../forms';
import { homeOf } from '../play/list';
import type { Bar, Progress } from '../progress';
import { useForms } from '../store';
import { IconBtn, Link, Zh } from '../ui';
import { unitName } from './ca-kit';
import { rowsOf } from './MeKit';

const { names } = common;

/** to 不写的点不了：没有一页列得出是哪几件。条画成两截：深的是已掌握，浅的到学过的。两个数一起写：头一个多星期怎么练，已掌握都是 0（progress/sum.ts 的 Bar） */
function Got({ to, name, about, bar }: { to?: string; name: string; about?: string; bar: Bar }) {
  const { known, learning, seen, all } = bar, wide = (n: number) => `${(n / all) * 100}%`;
  const inside = (
    <span className="grow">
      <b>{name}</b>{about ? <small className="md-about"><Zh>{about}</Zh></small> : null}
      <span className="me-bar" aria-hidden="true">{seen ? <><i className="seen" style={{ width: wide(seen) }} /><i className="known" style={{ width: wide(known) }} /></> : null}</span>
      <span className="md-key">{seen ? <><span><i className="known" aria-hidden="true" />{words.known(known, all)}</span><span><i className="seen" aria-hidden="true" />{names.learning} {learning}</span></> : <span><i aria-hidden="true" />{names.unseen} {all}</span>}</span>
    </span>
  );
  return to ? <Link className="li md-got" to={to}>{inside}<ChevronRight size={20} aria-hidden="true" /></Link> : <div className="li md-got flat">{inside}</div>;
}
/** 动词变形、形容词变形：学到哪种形，只看记录，不等变形的内容下来。没练过的不出。不画条：练熟几种不是目标，不写还差多少 */
const Form = ({ of, form }: { of: 'verb' | 'adj'; form: string }) => (
  <Link className="li md-got" to={`/forms/${of}`}><span className="grow"><b>{forms.title[of]}</b><span className="md-key">{forms.line(of, form)}</span></span><ChevronRight size={20} aria-hidden="true" /></Link>
);
/** 点了问号：怎么算掌握。shapes：下面有变形那两行，才说变形的 */
export const Help = ({ shapes }: { shapes: boolean }) => <div className="md-help"><p><Zh>{words.about}</Zh></p>{shapes ? <p><Zh>{forms.how}</Zh></p> : null}<p><Zh>{words.things.how}</Zh></p></div>;
export function Learned({ p }: { p: Progress }) {
  const [open, set] = useState(false), box = useForms();
  const shapes = FLAGS.forms ? (['verb', 'adj'] as const).flatMap((of) => { const form = formsLine(box, of); return form ? [{ of, form }] : []; }) : [];
  return (
    <section>
      <div className="md-top"><h2 className="ca-h2">{words.title}</h2><IconBtn label={names.known} aria-expanded={open} onClick={() => set(!open)}><CircleHelp size={20} /></IconBtn></div>
      {open ? <Help shapes={shapes.length > 0} /> : null}
      <div className="box">
        {FLAGS.words ? <Got to="/words" name={names.vocab} bar={p.words} /> : null}
        {FLAGS.lines ? <Got to="/lines" name={names.sentences} bar={p.lines} /> : null}
        {shapes.map((x) => <Form key={x.of} {...x} />)}
        <Got name={words.things.name} about={words.things.about} bar={p.things} />
      </div>
    </section>
  );
}

/** 聊过的话题叫什么：名字在内容里，今天聊过才读。没读到就先不写那一行 */
function useTopicNames(ids: string[]) {
  const [names, set] = useState<ReadonlyMap<string, string>>(new Map()), any = ids.length > 0;
  useEffect(() => { let on = true; if (any) getTopics().then((xs) => { if (on) set(new Map(xs.map((x) => [x.id, x.title]))); }, () => {}); return () => { on = false; }; }, [any]);
  return names;
}
export function TodayDid({ p, said }: { p: Progress; /** 今天开口说过的几句 */ said: string[] }) {
  const topics = useTopicNames(p.today.topics), rows = rowsOf(p.today, said, p.time.today, { clip: (id) => unitName(homeOf(id)), unit: unitName, topic: (id) => topics.get(id) });
  return rows.length ? (
    <section>
      <h2 className="ca-h2">{words.today.title}</h2>
      <ul className="box">{rows.map((r) => <li key={r.k} className="li md-did"><b>{r.name}</b><span>{r.did}</span>{r.sub ? <small><Zh>{r.sub}</Zh></small> : null}</li>)}</ul>
    </section>
  ) : null;
}
