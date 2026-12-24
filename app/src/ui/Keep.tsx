/** 「记下来」：点一下进手帐。刚记的再点一下拿出来；以前就记着的，点了不删，说一声在哪。全 App 只有这一套 */
import { useRef } from 'react';
import { BookmarkCheck, BookmarkPlus } from 'lucide-react';
import { common } from '../copy';
import { toggleNote, useKept, type NewNote } from '../notes';
import { getLearn } from '../store';
import { Btn, IconBtn, toast } from '.';

/** [记着没有, 点一下] */
export function useKeep(note: NewNote): [boolean, () => void] {
  const kept = useKept()(note.id), fresh = useRef<string | null>(null);
  return [kept, () => {
    const had = getLearn().book.find((n) => n.id === note.id);
    // 写过备注、存着文桑的回答的，一下就没了，找不回来；以前记的，也不在这里删
    if (had && (fresh.current !== note.id || had.mine || had.again || (had.why ?? '').includes('\n\n'))) { toast(common.keptStay); return; }
    const first = !getLearn().book.length;
    fresh.current = toggleNote(note) ? note.id : null;
    if (first && fresh.current) toast(common.keptFirst);
  }];
}
export function Keep({ note, small = true, kind = 'soft', label, wide }: { note: NewNote; small?: boolean; kind?: 'soft' | 'secondary' | 'primary' | 'text'; /** 没记时写什么，不写就是「记下来」 */ label?: string; wide?: boolean }) {
  const [kept, press] = useKeep(note);
  return <Btn kind={kept ? 'text' : kind} small={small} wide={wide} aria-pressed={kept} onClick={press}>{kept ? <BookmarkCheck size={18} /> : <BookmarkPlus size={18} />}{kept ? common.kept : label ?? common.keep}</Btn>;
}
/** 只有图标的，放在一行的右边 */
export function KeepMark({ note, className }: { note: NewNote; className?: string }) {
  const [kept, press] = useKeep(note);
  return <IconBtn className={className} label={common.keepLine(note.ja)} aria-pressed={kept} onClick={(e) => { e.stopPropagation(); press(); }}>{kept ? <BookmarkCheck size={20} /> : <BookmarkPlus size={20} />}</IconBtn>;
}
