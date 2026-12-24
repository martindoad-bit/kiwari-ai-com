/** 「记下来」：点一下进学习本，再点一下拿出来。全 App 只有这一个 */
import { BookmarkCheck, BookmarkPlus } from 'lucide-react';
import { common } from '../copy';
import { toggleNote, useKept, type NewNote } from '../notes';
import { getLearn } from '../store';
import { Btn, toast } from '.';

export function Keep({ note, small = true, kind = 'soft', label, wide }: { note: NewNote; small?: boolean; kind?: 'soft' | 'secondary' | 'primary' | 'text'; /** 没记时写什么，不写就是「记下来」 */ label?: string; wide?: boolean }) {
  const kept = useKept()(note.id);
  return (
    <Btn kind={kept ? 'text' : kind} small={small} wide={wide} aria-pressed={kept} onClick={() => {
      // 写过备注、存着 AI 回答的，不在这里删：一下就没了，找不回来
      const had = getLearn().book.find((n) => n.id === note.id);
      if (had && (had.mine || had.again || (had.why ?? '').includes('\n\n'))) { toast(common.keptStay); return; }
      const first = !getLearn().book.length; if (toggleNote(note) && first) toast(common.keptFirst); }}>
      {kept ? <BookmarkCheck size={18} /> : <BookmarkPlus size={18} />}{kept ? common.kept : label ?? common.keep}
    </Btn>
  );
}
