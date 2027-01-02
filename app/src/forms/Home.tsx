// 【系统：页·变形】先读 docs/系统.md。
/**
 * 变形首页 /forms/verb、/forms/adj。最上面一张卡：现在学哪种形，绿的接着练；一直按它就行。基本的几种都练过了，下面多一个「看中文说」。
 * 往下是所有的形，点开是讲解，不锁；最下面是动词表。返回：从哪来回哪去，直接打开的回寺子屋。
 */
import { useMemo } from 'react';
import { ChevronRight, VolumeX } from 'lucide-react';
import { readyToSay } from '../audio';
import { common, forms as words, review } from '../copy';
import { Missing, Top, useKeepScroll } from '../pages/ca-kit';
import { useDay, useQuiet } from '../quiz';
import { go } from '../router';
import { useForms } from '../store';
import { Btn, Link, Pix, Zh } from '../ui';
import { useKeys } from '../ui/keys';
import { useSettle } from '../ui/settle';
import { canSay, formRows, next, type FormRow } from '.';
import type { Form, FormsData, Of } from './data';
import { ofIn, Tag, useBank } from './parts';

export function Forms({ of }: { of: string }) {
  const { data, wait } = useBank(), o = ofIn(of); if (!o) return <Missing what={common.noPage} />;
  return <main className="page fm-page"><Top title={words.title[o]} to="/scene/0" />{data ? <Page data={data} of={o} /> : wait}</main>;
}

function Page({ data, of }: { data: FormsData; of: Of }) {
  useKeepScroll();
  const box = useForms(), day = useDay(), rows = useMemo(() => formRows(data, box, of, day), [data, box, of, day]), now = useMemo(() => next(data, box, of, day), [data, box, of, day]), at = new Map(data.forms.map((f) => [f.id, f]));
  const play = () => { readyToSay(); go(`/forms/${of}/go`); };
  return <>
    <Now form={now && at.get(now.form)!} first={!!now?.first} fresh={rows.every((r) => r.state === 'new')} say={canSay(box, of)} onGo={play} onSay={() => { readyToSay(); go(`/forms/${of}/say`); }} />
    {(['base', 'more'] as const).map((tier) => { const xs = rows.filter((r) => at.get(r.id)!.tier === tier); return xs.length ? <section key={tier} className="fm-tier">{rows.length > xs.length ? <h2 className="fm-h2">{words.tiers[tier]}</h2> : null}<div className="box">{xs.map((r) => <FormLi key={r.id} r={r} f={at.get(r.id)!} />)}</div></section> : null; })}
    <div className="box fm-last"><Link className="li" to={`/forms/${of}/words`}><span className="grow"><b>{words.words[of]}</b></span><ChevronRight size={20} aria-hidden="true" /></Link></div>
  </>;
}

/** 现在学哪种形。form 没有：都是练过的，混着来 */
export function Now({ form, first, fresh, say, onGo, onSay }: { form: Form | null; /** 头一回碰到这种形 */ first: boolean; /** 一次都没练过 */ fresh: boolean; say: boolean; onGo(): void; onSay(): void }) {
  const settle = useSettle(), [quiet, turn] = useQuiet(), small = !form || fresh ? null : first ? words.now.next : words.now.on;
  useKeys({ Enter: onGo });
  return (
    <div className="box fm-now" {...settle}>
      <div><Pix name="wen-read" size={88} /><div>{small ? <small>{small}</small> : null}<h2><Zh>{form ? words.name(form.id) : words.mix.name}</Zh></h2><p><Zh>{form ? form.zh : words.mix.about}</Zh></p></div></div>
      <Btn big wide kind="primary" data-main onClick={onGo}>{fresh ? words.start : words.go}</Btn>
      {say ? <Btn wide onClick={onSay}>{words.say.title}</Btn> : null}
      {/* 做成开关：写成一行绿字，有人以为点了就开始练 */}
      <button type="button" role="switch" aria-checked={quiet} className="fm-quiet" onClick={turn}><VolumeX size={19} aria-hidden="true" /><span>{review.quiet}</span><i aria-hidden="true"><b /></i></button>
    </div>
  );
}

const FormLi = ({ r, f }: { r: FormRow; f: Form }) => (
  <Link className="li fm-li" to={`/form/${r.id}`}><span className="grow"><b>{words.name(r.id)}</b><small><Zh>{f.zh}</Zh></small></span><Tag state={r.state} /><ChevronRight size={20} aria-hidden="true" /></Link>
);
