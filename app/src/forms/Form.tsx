// 【系统：页·变形】先读 docs/系统.md。
/** 一种形 /form/te：讲解一屏看完，每条规则练得怎么样，点「练」只练那一条；底下绿的是整种形一起练。返回：从哪来回哪去，直接打开的回变形首页 */
import { readyToSay } from '../audio';
import { common, forms as words } from '../copy';
import { Empty, Top, useKeepScroll } from '../pages/ca-kit';
import { useDay, useSound } from '../quiz';
import { back, go } from '../router';
import { sawForm, useForms } from '../store';
import { Btn } from '../ui';
import { useKeys } from '../ui/keys';
import { formRow } from '.';
import type { Form as FormOf, FormsData } from './data';
import { Lesson, useBank } from './parts';

export function FormOne({ id }: { id: string }) {
  const { data, wait } = useBank(), form = data?.forms.find((f) => f.id === id), up = `/forms/${form?.of ?? (id.startsWith('a-') ? 'adj' : 'verb')}`;
  return (
    <main className="page fm-page">
      <Top title={words.name(id) || words.title.verb} to={up} />
      {!data ? wait : form ? <Page data={data} form={form} /> : <Empty to={up} label={common.back} onGo={() => back(up)} title>{common.noPage}</Empty>}
    </main>
  );
}

function Page({ data, form }: { data: FormsData; form: FormOf }) {
  useKeepScroll();
  const box = useForms(), day = useDay(), sound = useSound(), row = formRow(data, box, form.id, day) ?? undefined;
  // 讲解刚在这儿看过了，按「练」进去就不再出一遍
  const play = (rule?: string) => { readyToSay(); sawForm(form.id, day); go(`/form/${form.id}/go${rule ? `?rule=${rule}` : ''}`); };
  useKeys({ Enter: () => play() });
  return <>
    <Lesson data={data} form={form} sound={sound} row={row} onOnly={play} />
    <Btn big wide kind="primary" data-main className="fm-main" onClick={() => play()}>{words.page.go(form.id)}</Btn>
  </>;
}
